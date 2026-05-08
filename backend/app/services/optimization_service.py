"""
Optimization Service - CVRPTW/TSP Solver
Handles route optimization using Google OR-Tools with distance matrix calculation.
"""

import logging
import uuid
from datetime import date, datetime, time
from typing import Optional, List, Dict, Tuple
from dataclasses import dataclass
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models import Order, Vehicle, Route, RouteAssignment, OrderStatus, RouteStatus, OptimizationLog
from app.services.order_service import OrderService
from app.services.vehicle_service import VehicleService
from app.services.depot_service import DepotService
from app.core.config import settings

logger = logging.getLogger(__name__)


@dataclass
class OptimizationInput:
    """Input data for optimization."""
    orders: List[Order]
    vehicles: List[Vehicle]
    depot_lat: float
    depot_lon: float
    vehicle_count: int
    order_count: int


@dataclass
class OptimizationResult:
    """Output data from optimization."""
    routes: List['RouteData']
    total_distance_km: float
    total_cost: float
    execution_time_ms: int
    success: bool
    error_message: Optional[str] = None


@dataclass
class RouteData:
    """Single route result."""
    vehicle_id: str
    orders: List[Order]
    total_distance_km: float
    total_weight_kg: float
    total_volume_m3: float
    estimated_cost: float
    sequence: List[int]  # 1-indexed order sequence


class DistanceMatrixBuilder:
    """
    Builds distance matrix using Euclidean distance approximation.
    Can be extended to use real-world distances (Neshan API).
    """
    
    @staticmethod
    def euclidean_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """
        Calculate Euclidean distance between two coordinates.
        Uses simple formula (not accounting for Earth's curvature).
        For accurate distances, integrate Neshan Distance API.
        """
        import math
        lat_diff = lat2 - lat1
        lon_diff = lon2 - lon1
        # Rough conversion: 1 degree latitude ~= 111 km, 1 degree longitude ~= 111 * cos(lat) km
        lat_km = lat_diff * 111
        lon_km = lon_diff * 111 * math.cos(math.radians(lat1))
        return math.sqrt(lat_km**2 + lon_km**2)
    
    @staticmethod
    def build_distance_matrix(
        depot_lat: float,
        depot_lon: float,
        orders: List[Order],
    ) -> Tuple[List[List[float]], Dict[int, str]]:
        """
        Build distance matrix for depot + orders.
        Returns: (distance_matrix, order_id_map)
        
        Distance matrix structure:
        - Index 0: depot
        - Index 1..n: orders (in order list sequence)
        """
        n = len(orders) + 1  # depot + orders
        distance_matrix = [[0.0] * n for _ in range(n)]
        order_id_map = {0: "DEPOT"}
        
        # Depot to orders and orders to depot
        for i, order in enumerate(orders):
            idx = i + 1
            order_id_map[idx] = str(order.id)
            dist = DistanceMatrixBuilder.euclidean_distance(
                depot_lat, depot_lon,
                order.delivery_latitude, order.delivery_longitude
            )
            distance_matrix[0][idx] = dist
            distance_matrix[idx][0] = dist
        
        # Orders to orders
        for i, order1 in enumerate(orders):
            for j, order2 in enumerate(orders):
                if i != j:
                    idx1 = i + 1
                    idx2 = j + 1
                    dist = DistanceMatrixBuilder.euclidean_distance(
                        order1.delivery_latitude, order1.delivery_longitude,
                        order2.delivery_latitude, order2.delivery_longitude
                    )
                    distance_matrix[idx1][idx2] = dist
        
        return distance_matrix, order_id_map


