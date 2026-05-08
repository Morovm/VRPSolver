"""
Order service - Business logic for orders.
Handles CRUD operations and business rules.
"""

from uuid import UUID
from datetime import datetime, date
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models import Order, OrderStatus
from app.schemas import OrderCreate, OrderUpdate, OrderStatusUpdate, OrderResponse


class OrderService:
    """Order service for business logic."""
    
    def __init__(self, db: AsyncSession):
        self.db = db
    
    async def create_order(self, order_data: OrderCreate) -> Order:
        """Create a new order."""
        db_order = Order(
            customer_name=order_data.customer_name,
            customer_phone=order_data.customer_phone,
            delivery_address=order_data.delivery_address,
            delivery_latitude=order_data.delivery_latitude,
            delivery_longitude=order_data.delivery_longitude,
            delivery_date=order_data.delivery_date,
            weight_kg=order_data.weight_kg,
            volume_m3=order_data.volume_m3,
            delivery_time_window_start=order_data.delivery_time_window_start,
            delivery_time_window_end=order_data.delivery_time_window_end,
            status=OrderStatus.PENDING,
        )
        self.db.add(db_order)
        await self.db.commit()
        await self.db.refresh(db_order)
        return db_order
    
    async def get_order(self, order_id: UUID) -> Order | None:
        """Get order by ID."""
        query = select(Order).where(Order.id == order_id)
        result = await self.db.execute(query)
        return result.scalar_one_or_none()
    
    async def list_orders(
        self,
        status: OrderStatus | None = None,
        delivery_date: date | None = None,
        skip: int = 0,
        limit: int = 100,
    ) -> tuple[list[Order], int]:
        """List orders with optional filtering by status and/or delivery_date."""
        query = select(Order)
        
        if status:
            query = query.where(Order.status == status)
        
        if delivery_date:
            query = query.where(Order.delivery_date == delivery_date)
        
        # Get all orders for counting
        result = await self.db.execute(query)
        all_orders = result.scalars().all()
        total = len(all_orders)
        
        # Re-build query and apply pagination
        query = select(Order)
        if status:
            query = query.where(Order.status == status)
        if delivery_date:
            query = query.where(Order.delivery_date == delivery_date)
        
        query = query.offset(skip).limit(limit)
        result = await self.db.execute(query)
        orders = result.scalars().all()
        
        return orders, total
    
    async def get_pending_orders(self, skip: int = 0, limit: int = 100) -> tuple[list[Order], int]:
        """Get pending orders (status = pending)."""
        return await self.list_orders(status=OrderStatus.PENDING, skip=skip, limit=limit)
    
    async def get_pending_orders_by_date(self, delivery_date: date) -> list[Order]:
        """Get pending orders for a specific delivery_date (used in optimization)."""
        query = select(Order).where(
            (Order.status == OrderStatus.PENDING) &
            (Order.delivery_date == delivery_date)
        )
        result = await self.db.execute(query)
        return result.scalars().all()
    
    async def update_order(self, order_id: UUID, order_data: OrderUpdate) -> Order | None:
        """Update order."""
        order = await self.get_order(order_id)
        if not order:
            return None
        
        update_data = order_data.model_dump(exclude_unset=True)
        for key, value in update_data.items():
            setattr(order, key, value)
        
        self.db.add(order)
        await self.db.commit()
        await self.db.refresh(order)
        return order
    
    async def update_order_status(self, order_id: UUID, status_data: OrderStatusUpdate) -> Order | None:
        """Update order status."""
        order = await self.get_order(order_id)
        if not order:
            return None
        
        order.status = status_data.status
        
        # If marking as delivered, set delivered_at timestamp
        if status_data.status == OrderStatus.DELIVERED:
            order.delivered_at = datetime.utcnow()
        
        self.db.add(order)
        await self.db.commit()
        await self.db.refresh(order)
        return order
    
    async def delete_order(self, order_id: UUID) -> bool:
        """Delete order (soft delete via status change)."""
        order = await self.get_order(order_id)
        if not order:
            return False
        
        # Mark as cancelled instead of hard delete for audit trail
        order.status = OrderStatus.CANCELLED
        self.db.add(order)
        await self.db.commit()
        return True
