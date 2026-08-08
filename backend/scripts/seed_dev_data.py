"""
Seed realistic Tehran development data.

Idempotent: every row gets a deterministic UUIDv5 derived from a fixed
namespace, so re-running updates the existing rows instead of duplicating
them. Safe to run as often as you like.

Usage (from the backend/ directory, with the venv active):

    python -m scripts.seed_dev_data

or inside the compose stack:

    docker compose exec backend python -m scripts.seed_dev_data

Orders are created for TOMORROW in Asia/Tehran. Note that the backend has no
Tehran-aware date helper of its own — lib/date-utils.ts on the frontend is the
only place that logic exists — so this script derives the date from zoneinfo
directly. If the backend ever grows an equivalent helper, this should use it.
"""

import asyncio
import sys
import uuid
from datetime import date, datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

# Allow `python scripts/seed_dev_data.py` as well as `python -m scripts...`
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select  # noqa: E402

from app.core.database import async_session  # noqa: E402
from app.models import Order, OrderStatus, Vehicle  # noqa: E402
from app.services.traffic_zone import (  # noqa: E402
    get_traffic_zone_polygon,
    is_in_traffic_zone,
)

TEHRAN = ZoneInfo("Asia/Tehran")

# Fixed namespace so generated IDs are stable across runs.
SEED_NS = uuid.UUID("6f1e7c62-1f3a-5c9d-9b1e-000000000001")


def tehran_tomorrow() -> date:
    """Tomorrow's civil date in Tehran (orders default to tomorrow)."""
    return datetime.now(TEHRAN).date() + timedelta(days=1)


def seed_id(kind: str, name: str) -> uuid.UUID:
    return uuid.uuid5(SEED_NS, f"{kind}:{name}")


# --------------------------------------------------------------------------
# Fleet — mixed capacity and cost, two with a traffic-zone permit.
# --------------------------------------------------------------------------

VEHICLES = [
    # name,                 max_kg,  max_m3, cost/km, permit
    ("وانت نیسان ۱ (طرح)",  1500.0,  6.0,    18000.0, True),
    ("وانت نیسان ۲",        1500.0,  6.0,    17500.0, False),
    ("کامیونت ایسوزو",      5000.0, 20.0,    32000.0, False),
    ("موتور پیک (طرح)",       80.0,  0.4,     6000.0, True),
    ("پراید بار",            400.0,  1.8,    11000.0, False),
]


# --------------------------------------------------------------------------
# Orders — real Tehran locations. `expect_zone` records what we believe about
# each point so the script can verify itself against traffic_zone.py.
#
# Default zone polygon is lat 35.6742–35.7311, lon 51.3660–51.4501.
# --------------------------------------------------------------------------

ORDERS = [
    # customer,               address,                         lat,      lon,      kg,    m3,   win_start, win_end, expect_zone
    ("علی محمدی",        "میدان انقلاب، خیابان کارگر جنوبی",  35.7009, 51.3910,  45.0, 0.30, 8,  12, True),
    ("زهرا حسینی",       "میدان فردوسی، خیابان سپهبد قرنی",   35.7008, 51.4200,  12.5, 0.08, 9,  13, True),
    ("محمد رضایی",       "حسن‌آباد، خیابان امام خمینی",        35.6870, 51.4090,  80.0, 0.55, 8,  16, True),
    ("فاطمه کریمی",      "میدان بهارستان، خیابان دانشسرا",     35.6903, 51.4280,   6.0, 0.04, 10, 14, True),
    ("حسین احمدی",       "میدان امام خمینی، توپخانه",          35.6836, 51.4188, 120.0, 0.90, 8,  12, True),
    ("مریم صادقی",       "پارک لاله، خیابان کارگر شمالی",      35.7100, 51.3900,  25.0, 0.18, 11, 15, True),
    ("رضا موسوی",        "میدان هفت تیر، خیابان مفتح",         35.7180, 51.4200,  33.0, 0.25, 9,  14, True),
    ("سارا نوری",        "خیابان مطهری، تقاطع ولیعصر",         35.7280, 51.4130,  15.0, 0.10, 8,  11, True),
    ("امیر جعفری",       "تئاتر شهر، خیابان انقلاب",           35.7005, 51.3950,   9.5, 0.06, 13, 16, True),
    ("نگین شریفی",       "بازار بزرگ تهران، خیابان پانزده خرداد", 35.6800, 51.4200, 200.0, 1.40, 8, 13, True),

    ("بهرام قاسمی",      "میدان تجریش، خیابان شریعتی",         35.8050, 51.4340,  55.0, 0.40, 9,  15, False),
    ("لیلا اکبری",       "میدان ونک، خیابان ولیعصر",           35.7570, 51.4100,  18.0, 0.12, 8,  12, False),
    ("سعید رحیمی",       "فلکه دوم صادقیه، بلوار فردوس",       35.7160, 51.3400,  95.0, 0.70, 10, 16, False),
    ("مینا طاهری",       "شهرک اکباتان، فاز ۲",                 35.7050, 51.3080,   7.5, 0.05, 8,  11, False),
    ("کاوه یزدانی",      "تهرانپارس، فلکه سوم",                35.7350, 51.5200, 140.0, 1.05, 9,  14, False),
    ("شیما بابایی",      "نازی‌آباد، خیابان شهید رجایی",        35.6450, 51.4000,  60.0, 0.45, 11, 16, False),
    ("داوود عباسی",      "شهر ری، حرم عبدالعظیم",              35.5950, 51.4340, 310.0, 2.20, 8,  14, False),
    ("پریسا مرادی",      "پونک، بلوار میرزابابایی",            35.7590, 51.3350,  22.0, 0.15, 12, 16, False),
    ("یاسر خانی",        "سعادت‌آباد، میدان کاج",               35.7830, 51.3730,  11.0, 0.07, 8,  12, False),
    ("الهام سلطانی",     "میرداماد، خیابان نفت شمالی",         35.7600, 51.4200,  38.0, 0.28, 9,  13, False),
    ("نوید فتحی",        "نارمک، میدان ۶۵",                     35.7420, 51.5060,  75.0, 0.58, 10, 15, False),
    ("رها امینی",        "میدان آزادی، بزرگراه لشکری",         35.6997, 51.3380,  16.5, 0.11, 8,  16, False),
    ("بابک زارعی",       "شهرک غرب، فاز ۱",                     35.7620, 51.3670,  29.0, 0.21, 13, 16, False),
    ("سمیرا قنبری",      "پیروزی، خیابان نبرد",                35.6700, 51.4700,  48.0, 0.36, 8,  12, False),
    ("آرش لطفی",         "یافت‌آباد، بلوار معلم",               35.6520, 51.3300, 105.0, 0.80, 9,  15, False),
]


