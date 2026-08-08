"""
Neshan Maps Platform API client.

Two services are used by the optimization pipeline:
- Distance Matrix (traffic-aware): GET /v1/distance-matrix
  -> travel distance (m) and duration (s) between origin/destination pairs.
- TSP / Trip: GET /v3/trip
  -> optimal visiting order for a set of waypoints.

Both endpoints use the `Api-Key` header. Coordinates are "lat,lng" strings,
pipe-separated. Response shapes were verified against the live API.
"""

import logging
from typing import List, Tuple

import httpx

logger = logging.getLogger(__name__)

BASE_URL = "https://api.neshan.org"

# Neshan bills per element (origins x destinations); keep individual requests
# small and well under any per-request cap.
MATRIX_CHUNK = 10

REQUEST_TIMEOUT = 30.0


class NeshanAPIError(Exception):
    """Raised when a Neshan API call fails or returns unusable data."""


def _fmt_points(points: List[Tuple[float, float]]) -> str:
    return "|".join(f"{lat},{lon}" for lat, lon in points)


class NeshanClient:
    def __init__(self, distance_matrix_key: str, tsp_key: str):
        self.distance_matrix_key = distance_matrix_key
        self.tsp_key = tsp_key

    async def get_distance_duration_matrix(
        self,
        points: List[Tuple[float, float]],
        vehicle_type: str = "car",
    ) -> Tuple[List[List[float]], List[List[float]]]:
        """
        Full NxN traffic-aware matrix for `points`.

        Returns (distance_km, duration_min) matrices.
        Raises NeshanAPIError on any failed call or failed element.
        """
        if not self.distance_matrix_key:
            raise NeshanAPIError("NESHAN_DISTANCE_MATRIX_KEY is not configured")

        n = len(points)
        dist_km = [[0.0] * n for _ in range(n)]
        dur_min = [[0.0] * n for _ in range(n)]

        async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
            for oi in range(0, n, MATRIX_CHUNK):
                origins = points[oi:oi + MATRIX_CHUNK]
                for di in range(0, n, MATRIX_CHUNK):
                    destinations = points[di:di + MATRIX_CHUNK]
                    rows = await self._matrix_request(
                        client, origins, destinations, vehicle_type
                    )
                    for r, row in enumerate(rows):
                        for c, element in enumerate(row.get("elements", [])):
                            if element.get("status") != "Ok":
                                raise NeshanAPIError(
                                    f"Distance matrix element failed "
                                    f"({oi + r} -> {di + c}): {element.get('status')}"
                                )
                            dist_km[oi + r][di + c] = element["distance"]["value"] / 1000.0
                            dur_min[oi + r][di + c] = element["duration"]["value"] / 60.0

        return dist_km, dur_min

    async def _matrix_request(self, client, origins, destinations, vehicle_type):
        params = {
            "type": vehicle_type,
            "origins": _fmt_points(origins),
            "destinations": _fmt_points(destinations),
        }
        try:
            resp = await client.get(
                f"{BASE_URL}/v1/distance-matrix",
                params=params,
                headers={"Api-Key": self.distance_matrix_key},
            )
        except httpx.HTTPError as e:
            raise NeshanAPIError(f"Distance matrix request failed: {e}") from e

        if resp.status_code != 200:
            raise NeshanAPIError(
                f"Distance matrix request returned HTTP {resp.status_code}: {resp.text[:200]}"
            )
        data = resp.json()
        if data.get("status") != "Ok":
            raise NeshanAPIError(f"Distance matrix response status: {data.get('status')}")
        return data["rows"]

    async def get_tsp_sequence(
        self,
        waypoints: List[Tuple[float, float]],
        round_trip: bool = True,
    ) -> List[int]:
        """
        Optimal visiting order for `waypoints` via Neshan TSP.

        Waypoint 0 is treated as the fixed start (the depot). Returns the list
        of original waypoint indices in visiting order, starting with 0.
        Raises NeshanAPIError on failure.
        """
        if not self.tsp_key:
            raise NeshanAPIError("NESHAN_TSP_KEY is not configured")
        if len(waypoints) < 3:
            # 0-1 stops beyond depot: nothing to reorder
            return list(range(len(waypoints)))

        params = {
            "waypoints": _fmt_points(waypoints),
            "roundTrip": "true" if round_trip else "false",
            "sourceIsAnyPoint": "false",
            "lastIsAnyPoint": "true",
        }
        try:
            async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
                resp = await client.get(
                    f"{BASE_URL}/v3/trip",
                    params=params,
                    headers={"Api-Key": self.tsp_key},
                )
        except httpx.HTTPError as e:
            raise NeshanAPIError(f"TSP request failed: {e}") from e

        if resp.status_code != 200:
            raise NeshanAPIError(
                f"TSP request returned HTTP {resp.status_code}: {resp.text[:200]}"
            )
        data = resp.json()
        points = data.get("points")
        if not points:
            raise NeshanAPIError("TSP response contained no points")

        sequence = [p["index"] for p in points]
        if sorted(sequence) != list(range(len(waypoints))):
            raise NeshanAPIError(f"TSP response sequence is not a permutation: {sequence}")
        if sequence[0] != 0:
            # sourceIsAnyPoint=false should pin the depot first; be defensive.
            sequence.remove(0)
            sequence.insert(0, 0)
        return sequence
