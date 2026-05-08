"""
Pydantic schemas for request/response validation.
Separates API contracts from database models.
"""

from pydantic import BaseModel, Field, validator
from datetime import datetime, time, date
from typing import Optional, List
from uuid import UUID
from enum import Enum


class OrderStatusEnum(str, Enum):
    """Order status options."""
    PENDING = "pending"
    ASSIGNED = "assigned"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"


class RouteStatusEnum(str, Enum):
    """Route status options."""
    PLANNED = "planned"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


# ========================================
# DEPOT SCHEMAS
# ========================================

class DepotBase(BaseModel):
    """Base depot fields."""
    name: str
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    is_active: bool = True


class DepotCreate(DepotBase):
    """Create depot."""
    pass


class DepotUpdate(BaseModel):
    """Update depot."""
    name: Optional[str] = None
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    is_active: Optional[bool] = None


class DepotResponse(DepotBase):
    """Depot response."""
    id: UUID
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


# ========================================
# VEHICLE SCHEMAS
# ========================================

class VehicleBase(BaseModel):
    """Base vehicle fields."""
    name: str
    max_weight_kg: float = Field(..., gt=0)
    max_volume_m3: float = Field(..., gt=0)
    cost_per_km: float = Field(..., ge=0)
    is_active: bool = True
    depot_id: UUID


class VehicleCreate(VehicleBase):
    """Create vehicle."""
    pass


class VehicleUpdate(BaseModel):
    """Update vehicle."""
    name: Optional[str] = None
    max_weight_kg: Optional[float] = Field(None, gt=0)
    max_volume_m3: Optional[float] = Field(None, gt=0)
    cost_per_km: Optional[float] = Field(None, ge=0)
    is_active: Optional[bool] = None


class VehicleResponse(VehicleBase):
    """Vehicle response."""
    id: UUID
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


# ========================================
# ORDER SCHEMAS
# ========================================

class OrderBase(BaseModel):
    """Base order fields."""
    customer_name: str
    customer_phone: Optional[str] = None
    delivery_address: str
    delivery_latitude: float = Field(..., ge=-90, le=90)
    delivery_longitude: float = Field(..., ge=-180, le=180)
    delivery_date: date  # NEW: Date of delivery
    weight_kg: float = Field(..., gt=0)
    volume_m3: float = Field(..., gt=0)
    delivery_time_window_start: time
    delivery_time_window_end: time
    
    @validator('delivery_time_window_end')
    def validate_time_window(cls, v, values):
        if 'delivery_time_window_start' in values:
            if v < values['delivery_time_window_start']:
                raise ValueError('End time must be after start time')
        return v


class OrderCreate(OrderBase):
    """Create order."""
    pass


class OrderUpdate(BaseModel):
    """Update order."""
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    delivery_address: Optional[str] = None
    delivery_latitude: Optional[float] = Field(None, ge=-90, le=90)
    delivery_longitude: Optional[float] = Field(None, ge=-180, le=180)
    weight_kg: Optional[float] = Field(None, gt=0)
    volume_m3: Optional[float] = Field(None, gt=0)
    delivery_time_window_start: Optional[time] = None
    delivery_time_window_end: Optional[time] = None
    status: Optional[OrderStatusEnum] = None


class OrderStatusUpdate(BaseModel):
    """Update order status."""
    status: OrderStatusEnum


class OrderResponse(OrderBase):
    """Order response."""
    id: UUID
    status: OrderStatusEnum
    created_at: datetime
    updated_at: datetime
    delivered_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True


class OrderListResponse(BaseModel):
    """Order list response with pagination."""
    items: List[OrderResponse]
    total: int
    skip: int
    limit: int


# ========================================
# ROUTE SCHEMAS
# ========================================

class RouteAssignmentResponse(BaseModel):
    """Route assignment (order in route)."""
    id: UUID
    route_id: UUID
    order_id: UUID
    sequence_number: int
    distance_to_next_km: Optional[float] = None
    
    class Config:
        from_attributes = True


class RouteBase(BaseModel):
    """Base route fields."""
    vehicle_id: UUID
    depot_id: UUID


class RouteCreate(RouteBase):
    """Create route."""
    pass


class RouteUpdate(BaseModel):
    """Update route."""
    status: Optional[RouteStatusEnum] = None
    total_distance_km: Optional[float] = None
    total_weight_kg: Optional[float] = None
    total_volume_m3: Optional[float] = None
    estimated_cost: Optional[float] = None


class RouteResponse(RouteBase):
    """Route response."""
    id: UUID
    total_distance_km: Optional[float] = None
    total_weight_kg: float
    total_volume_m3: float
    estimated_cost: Optional[float] = None
    status: RouteStatusEnum
    optimization_run_id: Optional[str] = None
    assignments: List[RouteAssignmentResponse] = []
    created_at: datetime
    updated_at: datetime
    completed_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True


class RouteListResponse(BaseModel):
    """Route list response."""
    items: List[RouteResponse]
    total: int
    skip: int
    limit: int


# ========================================
# OPTIMIZATION SCHEMAS
# ========================================

class OptimizeRequest(BaseModel):
    """Optimize route request."""
    order_ids: Optional[List[UUID]] = None  # If None, use all pending orders
    vehicle_ids: Optional[List[UUID]] = None  # If None, use all active vehicles


class RouteOptimizationResult(BaseModel):
    """Single route optimization result."""
    vehicle_id: UUID
    orders: List[OrderResponse]
    total_distance_km: float
    total_weight_kg: float
    total_volume_m3: float
    estimated_cost: float


class OptimizeResponse(BaseModel):
    """Optimization result."""
    optimization_run_id: str
    success: bool
    routes: List[RouteOptimizationResult]
    total_distance_km: float
    total_estimated_cost: float
    execution_time_ms: int
    message: Optional[str] = None


# ========================================
# DASHBOARD SCHEMAS
# ========================================

class DashboardOrderStats(BaseModel):
    """Order statistics."""
    pending: int
    assigned: int
    delivered: int
    cancelled: int
    total: int


class DashboardVehicleStats(BaseModel):
    """Vehicle statistics."""
    active: int
    inactive: int
    total: int


class DashboardActivity(BaseModel):
    """Activity item."""
    id: UUID
    type: str  # 'order' or 'vehicle'
    message: str
    timestamp: datetime
    icon_type: str  # 'primary', 'success', 'warning'


class DashboardSummary(BaseModel):
    """Dashboard summary."""
    order_stats: DashboardOrderStats
    vehicle_stats: DashboardVehicleStats
    recent_activities: List[DashboardActivity]
    total_routes_today: int
    total_distance_today: float
