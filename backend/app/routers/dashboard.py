"""
Dashboard API router.
Defines HTTP endpoints for dashboard data.
"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime, timedelta

from app.core.database import get_db
from app.schemas import DashboardSummary, DashboardOrderStats, DashboardVehicleStats, DashboardActivity
from app.models import Order, Vehicle, OrderStatus
from sqlalchemy import select
from uuid import uuid4

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummary)
async def get_dashboard_summary(db: AsyncSession = Depends(get_db)):
    """Get dashboard summary with stats and recent activities."""
    
    # Get order statistics
    query_pending = select(Order).where(Order.status == OrderStatus.PENDING)
    query_assigned = select(Order).where(Order.status == OrderStatus.ASSIGNED)
    query_delivered = select(Order).where(Order.status == OrderStatus.DELIVERED)
    query_all = select(Order)
    
    result_pending = await db.execute(query_pending)
    result_assigned = await db.execute(query_assigned)
    result_delivered = await db.execute(query_delivered)
    result_all = await db.execute(query_all)
    
    pending_count = len(result_pending.scalars().all())
    assigned_count = len(result_assigned.scalars().all())
    delivered_count = len(result_delivered.scalars().all())
    all_orders = result_all.scalars().all()
    total_orders = len(all_orders)
    cancelled_count = total_orders - pending_count - assigned_count - delivered_count
    
    order_stats = DashboardOrderStats(
        pending=pending_count,
        assigned=assigned_count,
        delivered=delivered_count,
        cancelled=cancelled_count,
        total=total_orders,
    )
    
    # Get vehicle statistics
    query_vehicles_all = select(Vehicle)
    result_vehicles = await db.execute(query_vehicles_all)
    all_vehicles = result_vehicles.scalars().all()
    active_count = sum(1 for v in all_vehicles if v.is_active)
    inactive_count = len(all_vehicles) - active_count
    
    vehicle_stats = DashboardVehicleStats(
        active=active_count,
        inactive=inactive_count,
        total=len(all_vehicles),
    )
    
    # Get recent activities (last 10 orders and vehicles created)
    activities = []
    
    # Recent orders (last 10)
    recent_orders = sorted(all_orders, key=lambda x: x.created_at, reverse=True)[:10]
    for order in recent_orders:
        activities.append(DashboardActivity(
            id=order.id,
            type="order",
            message=f"سفارش جدید: {order.customer_name}",
            timestamp=order.created_at,
            icon_type="primary",
        ))
    
    # Recent vehicles (last 5)
    recent_vehicles = sorted(all_vehicles, key=lambda x: x.created_at, reverse=True)[:5]
    for vehicle in recent_vehicles:
        activities.append(DashboardActivity(
            id=vehicle.id,
            type="vehicle",
            message=f"وسیله نقلیه جدید: {vehicle.name}",
            timestamp=vehicle.created_at,
            icon_type="success",
        ))
    
    # Sort activities by timestamp, most recent first
    activities = sorted(activities, key=lambda x: x.timestamp, reverse=True)[:10]
    
    return DashboardSummary(
        order_stats=order_stats,
        vehicle_stats=vehicle_stats,
        recent_activities=activities,
        total_routes_today=0,  # Will be calculated from routes
        total_distance_today=0.0,  # Will be calculated from routes
    )
