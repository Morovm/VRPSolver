"""
Vehicle service - Business logic for vehicles.
Handles CRUD operations and business rules.
"""

from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models import Vehicle, Route
from app.schemas import VehicleCreate, VehicleUpdate


class VehicleInUseError(Exception):
    """Raised when deleting a vehicle that has routes referencing it."""


class VehicleService:
    """Vehicle service for business logic."""
    
    def __init__(self, db: AsyncSession):
        self.db = db
    
    async def create_vehicle(self, vehicle_data: VehicleCreate) -> Vehicle:
        """Create a new vehicle."""
        db_vehicle = Vehicle(
            name=vehicle_data.name,
            max_weight_kg=vehicle_data.max_weight_kg,
            max_volume_m3=vehicle_data.max_volume_m3,
            cost_per_km=vehicle_data.cost_per_km,
            has_traffic_permit=vehicle_data.has_traffic_permit,
            is_active=vehicle_data.is_active,
        )
        self.db.add(db_vehicle)
        await self.db.commit()
        await self.db.refresh(db_vehicle)
        return db_vehicle
    
    async def get_vehicle(self, vehicle_id: UUID) -> Vehicle | None:
        """Get vehicle by ID."""
        query = select(Vehicle).where(Vehicle.id == vehicle_id)
        result = await self.db.execute(query)
        return result.scalar_one_or_none()
    
    async def get_vehicle_by_name(self, name: str) -> Vehicle | None:
        """Get vehicle by name."""
        query = select(Vehicle).where(Vehicle.name == name)
        result = await self.db.execute(query)
        return result.scalar_one_or_none()
    
    async def list_vehicles(
        self,
        is_active: bool | None = None,
        skip: int = 0,
        limit: int = 100,
    ) -> tuple[list[Vehicle], int]:
        """List vehicles with optional filtering by status."""
        query = select(Vehicle)
        
        if is_active is not None:
            query = query.where(Vehicle.is_active == is_active)
        
        # Get all matching vehicles first to count total
        result = await self.db.execute(query)
        all_vehicles = result.scalars().all()
        total = len(all_vehicles)
        
        # Apply pagination
        query = select(Vehicle)
        if is_active is not None:
            query = query.where(Vehicle.is_active == is_active)
        
        query = query.offset(skip).limit(limit)
        result = await self.db.execute(query)
        vehicles = result.scalars().all()
        
        return vehicles, total
    
    async def get_active_vehicles(self, skip: int = 0, limit: int = 100) -> tuple[list[Vehicle], int]:
        """Get active vehicles only."""
        return await self.list_vehicles(is_active=True, skip=skip, limit=limit)
    
    async def update_vehicle(self, vehicle_id: UUID, vehicle_data: VehicleUpdate) -> Vehicle | None:
        """Update vehicle."""
        vehicle = await self.get_vehicle(vehicle_id)
        if not vehicle:
            return None
        
        update_data = vehicle_data.model_dump(exclude_unset=True)
        for key, value in update_data.items():
            setattr(vehicle, key, value)
        
        self.db.add(vehicle)
        await self.db.commit()
        await self.db.refresh(vehicle)
        return vehicle
    
    async def toggle_vehicle_status(self, vehicle_id: UUID) -> Vehicle | None:
        """Toggle vehicle active/inactive status."""
        vehicle = await self.get_vehicle(vehicle_id)
        if not vehicle:
            return None
        
        vehicle.is_active = not vehicle.is_active
        self.db.add(vehicle)
        await self.db.commit()
        await self.db.refresh(vehicle)
        return vehicle
    
    async def set_vehicle_status(self, vehicle_id: UUID, is_active: bool) -> Vehicle | None:
        """Set vehicle active/inactive status."""
        vehicle = await self.get_vehicle(vehicle_id)
        if not vehicle:
            return None
        
        vehicle.is_active = is_active
        self.db.add(vehicle)
        await self.db.commit()
        await self.db.refresh(vehicle)
        return vehicle
    
    async def delete_vehicle(self, vehicle_id: UUID) -> bool:
        """Delete vehicle.

        Raises VehicleInUseError if any route references the vehicle
        (routes.vehicle_id FK is RESTRICT — route history is never deleted
        implicitly; deactivate the vehicle instead).
        """
        vehicle = await self.get_vehicle(vehicle_id)
        if not vehicle:
            return False

        route_query = select(Route.id).where(Route.vehicle_id == vehicle_id).limit(1)
        result = await self.db.execute(route_query)
        if result.scalar_one_or_none() is not None:
            raise VehicleInUseError(
                "Vehicle has existing routes; deactivate it instead of deleting."
            )

        await self.db.delete(vehicle)
        await self.db.commit()
        return True
