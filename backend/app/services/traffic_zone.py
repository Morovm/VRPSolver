"""
Tehran traffic-restricted zone (طرح ترافیک) support.

Vehicles without `has_traffic_permit` must never be assigned orders located
inside the restricted zone. The zone is a configurable polygon
(TRAFFIC_ZONE_POLYGON env var, JSON array of [lat, lon] pairs); the built-in
default approximates the central Tehran zone boundary:
roughly Motahari St (north), 17 Shahrivar St (east), Shoosh St (south),
Kargar St (west). Exact odd/even-plate rules are out of scope.
"""

import json
import logging
from typing import List, Tuple

from app.core.config import settings

logger = logging.getLogger(__name__)

# Approximate boundary of Tehran's central traffic-restricted zone,
# as (lat, lon) vertices in order.
DEFAULT_TRAFFIC_ZONE: List[Tuple[float, float]] = [
    (35.7311, 51.3660),  # NW — Motahari x Kargar
    (35.7311, 51.4501),  # NE — Motahari x 17 Shahrivar
    (35.6742, 51.4501),  # SE — Shoosh x 17 Shahrivar
    (35.6742, 51.3660),  # SW — Shoosh x Kargar
]


def get_traffic_zone_polygon() -> List[Tuple[float, float]]:
    """Zone polygon from settings, or the built-in default."""
    raw = settings.TRAFFIC_ZONE_POLYGON.strip()
    if not raw:
        return DEFAULT_TRAFFIC_ZONE
    try:
        parsed = json.loads(raw)
        polygon = [(float(lat), float(lon)) for lat, lon in parsed]
        if len(polygon) < 3:
            raise ValueError("polygon needs at least 3 vertices")
        return polygon
    except (ValueError, TypeError) as e:
        logger.warning(
            "Invalid TRAFFIC_ZONE_POLYGON (%s); using default zone.", e
        )
        return DEFAULT_TRAFFIC_ZONE


def is_in_traffic_zone(lat: float, lon: float, polygon: List[Tuple[float, float]] | None = None) -> bool:
    """Ray-casting point-in-polygon test."""
    poly = polygon if polygon is not None else get_traffic_zone_polygon()
    inside = False
    j = len(poly) - 1
    for i in range(len(poly)):
        lat_i, lon_i = poly[i]
        lat_j, lon_j = poly[j]
        if (lon_i > lon) != (lon_j > lon):
            intersect_lat = (lat_j - lat_i) * (lon - lon_i) / (lon_j - lon_i) + lat_i
            if lat < intersect_lat:
                inside = not inside
        j = i
    return inside
