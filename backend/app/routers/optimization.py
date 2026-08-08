"""
Optimization API router.
Defines HTTP endpoints for route optimization.
"""

from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas import OptimizeResponse
from app.services.neshan_client import NeshanAPIError
from app.services.optimization_service import (
    OptimizationConflictError,
    OptimizationInputError,
    OptimizationService,
    SolverUnavailableError,
)

router = APIRouter(prefix="/optimize", tags=["optimization"])


@router.post("/", response_model=OptimizeResponse)
async def optimize_routes(
    delivery_date: date = Query(..., description="Delivery date for optimization"),
    order_ids: Optional[List[str]] = Query(None, description="Specific order IDs (if None, all pending)"),
    vehicle_ids: Optional[List[str]] = Query(None, description="Specific vehicle IDs (if None, all active)"),
    db: AsyncSession = Depends(get_db),
):
    """
    Run route optimization (OR-Tools CVRPTW + Neshan distance matrix/TSP).

    - Only one optimization per delivery date is allowed (409 on repeat).
    - Only pending orders for the date and active vehicles are used.
    - Vehicles without a traffic permit are never assigned orders inside
      Tehran's traffic-restricted zone.
    """
    service = OptimizationService(db)

    try:
        result = await service.optimize_for_date(
            delivery_date=delivery_date,
            order_ids=order_ids or None,
            vehicle_ids=vehicle_ids or None,
        )
    except OptimizationConflictError as e:
        raise HTTPException(status_code=409, detail=str(e))
    except OptimizationInputError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except NeshanAPIError as e:
        raise HTTPException(status_code=502, detail=f"Neshan API error: {e}")
    except SolverUnavailableError as e:
        raise HTTPException(status_code=500, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=422, detail=f"Optimization infeasible: {e}")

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
        optimization_run_id=result.optimization_run_id,
        success=result.success,
        routes=routes_response,
        unassigned_order_ids=result.unassigned_order_ids,
        total_distance_km=result.total_distance_km,
        total_estimated_cost=result.total_cost,
        execution_time_ms=result.execution_time_ms,
        message=result.message,
        warnings=result.warnings,
    )
