"""
Standalone Neshan API probe. NOT part of the application.

Makes one raw call to each of the two endpoints the optimizer depends on and
dumps everything: the exact URL, params, headers (key redacted), response
status, every response header, and the full body.

Run inside the backend container so it uses the same network path as the app:

    docker compose exec -T backend python scripts/debug_neshan.py
"""

import json
import os
import sys
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.core.config import settings  # noqa: E402

BASE_URL = "https://api.neshan.org"
TIMEOUT = 30.0

# Two real Tehran points: depot area -> Enghelab Square. One matrix cell.
ORIGIN = "35.6892,51.3890"
DESTINATION = "35.7009,51.3910"

# Three waypoints for the trip/TSP endpoint.
WAYPOINTS = "35.6892,51.3890|35.7009,51.3910|35.7180,51.4200"


def redact(key: str) -> str:
    if not key:
        return "<EMPTY — NOT CONFIGURED>"
    if len(key) <= 14:
        return key[:4] + "…"
    return f"{key[:12]}…{key[-4:]}  (len={len(key)})"


def probe(title: str, url: str, params: dict, key: str) -> None:
    print("=" * 78)
    print(title)
    print("=" * 78)

    print("\n--- REQUEST ---")
    print(f"GET {url}")
    print("params:")
    for k, v in params.items():
        print(f"  {k} = {v}")
    print("headers:")
    print(f"  Api-Key = {redact(key)}")

    if not key:
        print("\n!! key is empty; skipping the call.\n")
        return

    try:
        with httpx.Client(timeout=TIMEOUT) as client:
            resp = client.get(url, params=params, headers={"Api-Key": key})
    except httpx.HTTPError as e:
        print("\n--- TRANSPORT FAILURE ---")
        print(f"{type(e).__name__}: {e}")
        print()
        return

    print("\n--- RESPONSE ---")
    print(f"status_code : {resp.status_code}")
    print(f"reason      : {resp.reason_phrase!r}")
    print(f"http_version: {resp.http_version}")
    print(f"final_url   : {resp.url}")

    print("\nheaders:")
    for k, v in resp.headers.items():
        print(f"  {k}: {v}")

    print("\nbody (raw):")
    text = resp.text
    print(text if text else "  <empty body>")

    print("\nbody (parsed json):")
    try:
        print(json.dumps(resp.json(), ensure_ascii=False, indent=2))
    except Exception as e:
        print(f"  not valid json ({e})")

    print()


def main() -> None:
    dm_key = settings.NESHAN_DISTANCE_MATRIX_KEY
    tsp_key = settings.NESHAN_TSP_KEY

    print(f"\nkeys are identical: {dm_key == tsp_key}")
    print(f"distance-matrix key: {redact(dm_key)}")
    print(f"tsp key           : {redact(tsp_key)}\n")

    probe(
        "1) DISTANCE MATRIX  /v1/distance-matrix  (1 origin x 1 destination)",
        f"{BASE_URL}/v1/distance-matrix",
        {"type": "car", "origins": ORIGIN, "destinations": DESTINATION},
        dm_key,
    )

    probe(
        "2) TRIP / TSP  /v3/trip  (3 waypoints)",
        f"{BASE_URL}/v3/trip",
        {
            "waypoints": WAYPOINTS,
            "roundTrip": "true",
            "sourceIsAnyPoint": "false",
            "lastIsAnyPoint": "true",
        },
        tsp_key,
    )

    # Control: a syntactically valid but fake key, to see what an outright
    # rejection looks like on this account. Distinguishes "bad key" from
    # whatever the real key is hitting.
    probe(
        "3) CONTROL — distance matrix with a deliberately invalid key",
        f"{BASE_URL}/v1/distance-matrix",
        {"type": "car", "origins": ORIGIN, "destinations": DESTINATION},
        "service.0000000000000000000000000000000f",
    )


if __name__ == "__main__":
    main()
