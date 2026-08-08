"""
Optimization Service — CVRPTW via Google OR-Tools + Neshan APIs.

Pipeline for a delivery date:
1. Enforce one-active-optimization-per-date (hard rule -> conflict error).
2. Fetch pending orders for the date and active vehicles.
3. Traffic-aware travel matrix from Neshan Distance Matrix API (no Euclidean
   approximation anywhere).
4. OR-Tools CVRPTW: capacity (weight + volume), delivery time windows,
   working hours, traffic-zone vehicle eligibility. Any fleet size.
   There is NO greedy fallback: if OR-Tools is unavailable or finds no
   solution, the run fails loudly.
5. Per-vehicle stop order finalized with Neshan TSP API; leg distances filled
   from the Neshan matrix.
6. Routes/assignments/log persisted in a single transaction.
"""

import asyncio
import logging
import uuid
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Dict, List, Optional, Tuple

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models import (
    OptimizationLog,
    Order,
    OrderStatus,
    Route,
    RouteAssignment,
    RouteStatus,
    Vehicle,
)
from app.services.neshan_client import NeshanAPIError, NeshanClient
from app.services.order_service import OrderService
from app.services.traffic_zone import get_traffic_zone_polygon, is_in_traffic_zone
from app.services.vehicle_service import VehicleService

logger = logging.getLogger(__name__)

# Penalty for dropping an order (disjunction). Must dwarf any real route cost:
# real arc costs are ~ meters x cost_per_km (<= ~1e10 for extreme values).
DROP_PENALTY = 10**13


class OptimizationConflictError(Exception):
    """An active optimization already exists for this delivery date."""


class OptimizationInputError(Exception):
    """No usable orders/vehicles for this optimization request."""


class SolverUnavailableError(Exception):
    """Google OR-Tools is not installed/importable."""


@dataclass
class RouteData:
    vehicle_id: str
    orders: List[Order]                 # in final visiting order
    leg_distances_km: List[float]       # leg i: stop i -> next stop (last: -> depot)
    total_distance_km: float
    total_weight_kg: float
    total_volume_m3: float
    estimated_cost: float


@dataclass
class OptimizationResult:
    optimization_run_id: str
    routes: List[RouteData]
    unassigned_order_ids: List[str]
    total_distance_km: float
    total_cost: float
    execution_time_ms: int
    success: bool
    message: Optional[str] = None
    warnings: List[str] = field(default_factory=list)


