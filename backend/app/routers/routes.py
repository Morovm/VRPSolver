"""
Routes API router — read-only visibility into saved optimization results.
"""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.models import OptimizationLog, Order, OrderStatus, Route, RouteAssignment
from app.schemas import RouteDetail, RoutesForDateResponse, RouteStop

router = APIRouter(prefix="/routes", tags=["routes"])


def _route_to_detail(route: Route) -> RouteDetail:
    stops = [
        RouteStop(
            sequence_number=a.sequence_number,
            distance_to_next_km=float(a.distance_to_next_km) if a.distance_to_next_km is not None else None,
            order=a.order,
        )
        for a in sorted(route.assignments, key=lambda a: a.sequence_number)
    ]
    return RouteDetail(
        id=route.id,
        vehicle=route.vehicle,
        status=route.status,
        optimization_run_id=route.optimization_run_id,
        total_distance_km=float(route.total_distance_km) if route.total_distance_km is not None else None,
        total_weight_kg=float(route.total_weight_kg or 0),
        total_volume_m3=float(route.total_volume_m3 or 0),
        estimated_cost=float(route.estimated_cost) if route.estimated_cost is not None else None,
        created_at=route.created_at,
        stops=stops,
    )


@router.get("/", response_model=RoutesForDateResponse)
async def list_routes_for_date(
    delivery_date: date = Query(..., description="Delivery date (YYYY-MM-DD)"),
    db: AsyncSession = Depends(get_db),
):
    """
    Saved routes of the active optimization run for a delivery date.
    Returns an empty route list (not an error) when no run exists yet.
    """
    log_result = await db.execute(
        select(OptimizationLog).where(
            OptimizationLog.delivery_date == delivery_date,
            OptimizationLog.is_active.is_(True),
            OptimizationLog.status == "success",
        )
    )
    log = log_result.scalar_one_or_none()
    if log is None:
        return RoutesForDateResponse(delivery_date=delivery_date)

    routes_result = await db.execute(
        select(Route)
        .where(Route.optimization_run_id == log.optimization_run_id)
        .options(
            selectinload(Route.vehicle),
            selectinload(Route.assignments).selectinload(RouteAssignment.order),
        )
        .order_by(Route.created_at)
    )
    routes = routes_result.scalars().all()
    details = [_route_to_detail(r) for r in routes]

    # Orders for this date still pending = not covered by the run
    # (zone-blocked or infeasible during optimization).
    pending_result = await db.execute(
        select(Order).where(
            Order.delivery_date == delivery_date,
            Order.status == OrderStatus.PENDING,
        )
    )
    unassigned = pending_result.scalars().all()

    return RoutesForDateResponse(
        delivery_date=delivery_date,
        optimization_run_id=log.optimization_run_id,
        routes=details,
        unassigned_orders=unassigned,
        total_distance_km=round(sum(d.total_distance_km or 0 for d in details), 2),
        total_estimated_cost=round(sum(d.estimated_cost or 0 for d in details), 2),
    )


@router.get("/{route_id}", response_model=RouteDetail)
async def get_route(
    route_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Full detail of one saved route."""
    result = await db.execute(
        select(Route)
        .where(Route.id == route_id)
        .options(
            selectinload(Route.vehicle),
            selectinload(Route.assignments).selectinload(RouteAssignment.order),
        )
    )
    route = result.scalar_one_or_none()
    if route is None:
        raise HTTPException(status_code=404, detail="Route not found")
    return _route_to_detail(route)
