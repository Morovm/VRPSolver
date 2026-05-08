"""
Optimization API router.
Defines HTTP endpoints for route optimization.
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import date
from typing import Optional, List

from app.core.database import get_db
from app.schemas import OptimizeRequest, OptimizeResponse
from app.services.optimization_service import OptimizationService

router = APIRouter(prefix="/optimize", tags=["optimization"])


@router.post("/", response_model=OptimizeResponse)
async def optimize_routes(
    delivery_date: date = Query(..., description="Delivery date for optimization"),
    order_ids: Optional[List[str]] = Query(None, description="Specific order IDs (if None, all pending)"),
    vehicle_ids: Optional[List[str]] = Query(None, description="Specific vehicle IDs (if None, all active)"),
    db: AsyncSession = Depends(get_db),
):
    """
    Run route optimization using CVRPTW/TSP algorithm.
    
    Query parameters:
    - delivery_date: Required. The date for which to optimize (ISO format: YYYY-MM-DD)
    - order_ids: Optional. List of specific order IDs to optimize
    - vehicle_ids: Optional. List of specific vehicle IDs to use
    
    Behavior:
    - Only optimizes pending orders for the specified delivery_date
    - Only uses active vehicles
    - If single vehicle: solves as TSP with Time Windows
    - If multiple vehicles: solves as CVRPTW
    - Returns vehicle-to-orders mapping with sequence
    - Updates order statuses to 'assigned'
    """
    service = OptimizationService(db)
    
    try:
        # Convert string IDs to proper format if provided
        order_ids_list = [oid for oid in (order_ids or [])]
        vehicle_ids_list = [vid for vid in (vehicle_ids or [])]
        
        result = await service.optimize_for_date(
            delivery_date=delivery_date,
            order_ids=order_ids_list if order_ids_list else None,
            vehicle_ids=vehicle_ids_list if vehicle_ids_list else None,
        )
        
        if not result.success:
            raise HTTPException(
                status_code=400,
                detail=f"Optimization failed: {result.error_message}"
            )
        
        # Convert to response format
        routes_response = [
            {
                "vehicle_id": route.vehicle_id,
                "orders": route.orders,
                "total_distance_km": route.total_distance_km,
                "total_weight_kg": route.total_weight_kg,
                "total_volume_m3": route.total_volume_m3,
                "estimated_cost": route.estimated_cost,
            }
            for route in result.routes
        ]
        
        return OptimizeResponse(
            optimization_run_id=result.optimization_run_id if hasattr(result, 'optimization_run_id') else "",
            success=result.success,
            routes=routes_response,
            total_distance_km=result.total_distance_km,
            total_estimated_cost=result.total_cost,
            execution_time_ms=result.execution_time_ms,
            message="Optimization completed successfully" if result.success else result.error_message,
        )
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Internal optimization error: {str(e)}"
        )
