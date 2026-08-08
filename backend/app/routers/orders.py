"""
Orders API router.
Defines HTTP endpoints for order operations.
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from uuid import UUID
from datetime import date

from app.core.database import get_db
from app.models import OrderStatus
from app.schemas import (
    OrderCreate, OrderUpdate, OrderStatusUpdate, 
    OrderResponse, OrderListResponse
)
from app.services.order_service import OrderService

router = APIRouter(prefix="/orders", tags=["orders"])


@router.post("/", response_model=OrderResponse, status_code=201)
async def create_order(
    order_data: OrderCreate,
    db: AsyncSession = Depends(get_db),
):
    """Create a new order."""
    service = OrderService(db)
    db_order = await service.create_order(order_data)
    return db_order


@router.get("/", response_model=OrderListResponse)
async def list_orders(
    status: OrderStatus | None = Query(None, description="Filter by status"),
    delivery_date: date | None = Query(None, description="Filter by delivery date"),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: AsyncSession = Depends(get_db),
):
    """List all orders with optional filtering."""
    service = OrderService(db)
    orders, total = await service.list_orders(
        status=status,
        delivery_date=delivery_date,
        skip=skip,
        limit=limit,
    )
    return OrderListResponse(
        items=orders,
        total=total,
        skip=skip,
        limit=limit,
    )


@router.get("/{order_id}", response_model=OrderResponse)
async def get_order(
    order_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Get a specific order by ID."""
    service = OrderService(db)
    order = await service.get_order(order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@router.patch("/{order_id}", response_model=OrderResponse)
async def update_order(
    order_id: UUID,
    order_data: OrderUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update an order."""
    service = OrderService(db)
    order = await service.update_order(order_id, order_data)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@router.patch("/{order_id}/status", response_model=OrderResponse)
async def update_order_status(
    order_id: UUID,
    status_data: OrderStatusUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update order status."""
    service = OrderService(db)
    order = await service.update_order_status(order_id, status_data)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@router.delete("/{order_id}", status_code=204)
async def delete_order(
    order_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Delete/cancel an order."""
    service = OrderService(db)
    success = await service.delete_order(order_id)
    if not success:
        raise HTTPException(status_code=404, detail="Order not found")
    return None