def _solve_cvrptw_sync(
    orders: List[dict],
    vehicles: List[dict],
    dist_km: List[List[float]],
    dur_min: List[List[float]],
    work_start_min: int,
    work_end_min: int,
    service_time_min: int,
    time_limit_sec: int,
) -> Tuple[Dict[int, List[int]], List[int]]:
    """
    Solve CVRPTW with OR-Tools (runs in a worker thread — plain data in/out).

    orders: [{"idx": matrix node index (1-based), "weight_g", "volume_l",
              "win_start_min", "win_end_min", "allowed_vehicles": [int] | None}]
    vehicles: [{"cap_weight_g", "cap_volume_l", "cost_per_km"}]

    Returns ({vehicle_pos: [order matrix-node indices in visit order]},
             [dropped order matrix-node indices]).
    Raises SolverUnavailableError / RuntimeError.
    """
    try:
        from ortools.constraint_solver import pywrapcp, routing_enums_pb2
    except ImportError as e:
        raise SolverUnavailableError(
            "Google OR-Tools is not installed; optimization cannot run."
        ) from e

    n_nodes = len(dist_km)
    n_vehicles = len(vehicles)
    manager = pywrapcp.RoutingIndexManager(n_nodes, n_vehicles, 0)
    routing = pywrapcp.RoutingModel(manager)

    node_meta = {o["idx"]: o for o in orders}

    # --- Arc costs: per-vehicle, meters x cost_per_km (true cost minimization)
    for v_pos, vehicle in enumerate(vehicles):
        cost_per_km = float(vehicle["cost_per_km"])

        def make_cost_cb(cpk):
            def cb(from_idx, to_idx):
                f = manager.IndexToNode(from_idx)
                t = manager.IndexToNode(to_idx)
                return int(dist_km[f][t] * 1000 * cpk)
            return cb

        cb_index = routing.RegisterTransitCallback(make_cost_cb(cost_per_km))
        routing.SetArcCostEvaluatorOfVehicle(cb_index, v_pos)

    # --- Capacity: weight (grams) and volume (liters)
    def weight_cb(from_idx):
        node = manager.IndexToNode(from_idx)
        return node_meta[node]["weight_g"] if node != 0 else 0

    def volume_cb(from_idx):
        node = manager.IndexToNode(from_idx)
        return node_meta[node]["volume_l"] if node != 0 else 0

    weight_cb_idx = routing.RegisterUnaryTransitCallback(weight_cb)
    volume_cb_idx = routing.RegisterUnaryTransitCallback(volume_cb)
    routing.AddDimensionWithVehicleCapacity(
        weight_cb_idx, 0, [v["cap_weight_g"] for v in vehicles], True, "Weight"
    )
    routing.AddDimensionWithVehicleCapacity(
        volume_cb_idx, 0, [v["cap_volume_l"] for v in vehicles], True, "Volume"
    )

    # --- Time dimension (minutes of day)
    def time_cb(from_idx, to_idx):
        f = manager.IndexToNode(from_idx)
        t = manager.IndexToNode(to_idx)
        service = service_time_min if f != 0 else 0
        return int(round(dur_min[f][t])) + service

    time_cb_idx = routing.RegisterTransitCallback(time_cb)
    routing.AddDimension(
        time_cb_idx,
        24 * 60,       # slack: vehicles may wait arbitrarily for a window to open
        24 * 60,       # absolute horizon
        False,         # start cumul not forced to zero (we set explicit ranges)
        "Time",
    )
    time_dim = routing.GetDimensionOrDie("Time")

    for o in orders:
        index = manager.NodeToIndex(o["idx"])
        time_dim.CumulVar(index).SetRange(o["win_start_min"], o["win_end_min"])
        # Droppable: infeasible orders get reported, not brick the whole model
        routing.AddDisjunction([index], DROP_PENALTY)
        if o["allowed_vehicles"] is not None:
            # Restrict node to permitted vehicles; -1 keeps it droppable
            # (disjunction) instead of making the whole model infeasible.
            routing.VehicleVar(index).SetValues([-1] + [int(v) for v in o["allowed_vehicles"]])

    for v_pos in range(n_vehicles):
        time_dim.CumulVar(routing.Start(v_pos)).SetRange(work_start_min, work_end_min)
        time_dim.CumulVar(routing.End(v_pos)).SetRange(work_start_min, work_end_min)

    # --- Search
    params = pywrapcp.DefaultRoutingSearchParameters()
    params.first_solution_strategy = (
        routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
    )
    params.local_search_metaheuristic = (
        routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    )
    params.time_limit.FromSeconds(time_limit_sec)

    solution = routing.SolveWithParameters(params)
    if solution is None:
        raise RuntimeError("OR-Tools found no feasible solution")

    routes: Dict[int, List[int]] = {}
    for v_pos in range(n_vehicles):
        index = routing.Start(v_pos)
        stops: List[int] = []
        while not routing.IsEnd(index):
            node = manager.IndexToNode(index)
            if node != 0:
                stops.append(node)
            index = solution.Value(routing.NextVar(index))
        if stops:
            routes[v_pos] = stops

    dropped: List[int] = []
    for o in orders:
        index = manager.NodeToIndex(o["idx"])
        if solution.Value(routing.NextVar(index)) == index:
            dropped.append(o["idx"])

    return routes, dropped