class CVRPTWSolver:
    """
    Capacitated Vehicle Routing Problem with Time Windows Solver.
    Uses Google OR-Tools for optimization.
    """
    
    def __init__(self):
        try:
            from ortools.linear_solver import pywraplp
            from ortools.constraint_solver import routing_enums_pb2, pywrapcp
            self.routing_enums_pb2 = routing_enums_pb2
            self.pywrapcp = pywrapcp
            self.solver_available = True
        except ImportError:
            logger.warning("Google OR-Tools not available. Using fallback solver.")
            self.solver_available = False
    
    async def solve(
        self,
        opt_input: OptimizationInput,
        distance_matrix: List[List[float]],
        order_id_map: Dict[int, str],
    ) -> OptimizationResult:
        """
        Solve CVRPTW or TSP problem depending on vehicle count.
        """
        start_time = datetime.utcnow()
        
        if not self.solver_available:
            logger.warning("OR-Tools not available. Returning fallback solution.")
            return await self._fallback_solve(opt_input, order_id_map)
        
        try:
            if opt_input.vehicle_count == 1:
                # Single vehicle: solve as TSP with Time Windows
                logger.info("Single vehicle detected. Solving as TSP-TW.")
                result = await self._solve_tsp_tw(
                    opt_input, distance_matrix, order_id_map
                )
            else:
                # Multiple vehicles: solve as CVRPTW
                logger.info(f"Multiple vehicles ({opt_input.vehicle_count}). Solving as CVRPTW.")
                result = await self._solve_cvrptw(
                    opt_input, distance_matrix, order_id_map
                )
            
            # Calculate execution time
            exec_time_ms = int((datetime.utcnow() - start_time).total_seconds() * 1000)
            result.execution_time_ms = exec_time_ms
            result.success = True
            
            return result
        
        except Exception as e:
            logger.error(f"Optimization failed: {str(e)}")
            exec_time_ms = int((datetime.utcnow() - start_time).total_seconds() * 1000)
            return OptimizationResult(
                routes=[],
                total_distance_km=0,
                total_cost=0,
                execution_time_ms=exec_time_ms,
                success=False,
                error_message=str(e)
            )
    
    async def _solve_tsp_tw(
        self,
        opt_input: OptimizationInput,
        distance_matrix: List[List[float]],
        order_id_map: Dict[int, str],
    ) -> OptimizationResult:
        """Solve single-vehicle TSP with Time Windows."""
        
        vehicle = opt_input.vehicles[0]
        orders = opt_input.orders
        
        # Create routing index manager and model
        manager = self.pywrapcp.RoutingIndexManager(
            len(distance_matrix), 1, 0  # num_locations, num_vehicles, depot
        )
        routing = self.pywrapcp.RoutingModel(manager)
        
        # Add distance callback
        def distance_callback(from_idx, to_idx):
            return distance_matrix[manager.IndexToNode(from_idx)][manager.IndexToNode(to_idx)]
        
        transit_callback_index = routing.RegisterTransitCallback(distance_callback)
        routing.SetArcCostEvaluatorOfAllVehicles(transit_callback_index)
        
        # Add capacity constraint
        def demand_callback(from_idx):
            node = manager.IndexToNode(from_idx)
            if node == 0:  # depot
                return 0
            return orders[node - 1].weight_kg
        
        demand_callback_index = routing.RegisterUnaryTransitCallback(demand_callback)
        routing.AddDimensionWithSlackStartEndAllExpressions(
            demand_callback_index,
            0,  # slack
            int(float(vehicle.max_weight_kg)),  # vehicle capacity
            True,  # start cumul to zero
            "Weight"
        )
        
        # Add time windows
        time_dimension_name = 'Time'
        routing.AddDimension(
            transit_callback_index,
            30,  # allow 30 min slack
            24 * 60,  # max time (24 hours in minutes)
            False,  # don't force start cumul to zero
            time_dimension_name
        )
        time_dimension = routing.GetDimensionOrDie(time_dimension_name)
        
        # Add time window constraints
        for order_idx, order in enumerate(orders):
            node_idx = manager.NodeToIndex(order_idx + 1)
            start_minutes = int(order.delivery_time_window_start.hour * 60 + 
                               order.delivery_time_window_start.minute)
            end_minutes = int(order.delivery_time_window_end.hour * 60 + 
                             order.delivery_time_window_end.minute)
            time_dimension.CumulVar(node_idx).SetRange(start_minutes, end_minutes)
        
        # Solve
        search_parameters = self.pywrapcp.DefaultRoutingSearchParameters()
        search_parameters.first_solution_strategy = (
            self.routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
        )
        solution = routing.SolveFromAssignmentWithParameters(
            routing.GetAssignmentFromOtherModelAssignment(routing.ReadAssignmentFromRoutes([[0]])), 
            search_parameters
        )
        
        if not solution:
            logger.warning("TSP-TW solver found no solution. Using fallback.")
            return await self._fallback_solve(opt_input, order_id_map)
        
        # Extract route
        route_distances = []
        route_orders = []
        route_sequence = []
        
        index = routing.Start(0)
        route_dist = 0
        seq = 1
        
        while not routing.IsEnd(index):
            node = manager.IndexToNode(index)
            if node > 0:
                route_orders.append(orders[node - 1])
                route_sequence.append(seq)
                seq += 1
            
            previous_index = index
            index = solution.Value(routing.NextVar(index))
            route_dist += routing.GetArcCostForVehicle(previous_index, index, 0)
        
        # Calculate totals
        total_weight = sum(o.weight_kg for o in route_orders)
        total_volume = sum(o.volume_m3 for o in route_orders)
        total_cost = route_dist * float(vehicle.cost_per_km)
        
        route_data = RouteData(
            vehicle_id=str(vehicle.id),
            orders=route_orders,
            total_distance_km=float(route_dist),
            total_weight_kg=float(total_weight),
            total_volume_m3=float(total_volume),
            estimated_cost=float(total_cost),
            sequence=route_sequence
        )
        
        return OptimizationResult(
            routes=[route_data],
            total_distance_km=float(route_dist),
            total_cost=float(total_cost),
            execution_time_ms=0,  # set by caller
            success=True
        )
    
    async def _solve_cvrptw(
        self,
        opt_input: OptimizationInput,
        distance_matrix: List[List[float]],
        order_id_map: Dict[int, str],
    ) -> OptimizationResult:
        """Solve multi-vehicle CVRPTW."""
        logger.info("CVRPTW solver not yet implemented. Using fallback.")
        return await self._fallback_solve(opt_input, order_id_map)
    
    async def _fallback_solve(
        self,
        opt_input: OptimizationInput,
        order_id_map: Dict[int, str],
    ) -> OptimizationResult:
        """
        Fallback greedy solver when OR-Tools is unavailable.
        Assigns orders to vehicles in round-robin fashion respecting capacity.
        """
        logger.warning("Using fallback greedy solver.")
        
        routes = []
        active_vehicles = [v for v in opt_input.vehicles if v.is_active]
        
        if not active_vehicles:
            return OptimizationResult(
                routes=[],
                total_distance_km=0,
                total_cost=0,
                execution_time_ms=0,
                success=False,
                error_message="No active vehicles available"
            )
        
        unassigned_orders = list(opt_input.orders)
        vehicle_routes = {str(v.id): [] for v in active_vehicles}
        vehicle_weights = {str(v.id): 0.0 for v in active_vehicles}
        vehicle_volumes = {str(v.id): 0.0 for v in active_vehicles}
        
        # Simple greedy assignment
        for order in unassigned_orders:
            assigned = False
            for vehicle in active_vehicles:
                v_id = str(vehicle.id)
                new_weight = vehicle_weights[v_id] + float(order.weight_kg)
                new_volume = vehicle_volumes[v_id] + float(order.volume_m3)
                
                if (new_weight <= float(vehicle.max_weight_kg) and 
                    new_volume <= float(vehicle.max_volume_m3)):
                    vehicle_routes[v_id].append(order)
                    vehicle_weights[v_id] = new_weight
                    vehicle_volumes[v_id] = new_volume
                    assigned = True
                    break
            
            if not assigned:
                logger.warning(f"Could not assign order {order.id}")
        
        # Build result
        total_dist = 0
        total_cost = 0
        
        for vehicle in active_vehicles:
            v_id = str(vehicle.id)
            orders_in_route = vehicle_routes[v_id]
            
            if not orders_in_route:
                continue
            
            # Calculate simple distance (sum of depot -> order -> depot)
            route_dist = 0
            # This is approximate; real implementation uses Neshan API
            
            estimated_cost = route_dist * float(vehicle.cost_per_km)
            
            route_data = RouteData(
                vehicle_id=v_id,
                orders=orders_in_route,
                total_distance_km=float(route_dist),
                total_weight_kg=float(vehicle_weights[v_id]),
                total_volume_m3=float(vehicle_volumes[v_id]),
                estimated_cost=float(estimated_cost),
                sequence=list(range(1, len(orders_in_route) + 1))
            )
            routes.append(route_data)
            total_dist += route_dist
            total_cost += estimated_cost
        
        return OptimizationResult(
            routes=routes,
            total_distance_km=float(total_dist),
            total_cost=float(total_cost),
            execution_time_ms=0,
            success=True
        )