async def seed() -> None:
    delivery_date = tehran_tomorrow()
    zone = get_traffic_zone_polygon()

    print(f"Seeding for delivery_date = {delivery_date} (tomorrow in Asia/Tehran)")
    print(f"Traffic zone polygon has {len(zone)} vertices\n")

    async with async_session() as db:
        # ---- Vehicles -----------------------------------------------------
        created_v = updated_v = 0
        for name, max_kg, max_m3, cost, permit in VEHICLES:
            vid = seed_id("vehicle", name)
            existing = (
                await db.execute(select(Vehicle).where(Vehicle.id == vid))
            ).scalar_one_or_none()
            if existing is None:
                db.add(Vehicle(
                    id=vid,
                    name=name,
                    max_weight_kg=max_kg,
                    max_volume_m3=max_m3,
                    cost_per_km=cost,
                    has_traffic_permit=permit,
                    is_active=True,
                    is_deleted=False,
                ))
                created_v += 1
            else:
                existing.max_weight_kg = max_kg
                existing.max_volume_m3 = max_m3
                existing.cost_per_km = cost
                existing.has_traffic_permit = permit
                existing.is_active = True
                existing.is_deleted = False
                updated_v += 1

        # ---- Orders -------------------------------------------------------
        created_o = updated_o = 0
        in_zone_actual = 0
        mismatches = []

        for (customer, address, lat, lon, kg, m3,
             win_start, win_end, expect_zone) in ORDERS:
            actual_zone = is_in_traffic_zone(lat, lon, zone)
            if actual_zone:
                in_zone_actual += 1
            if actual_zone != expect_zone:
                mismatches.append((customer, lat, lon, expect_zone, actual_zone))

            oid = seed_id("order", customer)
            existing = (
                await db.execute(select(Order).where(Order.id == oid))
            ).scalar_one_or_none()

            if existing is None:
                db.add(Order(
                    id=oid,
                    customer_name=customer,
                    customer_phone=f"0912{abs(hash(customer)) % 10_000_000:07d}",
                    delivery_address=address,
                    delivery_latitude=lat,
                    delivery_longitude=lon,
                    delivery_date=delivery_date,
                    weight_kg=kg,
                    volume_m3=m3,
                    delivery_time_window_start=time(win_start, 0),
                    delivery_time_window_end=time(win_end, 0),
                    status=OrderStatus.PENDING,
                    is_deleted=False,
                ))
                created_o += 1
            else:
                # Re-running resets the order back to a plannable state so the
                # optimizer can be exercised repeatedly.
                existing.delivery_date = delivery_date
                existing.delivery_latitude = lat
                existing.delivery_longitude = lon
                existing.weight_kg = kg
                existing.volume_m3 = m3
                existing.delivery_time_window_start = time(win_start, 0)
                existing.delivery_time_window_end = time(win_end, 0)
                existing.status = OrderStatus.PENDING
                existing.optimization_run_id = None
                existing.delivered_at = None
                existing.is_deleted = False
                updated_o += 1

        await db.commit()

    print(f"Vehicles: {created_v} created, {updated_v} updated "
          f"({sum(1 for v in VEHICLES if v[4])} with traffic permit)")
    print(f"Orders:   {created_o} created, {updated_o} updated")
    print(f"          {in_zone_actual} inside the traffic zone, "
          f"{len(ORDERS) - in_zone_actual} outside")

    if mismatches:
        print("\n!! Traffic-zone expectations did not match traffic_zone.py:")
        for customer, lat, lon, expected, actual in mismatches:
            print(f"   {customer}: ({lat}, {lon}) expected in_zone={expected}, "
                  f"got {actual}")
    else:
        print("\nAll traffic-zone expectations match traffic_zone.py.")


if __name__ == "__main__":
    asyncio.run(seed())
