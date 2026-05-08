"""
Depot service - Business logic for depots.
Handles CRUD operations and single depot initialization.
"""

from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models import Depot
from app.schemas import DepotCreate, DepotUpdate
from app.core.config import settings


class DepotService:
    """Depot service for business logic."""
    
    def __init__(self, db: AsyncSession):
        self.db = db
    
    async def get_or_create_default_depot(self) -> Depot:
        """Get or create the default depot from environment variables."""
        # Check if default depot exists
        query = select(Depot).where(Depot.name == "Default Depot")
        result = await self.db.execute(query)
        existing_depot = result.scalar_one_or_none()
        
        if existing_depot:
            return existing_depot
        
        # Create default depot
        depot = Depot(
            name="Default Depot",
            latitude=settings.DEPOT_LAT,
            longitude=settings.DEPOT_LON,
            is_active=True,
        )
        self.db.add(depot)
        await self.db.commit()
        await self.db.refresh(depot)
        return depot
    
    async def create_depot(self, depot_data: DepotCreate) -> Depot:
        """Create a new depot."""
        db_depot = Depot(
            name=depot_data.name,
            latitude=depot_data.latitude,
            longitude=depot_data.longitude,
            is_active=depot_data.is_active,
        )
        self.db.add(db_depot)
        await self.db.commit()
        await self.db.refresh(db_depot)
        return db_depot
    
    async def get_depot(self, depot_id: UUID) -> Depot | None:
        """Get depot by ID."""
        query = select(Depot).where(Depot.id == depot_id)
        result = await self.db.execute(query)
        return result.scalar_one_or_none()
    
    async def list_depots(self, skip: int = 0, limit: int = 100) -> tuple[list[Depot], int]:
        """List all depots."""
        query = select(Depot)
        result = await self.db.execute(query)
        all_depots = result.scalars().all()
        total = len(all_depots)
        
        query = select(Depot).offset(skip).limit(limit)
        result = await self.db.execute(query)
        depots = result.scalars().all()
        
        return depots, total
    
    async def update_depot(self, depot_id: UUID, depot_data: DepotUpdate) -> Depot | None:
        """Update depot."""
        depot = await self.get_depot(depot_id)
        if not depot:
            return None
        
        update_data = depot_data.model_dump(exclude_unset=True)
        for key, value in update_data.items():
            setattr(depot, key, value)
        
        self.db.add(depot)
        await self.db.commit()
        await self.db.refresh(depot)
        return depot
    
    async def delete_depot(self, depot_id: UUID) -> bool:
        """Delete depot."""
        depot = await self.get_depot(depot_id)
        if not depot:
            return False
        
        await self.db.delete(depot)
        await self.db.commit()
        return True