class OptimizationService:
    """Orchestrates the optimization workflow for a delivery date."""

    def __init__(self, db: AsyncSession):
        self.db = db
        self.order_service = OrderService(db)
        self.vehicle_service = VehicleService(db)
        self.neshan = NeshanClient(
            distance_matrix_key=settings.NESHAN_DISTANCE_MATRIX_KEY,
            tsp_key=settings.NESHAN_TSP_KEY,
        )

    async def optimize_for_date(
        self,
        delivery_date: date,
        order_ids: Optional[List[str]] = None,
        vehicle_ids: Optional[List[str]] = None,
    ) -> OptimizationResult:
        run_id = str(uuid.uuid4())
        start_time = datetime.utcnow()
        logger.info("Starting optimization run %s for %s", run_id, delivery_date)

        # --- Hard rule: one active optimization per delivery date
        existing = await self.db.execute(
            select(OptimizationLog).where(
                OptimizationLog.delivery_date == delivery_date,
                OptimizationLog.is_active.is_(True),
                OptimizationLog.status == "success",
            )
        )
        prior = existing.scalar_one_or_none()
        if prior is not None:
            raise OptimizationConflictError(
                f"An optimization for {delivery_date} already exists "
                f"(run {prior.optimization_run_id}). Only one optimization "
                f"per delivery date is allowed."
            )

        try:
            result = await self._run(
                run_id, delivery_date, order_ids, vehicle_ids, start_time
            )
        except (OptimizationConflictError, OptimizationInputError):
            raise
        except Exception as e:
            logger.error("Optimization %s failed: %s", run_id, e, exc_info=True)
            await self._log_failure(run_id, delivery_date, str(e))
            raise

        await self._persist(run_id, delivery_date, result)
        return result

    async def _run(
        self,
        run_id: str,
        delivery_date: date,
        order_ids: Optional[List[str]],
        vehicle_ids: Optional[List[str]],
        start_time: datetime,
    ) -> OptimizationResult:
        warnings: List[str] = []

        # --- Orders
        if order_ids:
            fetched = [await self.order_service.get_order(uuid.UUID(oid)) for oid in order_ids]
            orders = [
                o for o in fetched
                if o and o.status == OrderStatus.PENDING and o.delivery_date == delivery_date
            ]
        else:
            orders = await self.order_service.get_pending_orders_by_date(delivery_date)
        if not orders:
            raise OptimizationInputError(
                f"No pending orders for delivery date {delivery_date}."
            )

        # --- Vehicles
        if vehicle_ids:
            fetched_v = [await self.vehicle_service.get_vehicle(uuid.UUID(vid)) for vid in vehicle_ids]
            vehicles = [v for v in fetched_v if v and v.is_active]
        else:
            vehicles, _ = await self.vehicle_service.get_active_vehicles(limit=1000)
        if not vehicles:
            raise OptimizationInputError("No active vehicles available.")

        # --- Traffic zone eligibility
        zone = get_traffic_zone_polygon()
        permitted_positions = [i for i, v in enumerate(vehicles) if v.has_traffic_permit]
        zone_blocked_orders: List[Order] = []
        solvable_orders: List[Order] = []
        for order in orders:
            in_zone = is_in_traffic_zone(
                order.delivery_latitude, order.delivery_longitude, zone
            )
            if in_zone and not permitted_positions:
                zone_blocked_orders.append(order)
            else:
                solvable_orders.append(order)
        if zone_blocked_orders:
            warnings.append(
                f"{len(zone_blocked_orders)} order(s) are inside the traffic "
                f"zone but no active vehicle has a traffic permit; they were "
                f"left unassigned."
            )
        if not solvable_orders:
            raise OptimizationInputError(
                "All pending orders are inside the traffic zone and no active "
                "vehicle has a traffic permit."
            )

        # --- Neshan traffic-aware travel matrix (node 0 = depot)
        points = [(settings.DEPOT_LAT, settings.DEPOT_LON)] + [
            (o.delivery_latitude, o.delivery_longitude) for o in solvable_orders
        ]
        dist_km, dur_min = await self.neshan.get_distance_duration_matrix(points)

        # --- Solver input
        work_start = settings.WORK_START_HOUR * 60
        work_end = settings.WORK_END_HOUR * 60
        solver_orders = []
        for i, order in enumerate(solvable_orders):
            win_start = order.delivery_time_window_start.hour * 60 + order.delivery_time_window_start.minute
            win_end = order.delivery_time_window_end.hour * 60 + order.delivery_time_window_end.minute
            win_start = max(win_start, work_start)
            win_end = min(win_end, work_end)
            if win_start > win_end:
                warnings.append(
                    f"Order {order.id} time window is outside working hours; "
                    f"treated as full workday."
                )
                win_start, win_end = work_start, work_end
            in_zone = is_in_traffic_zone(
                order.delivery_latitude, order.delivery_longitude, zone
            )
            solver_orders.append({
                "idx": i + 1,
                "weight_g": int(float(order.weight_kg) * 1000),
                "volume_l": int(float(order.volume_m3) * 1000),
                "win_start_min": win_start,
                "win_end_min": win_end,
                "allowed_vehicles": permitted_positions if in_zone else None,
            })
        solver_vehicles = [
            {
                "cap_weight_g": int(float(v.max_weight_kg) * 1000),
                "cap_volume_l": int(float(v.max_volume_m3) * 1000),
                "cost_per_km": float(v.cost_per_km),
            }
            for v in vehicles
        ]

        # --- Solve (CPU-bound: worker thread)
        vehicle_routes, dropped_nodes = await asyncio.to_thread(
            _solve_cvrptw_sync,
            solver_orders,
            solver_vehicles,
            dist_km,
            dur_min,
            work_start,
            work_end,
            settings.SERVICE_TIME_MIN,
            settings.OPTIMIZATION_TIME_LIMIT_SEC,
        )
        if dropped_nodes:
            warnings.append(
                f"{len(dropped_nodes)} order(s) could not be feasibly assigned "
                f"(capacity/time-window constraints) and were left unassigned."
            )

        # --- Finalize each route: Neshan TSP sequencing + matrix leg distances
        routes: List[RouteData] = []
        for v_pos, stop_nodes in vehicle_routes.items():
            vehicle = vehicles[v_pos]
            ordered_nodes = await self._sequence_route(stop_nodes, points, warnings)

            legs: List[float] = []
            prev = 0  # depot
            for node in ordered_nodes:
                legs.append(dist_km[prev][node])
                prev = node
            legs.append(dist_km[prev][0])  # back to depot
            # leg_distances_km[i] = stop i -> next stop; last = -> depot.
            # The depot->first-stop leg is part of the route total only.
            route_total = sum(legs)
            stop_legs = legs[1:]

            route_orders = [solvable_orders[n - 1] for n in ordered_nodes]
            total_weight = sum(float(o.weight_kg) for o in route_orders)
            total_volume = sum(float(o.volume_m3) for o in route_orders)
            cost = route_total * float(vehicle.cost_per_km)

            routes.append(RouteData(
                vehicle_id=str(vehicle.id),
                orders=route_orders,
                leg_distances_km=stop_legs,
                total_distance_km=round(route_total, 2),
                total_weight_kg=round(total_weight, 2),
                total_volume_m3=round(total_volume, 3),
                estimated_cost=round(cost, 2),
            ))

        unassigned = [str(o.id) for o in zone_blocked_orders] + [
            str(solvable_orders[n - 1].id) for n in dropped_nodes
        ]
        exec_ms = int((datetime.utcnow() - start_time).total_seconds() * 1000)

        return OptimizationResult(
            optimization_run_id=run_id,
            routes=routes,
            unassigned_order_ids=unassigned,
            total_distance_km=round(sum(r.total_distance_km for r in routes), 2),
            total_cost=round(sum(r.estimated_cost for r in routes), 2),
            execution_time_ms=exec_ms,
            success=True,
            message=None,
            warnings=warnings,
        )

    async def _sequence_route(
        self,
        stop_nodes: List[int],
        points: List[Tuple[float, float]],
        warnings: List[str],
    ) -> List[int]:
        """Final stop order via Neshan TSP; keeps OR-Tools order on API failure
        (leg distances still come from the Neshan matrix either way)."""
        if len(stop_nodes) < 2:
            return stop_nodes
        waypoints = [points[0]] + [points[n] for n in stop_nodes]
        try:
            sequence = await self.neshan.get_tsp_sequence(waypoints, round_trip=True)
            # sequence[0] == 0 is the depot; remaining entries are 1-based
            # positions into stop_nodes.
            return [stop_nodes[pos - 1] for pos in sequence[1:]]
        except NeshanAPIError as e:
            logger.warning("Neshan TSP failed, keeping OR-Tools order: %s", e)
            warnings.append(
                f"Neshan TSP sequencing failed for one route ({e}); "
                f"OR-Tools stop order was kept."
            )
            return stop_nodes

    async def _persist(
        self, run_id: str, delivery_date: date, result: OptimizationResult
    ) -> None:
        """Persist routes, assignments, order updates, and the run log in one
        transaction."""
        try:
            for route_data in result.routes:
                route = Route(
                    vehicle_id=route_data.vehicle_id,
                    total_distance_km=route_data.total_distance_km,
                    total_weight_kg=route_data.total_weight_kg,
                    total_volume_m3=route_data.total_volume_m3,
                    estimated_cost=route_data.estimated_cost,
                    status=RouteStatus.PLANNED,
                    optimization_run_id=run_id,
                )
                self.db.add(route)
                await self.db.flush()  # obtain route.id without committing

                for seq, (order, leg_km) in enumerate(
                    zip(route_data.orders, route_data.leg_distances_km), start=1
                ):
                    self.db.add(RouteAssignment(
                        route_id=route.id,
                        order_id=order.id,
                        sequence_number=seq,
                        distance_to_next_km=round(leg_km, 2),
                    ))
                    order.status = OrderStatus.ASSIGNED
                    order.optimization_run_id = run_id
                    self.db.add(order)

            self.db.add(OptimizationLog(
                optimization_run_id=run_id,
                delivery_date=delivery_date,
                is_active=True,
                total_orders_count=sum(len(r.orders) for r in result.routes)
                + len(result.unassigned_order_ids),
                total_vehicles_count=len(result.routes),
                routes_created_count=len(result.routes),
                total_distance_km=result.total_distance_km,
                total_estimated_cost=result.total_cost,
                execution_time_ms=result.execution_time_ms,
                status="success",
            ))
            await self.db.commit()
            logger.info("Persisted %d routes for run %s", len(result.routes), run_id)
        except Exception:
            await self.db.rollback()
            raise

    async def _log_failure(self, run_id: str, delivery_date: date, error: str) -> None:
        """Record a failed run (inactive — does not block retries)."""
        try:
            await self.db.rollback()
            self.db.add(OptimizationLog(
                optimization_run_id=run_id,
                delivery_date=delivery_date,
                is_active=False,
                status="failed",
                error_message=error[:2000],
            ))
            await self.db.commit()
        except Exception:
            logger.error("Could not write failure log for run %s", run_id, exc_info=True)
            await self.db.rollback()