class OptimizationService:
    """
    Main optimization service orchestrating the entire optimization workflow.
    """
    
    def __init__(self, db: AsyncSession):
        self.db = db
        self.order_service = OrderService(db)
        self.vehicle_service = VehicleService(db)
        self.depot_service = DepotService(db)
        self.solver = CVRPTWSolver()
    
    async def optimize_for_date(
        self,
        delivery_date: date,
        order_ids: Optional[List[str]] = None,
        vehicle_ids: Optional[List[str]] = None,
    ) -> OptimizationResult:
        """
        Main optimization entry point for a specific delivery date.
        
        Workflow:
        1. Fetch pending orders for delivery_date
        2. Fetch active vehicles
        3. Build distance matrix (Euclidean approximation)
        4. Solve CVRPTW/TSP
        5. Store routes and assignments in database
        6. Log optimization run
        """
        run_id = str(uuid.uuid4())
        logger.info(f"Starting optimization run {run_id} for date {delivery_date}")
        
        try:
            # Step 1: Fetch orders
            if order_ids:
                orders = [await self.order_service.get_order(oid) for oid in order_ids]
                orders = [o for o in orders if o and o.status == OrderStatus.PENDING]
            else:
                orders = await self.order_service.get_pending_orders_by_date(delivery_date)
            
            logger.info(f"Found {len(orders)} pending orders for {delivery_date}")
            
            if not orders:
                logger.warning("No pending orders to optimize.")
                return OptimizationResult(
                    routes=[],
                    total_distance_km=0,
                    total_cost=0,
                    execution_time_ms=0,
                    success=True,
                    error_message="No pending orders"
                )
            
            # Step 2: Fetch vehicles
            if vehicle_ids:
                vehicles = [await self.vehicle_service.get_vehicle(vid) for vid in vehicle_ids]
                vehicles = [v for v in vehicles if v and v.is_active]
            else:
                vehicles, _ = await self.vehicle_service.get_active_vehicles()
            
            logger.info(f"Using {len(vehicles)} active vehicles")
            
            if not vehicles:
                logger.error("No active vehicles available for optimization.")
                return OptimizationResult(
                    routes=[],
                    total_distance_km=0,
                    total_cost=0,
                    execution_time_ms=0,
                    success=False,
                    error_message="No active vehicles"
                )
            
            # Step 3: Build distance matrix
            distance_matrix, order_id_map = DistanceMatrixBuilder.build_distance_matrix(
                settings.DEPOT_LAT,
                settings.DEPOT_LON,
                orders
            )
            
            # Step 4: Prepare input
            opt_input = OptimizationInput(
                orders=orders,
                vehicles=vehicles,
                depot_lat=settings.DEPOT_LAT,
                depot_lon=settings.DEPOT_LON,
                vehicle_count=len(vehicles),
                order_count=len(orders),
            )
            
            # Step 5: Solve
            result = await self.solver.solve(opt_input, distance_matrix, order_id_map)
            
            if not result.success:
                logger.error(f"Optimization failed: {result.error_message}")
                await self._log_optimization(run_id, opt_input, result, "failed")
                return result
            
            # Step 6: Store routes and assignments
            await self._persist_routes(run_id, result, delivery_date)
            
            # Step 7: Log optimization
            await self._log_optimization(run_id, opt_input, result, "success")
            
            logger.info(f"Optimization {run_id} completed successfully.")
            return result
        
        except Exception as e:
            logger.error(f"Optimization error: {str(e)}", exc_info=True)
            await self._log_optimization(run_id, None, None, "failed", str(e))
            return OptimizationResult(
                routes=[],
                total_distance_km=0,
                total_cost=0,
                execution_time_ms=0,
                success=False,
                error_message=f"Internal error: {str(e)}"
            )
    
    async def _persist_routes(
        self,
        run_id: str,
        result: OptimizationResult,
        delivery_date: date,
    ):
        """Save routes and assignments to database."""
        logger.info(f"Persisting {len(result.routes)} routes for run {run_id}")
        
        depot = await self.depot_service.get_or_create_default_depot()
        
        for route_data in result.routes:
            # Create route
            route = Route(
                vehicle_id=route_data.vehicle_id,
                depot_id=depot.id,
                total_distance_km=route_data.total_distance_km,
                total_weight_kg=route_data.total_weight_kg,
                total_volume_m3=route_data.total_volume_m3,
                estimated_cost=route_data.estimated_cost,
                status=RouteStatus.PLANNED,
                optimization_run_id=run_id
            )
            self.db.add(route)
            await self.db.commit()
            await self.db.refresh(route)
            
            # Create assignments
            for seq, order in enumerate(route_data.orders, start=1):
                assignment = RouteAssignment(
                    route_id=route.id,
                    order_id=order.id,
                    sequence_number=seq,
                    distance_to_next_km=None  # Will be filled by Neshan API
                )
                self.db.add(assignment)
                
                # Update order status to assigned
                order.status = OrderStatus.ASSIGNED
                self.db.add(order)
            
            await self.db.commit()
        
        logger.info(f"Persisted routes for run {run_id}")
    
    async def _log_optimization(
        self,
        run_id: str,
        opt_input: Optional[OptimizationInput],
        result: Optional[OptimizationResult],
        status: str,
        error_msg: Optional[str] = None,
    ):
        """Log optimization run to database."""
        log = OptimizationLog(
            optimization_run_id=run_id,
            total_orders_count=opt_input.order_count if opt_input else 0,
            total_vehicles_count=opt_input.vehicle_count if opt_input else 0,
            routes_created_count=len(result.routes) if result else 0,
            total_distance_km=result.total_distance_km if result else 0,
            total_estimated_cost=result.total_cost if result else 0,
            execution_time_ms=result.execution_time_ms if result else 0,
            status=status,
            error_message=error_msg,
        )
        self.db.add(log)
        await self.db.commit()
        logger.info(f"Logged optimization {run_id} with status {status}")
