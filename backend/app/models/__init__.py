"""
SQLAlchemy ORM models for the application.
Defines all tables and their relationships.
"""

from datetime import datetime, time, date
from typing import Optional, List
from uuid import uuid4
from sqlalchemy import (
    Column, String, Float, Boolean, DateTime, 
    ForeignKey, Integer, Time, Text, Numeric, Enum, Index, Date
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import enum

from app.core.database import Base


class OrderStatus(str, enum.Enum):
    """Order status enum."""
    PENDING = "pending"
    ASSIGNED = "assigned"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"


class RouteStatus(str, enum.Enum):
    """Route status enum."""
    PLANNED = "planned"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class Depot(Base):
    """Central depot where vehicles start and end their routes."""
    
    __tablename__ = "depots"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    name = Column(String(255), nullable=False, unique=True)
    latitude = Column(Float, nullable=False)  # -90 to 90
    longitude = Column(Float, nullable=False)  # -180 to 180
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    vehicles = relationship("Vehicle", back_populates="depot")
    routes = relationship("Route", back_populates="depot")
    
    def __repr__(self):
        return f"<Depot {self.name} ({self.latitude}, {self.longitude})>"


class Vehicle(Base):
    """Fleet vehicles for deliveries."""
    
    __tablename__ = "vehicles"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    name = Column(String(255), nullable=False, unique=True)
    max_weight_kg = Column(Numeric(10, 2), nullable=False)
    max_volume_m3 = Column(Numeric(10, 2), nullable=False)
    cost_per_km = Column(Numeric(10, 4), nullable=False)
    is_active = Column(Boolean, default=True)
    depot_id = Column(UUID(as_uuid=True), ForeignKey("depots.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    # Soft delete flags
    is_deleted = Column(Boolean, default=False)
    deleted_at = Column(DateTime)
    
    # Relationships
    depot = relationship("Depot", back_populates="vehicles")
    routes = relationship("Route", back_populates="vehicle")
    
    __table_args__ = (
        Index("idx_vehicles_is_active", "is_active"),
        Index("idx_vehicles_depot_id", "depot_id"),
        Index("idx_vehicles_is_deleted", "is_deleted"),
    )
    
    def __repr__(self):
        status = "ACTIVE" if self.is_active else "INACTIVE"
        return f"<Vehicle {self.name} [{status}] - Capacity: {self.max_weight_kg}kg, {self.max_volume_m3}m³>"


class Order(Base):
    """Customer orders for delivery."""
    
    __tablename__ = "orders"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    customer_name = Column(String(255), nullable=False)
    customer_phone = Column(String(20))
    delivery_address = Column(Text, nullable=False)
    delivery_latitude = Column(Float, nullable=False)  # -90 to 90
    delivery_longitude = Column(Float, nullable=False)  # -180 to 180
    delivery_date = Column(Date, nullable=False)  # Date of delivery
    weight_kg = Column(Numeric(10, 2), nullable=False)
    volume_m3 = Column(Numeric(10, 2), nullable=False)
    delivery_time_window_start = Column(Time, nullable=False)
    delivery_time_window_end = Column(Time, nullable=False)
    status = Column(Enum(OrderStatus), default=OrderStatus.PENDING, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    delivered_at = Column(DateTime)
    # Soft delete flags
    is_deleted = Column(Boolean, default=False)
    deleted_at = Column(DateTime)
    # Marks which optimization run first included this order for its delivery_date.
    # Once set, the order is never part of any further optimizations for that date.
    optimization_run_id = Column(String(36), nullable=True)
    
    # Relationships
    # Vehicle assignment is now derived through: Route -> RouteAssignment -> Order
    route_assignments = relationship("RouteAssignment", back_populates="order")
    
    __table_args__ = (
        Index("idx_orders_status", "status"),
        Index("idx_orders_delivery_date", "delivery_date"),
        Index("idx_orders_status_delivery_date", "status", "delivery_date"),
        Index("idx_orders_created_at", "created_at"),
        Index("idx_orders_is_deleted", "is_deleted"),
        Index("idx_orders_optimization_run_id", "optimization_run_id"),
    )
    
    def __repr__(self):
        return f"<Order {self.id} - {self.customer_name} [{self.status.value}]>"


class Route(Base):
    """Optimized routes for vehicles."""
    
    __tablename__ = "routes"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    vehicle_id = Column(UUID(as_uuid=True), ForeignKey("vehicles.id"), nullable=False)
    depot_id = Column(UUID(as_uuid=True), ForeignKey("depots.id"), nullable=False)
    total_distance_km = Column(Numeric(12, 2))
    total_weight_kg = Column(Numeric(10, 2), default=0)
    total_volume_m3 = Column(Numeric(10, 2), default=0)
    estimated_cost = Column(Numeric(12, 4))
    status = Column(Enum(RouteStatus), default=RouteStatus.PLANNED, nullable=False)
    optimization_run_id = Column(String(36))  # Batch ID for this optimization run
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    completed_at = Column(DateTime)
    
    # Relationships
    vehicle = relationship("Vehicle", back_populates="routes")
    depot = relationship("Depot", back_populates="routes")
    assignments = relationship("RouteAssignment", back_populates="route", cascade="all, delete-orphan")
    
    __table_args__ = (
        Index("idx_routes_vehicle_id", "vehicle_id"),
        Index("idx_routes_depot_id", "depot_id"),
        Index("idx_routes_status", "status"),
        Index("idx_routes_created_at", "created_at"),
        Index("idx_routes_optimization_run_id", "optimization_run_id"),
    )
    
    def __repr__(self):
        return f"<Route {self.id} - Vehicle {self.vehicle_id} [{self.status.value}]>"


class RouteAssignment(Base):
    """Junction table: Order assignments within a Route with sequence."""
    
    __tablename__ = "route_assignments"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    route_id = Column(UUID(as_uuid=True), ForeignKey("routes.id", ondelete="CASCADE"), nullable=False)
    order_id = Column(UUID(as_uuid=True), ForeignKey("orders.id", ondelete="CASCADE"), nullable=False)
    sequence_number = Column(Integer, nullable=False)  # 1, 2, 3, ... order in route
    distance_to_next_km = Column(Numeric(12, 2))  # Distance from this order to next (or depot)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    route = relationship("Route", back_populates="assignments")
    order = relationship("Order", back_populates="route_assignments")
    
    __table_args__ = (
        Index("idx_route_assignments_route_id", "route_id"),
        Index("idx_route_assignments_order_id", "order_id"),
        Index("idx_route_assignments_sequence", "route_id", "sequence_number"),
    )
    
    def __repr__(self):
        return f"<RouteAssignment Route {self.route_id} - Order {self.order_id} (Seq: {self.sequence_number})>"


class OptimizationLog(Base):
    """Audit log for optimization runs."""
    
    __tablename__ = "optimization_logs"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    # Logical run identifier used to group routes for a single optimization execution
    optimization_run_id = Column(String(36), nullable=False, unique=True)
    # Tehran-local business date this run targets
    delivery_date = Column(Date, nullable=False)
    # Run activity flag: only one active run per delivery_date
    is_active = Column(Boolean, default=True)
    total_orders_count = Column(Integer)
    total_vehicles_count = Column(Integer)
    routes_created_count = Column(Integer)
    total_distance_km = Column(Numeric(12, 2))
    total_estimated_cost = Column(Numeric(12, 4))
    execution_time_ms = Column(Integer)
    # 'success', 'partial_success', 'failed'
    status = Column(String(50))
    error_message = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    __table_args__ = (
        Index("idx_optimization_logs_run_id", "optimization_run_id"),
        Index("idx_optimization_logs_delivery_date", "delivery_date"),
        Index("idx_optimization_logs_active_date", "delivery_date", "is_active"),
    )
    
    def __repr__(self):
        return f"<OptimizationLog {self.optimization_run_id} [{self.status}]>"
