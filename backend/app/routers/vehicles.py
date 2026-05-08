"""
Vehicles API router.
Defines HTTP endpoints for vehicle operations.
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from uuid import UUID

from app.core.database import get_db
from app.schemas import VehicleCreate, VehicleUpdate, VehicleResponse, VehicleResponse as ListVehicleResponse
from app.services.vehicle_service import VehicleService

router = APIRouter(prefix="/vehicles", tags=["vehicles"])


class VehicleListResponse:
    """Vehicle list response."""
    def __init__(self, items, total, skip, limit):
        self.items = items
        self.total = total
        self.skip = skip
        self.limit = limit


@router.post("/", response_model=VehicleResponse, status_code=201)
async def create_vehicle(
    vehicle_data: VehicleCreate,
    db: AsyncSession = Depends(get_db),
):
    """Create a new vehicle."""
    service = VehicleService(db)
    
    # Check if name already exists
    existing = await service.get_vehicle_by_name(vehicle_data.name)
    if existing:
        raise HTTPException(status_code=400, detail="Vehicle with this name already exists")
    
    db_vehicle = await service.create_vehicle(vehicle_data)
    return db_vehicle


@router.get("/", response_model=dict)
async def list_vehicles(
    is_active: bool | None = Query(None, description="Filter by active status"),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: AsyncSession = Depends(get_db),
):
    """List all vehicles with optional filtering."""
    service = VehicleService(db)
    vehicles, total = await service.list_vehicles(
        is_active=is_active,
        skip=skip,
        limit=limit,
    )
    return {
        "items": vehicles,
        "total": total,
        "skip": skip,
        "limit": limit,
    }


@router.get("/{vehicle_id}", response_model=VehicleResponse)
async def get_vehicle(
    vehicle_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Get a specific vehicle by ID."""
    service = VehicleService(db)
    vehicle = await service.get_vehicle(vehicle_id)
    if not vehicle:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    return vehicle


@router.patch("/{vehicle_id}", response_model=VehicleResponse)
async def update_vehicle(
    vehicle_id: UUID,
    vehicle_data: VehicleUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update a vehicle."""
    service = VehicleService(db)
    vehicle = await service.update_vehicle(vehicle_id, vehicle_data)
    if not vehicle:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    return vehicle


@router.patch("/{vehicle_id}/status", response_model=VehicleResponse)
async def toggle_vehicle_status(
    vehicle_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Toggle vehicle active/inactive status."""
    service = VehicleService(db)
    vehicle = await service.toggle_vehicle_status(vehicle_id)
    if not vehicle:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    return vehicle


@router.delete("/{vehicle_id}", status_code=204)
async def delete_vehicle(
    vehicle_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Delete a vehicle."""
    service = VehicleService(db)
    success = await service.delete_vehicle(vehicle_id)
    if not success:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    return None
