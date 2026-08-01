# VRPSolver

A delivery route optimization system for Tehran. Dispatchers enter customer
orders with a map-picked delivery location, and the system plans cost-optimal
multi-vehicle routes for a given delivery date — respecting vehicle capacity,
customer time windows, fleet working hours, and Tehran's traffic-restricted
zone (طرح ترافیک).

The entire user interface is Persian and right-to-left.

---

## ⚠️ Security notice — revoke the old Neshan key

A Neshan **`service.`** key was previously present in the working-copy
`.env.local` under the `NEXT_PUBLIC_NESHAN_MAPS_API_KEY` variable. It is the
key beginning `service.5194…` (32 hex characters, ending `…b5cae`) — the full
value is deliberately not reproduced here, since this file is tracked in git.

**Revoke that key in the Neshan panel at https://platform.neshan.org before
doing anything else.** Two separate problems made it unusable anyway:

1. `service.` keys are server-side keys. The `NEXT_PUBLIC_` prefix causes
   Next.js to inline the value into the browser bundle, making it public to
   every visitor.
2. The Neshan mapbox-gl web SDK only accepts **`web.`** type keys, so this key
   could never have rendered the map in the order form.

The key does **not** appear anywhere in this repository's git history — it only
ever existed in the untracked local `.env.local` file. No history rewrite is
required; revocation is still necessary because the value has been shared
outside the machine.

Replace it with **three distinct keys** created in the Neshan panel:

| Key | Type | Where it goes | Used by |
|---|---|---|---|
| Web map key | `web.` | `.env.local` → `NEXT_PUBLIC_NESHAN_MAPS_API_KEY` | Map picker in the order form |
| Distance matrix key | `service.` | `backend/.env` → `NESHAN_DISTANCE_MATRIX_KEY` | Traffic-aware travel matrix |
| TSP / trip key | `service.` | `backend/.env` → `NESHAN_TSP_KEY` | Per-route stop sequencing |

The two backend keys **should be two separate `service.` keys**, not the same
key reused. Neshan bills and rate-limits per key per service; sharing one key
across both endpoints means a distance-matrix burst during optimization can
exhaust the quota that route sequencing needs in the same run, and it makes
per-service usage impossible to attribute in the Neshan panel.

Never place a real key in a tracked file. `.env.local` and `backend/.env` are
gitignored; only the `.env.example` files are tracked.

---

## Architecture

```
┌─────────────────────────────────────────┐
│  Next.js 16 App Router · React 19 · RTL │
│  Tailwind + shadcn/ui + SWR             │
│  @neshan-maps-platform/mapbox-gl        │
└──────────────────┬──────────────────────┘
                   │ REST (lib/api-client.ts)
┌──────────────────▼──────────────────────┐
│  FastAPI · SQLAlchemy 2 async · asyncpg │
│  ┌───────────────────────────────────┐  │
│  │ OptimizationService               │  │
│  │  1. one-active-run-per-date guard │  │
│  │  2. pending orders + active fleet │  │
│  │  3. Neshan distance matrix (N×N)  │  │
│  │  4. OR-Tools CVRPTW               │  │
│  │  5. Neshan TSP stop sequencing    │  │
│  │  6. persist in one transaction    │  │
│  └───────────────────────────────────┘  │
└──────────────────┬──────────────────────┘
                   │
      ┌────────────▼────────────┐   ┌──────────────────┐
      │ PostgreSQL (Alembic)    │   │ Neshan Maps APIs │
      └─────────────────────────┘   └──────────────────┘
```

### Data model

Five tables, all defined in [`backend/app/models/__init__.py`](backend/app/models/__init__.py):

- **`vehicles`** — capacity (`max_weight_kg`, `max_volume_m3`), `cost_per_km`,
  and `has_traffic_permit`.
- **`orders`** — customer, delivery coordinates, `delivery_date`, weight/volume,
  and a `[delivery_time_window_start, delivery_time_window_end]` window.
- **`routes`** — one per vehicle per optimization run, with totals and a
  lifecycle `status`.
- **`route_assignments`** — junction table giving each order its
  `sequence_number` within a route.
- **`optimization_logs`** — audit trail; `is_active=True` marks the run that
  owns its `delivery_date`.

Status columns are stored as `VARCHAR` + `CHECK` (`native_enum=False`), not
PostgreSQL enum types — the ORM and the Alembic migration must stay consistent
on this.

### Domain rules

These are hard constraints, not configuration:

- **Single depot.** Its position comes from the `DEPOT_LAT` / `DEPOT_LON`
  environment variables. There is deliberately **no depots table**.
- **Working hours are 08:00–16:00**, from `WORK_START_HOUR` / `WORK_END_HOUR`.
  Every route starts and ends at the depot inside this window.
- **Orders default to tomorrow**, not today.
- **Traffic zone.** A vehicle without `has_traffic_permit` is never assigned an
  order inside Tehran's restricted zone. The zone is a polygon from
  `TRAFFIC_ZONE_POLYGON`, tested by ray-casting in
  [`traffic_zone.py`](backend/app/services/traffic_zone.py); an approximate
  central-Tehran boundary is built in as the default.
- **No Euclidean fallback, anywhere.** All distances and durations come from
  the Neshan distance matrix. If Neshan fails, the optimization run fails
  loudly with a `502` and records a failed (inactive) log. The system never
  silently approximates travel distance.
- **One active optimization per delivery date.** Re-running a date returns
  `409`.

### Optimization

`_solve_cvrptw_sync` in
[`optimization_service.py`](backend/app/services/optimization_service.py) builds
an OR-Tools routing model with:

- per-vehicle arc costs (metres × `cost_per_km`), so cheaper vehicles are
  genuinely preferred;
- two capacity dimensions — weight in grams, volume in litres;
- a time dimension in minutes-of-day, carrying per-stop service time and
  clamped to working hours;
- `VehicleVar` restrictions pinning traffic-zone orders to permitted vehicles;
- a large disjunction penalty so infeasible orders are *dropped and reported*
  rather than making the whole model infeasible.

The solver runs in a worker thread (`asyncio.to_thread`) because it is
CPU-bound. There is no greedy fallback: if OR-Tools is missing or finds no
solution, the run raises.

---

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | 20+ | Next.js 16 requires ≥ 20.9 |
| pnpm | 9+ | The repo has a `pnpm-lock.yaml` and `pnpm-workspace.yaml` |
| Python | 3.11+ | Developed against 3.12/3.13 |
| PostgreSQL | 15+ | Or just use the bundled Docker Compose |
| Docker | any recent | Optional, for Postgres + Adminer |
| Neshan account | — | https://platform.neshan.org, for the three keys above |

---

## Local setup

### 1. Database

```bash
docker compose -f backend/docker-compose.yml up -d
```

This starts PostgreSQL 15 on `localhost:5432` (user `vrpadmin`, password
`vrp_password`, database `logistic_vrp`) and Adminer on
<http://localhost:8081>. If you prefer your own PostgreSQL, create a database
and point `DATABASE_URL` at it instead.

### 2. Backend

```bash
cd backend && python -m venv venv
```

Activate it — `venv\Scripts\Activate.ps1` on Windows PowerShell,
`source venv/bin/activate` on macOS/Linux — then install dependencies:

```bash
pip install -r backend/requirements.txt
```

Copy the environment template and fill it in:

```bash
cp backend/.env.example backend/.env
```

At minimum set `DATABASE_URL`, `DEPOT_LAT`, `DEPOT_LON`,
`NESHAN_DISTANCE_MATRIX_KEY` and `NESHAN_TSP_KEY`. Note the async driver in the
URL:

```
DATABASE_URL=postgresql+asyncpg://vrpadmin:vrp_password@localhost:5432/logistic_vrp
```

Apply the migrations, then start the API:

```bash
cd backend && alembic upgrade head
```

```bash
cd backend && uvicorn app.main:app --reload --port 8000
```

The schema is **not** created automatically at startup — `alembic upgrade head`
is required in a fresh environment. Interactive API docs are at
<http://localhost:8000/docs>, health check at <http://localhost:8000/health>.

### 3. Frontend

```bash
pnpm install
```

```bash
cp .env.example .env.local
```

Set `NEXT_PUBLIC_NESHAN_MAPS_API_KEY` to your **`web.`** key, then:

```bash
pnpm dev
```

The app runs at <http://localhost:3000>. It talks to the backend at
`NEXT_PUBLIC_API_URL` (default `http://localhost:8000/api`); the backend's CORS
configuration already allows `http://localhost:3000`.

---

## Environment variables

### Frontend — `.env.local` (template: [`.env.example`](.env.example))

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | no | Backend API base. Default `http://localhost:8000/api` |
| `NEXT_PUBLIC_NESHAN_MAPS_API_KEY` | yes | Neshan **`web.`** key for the map picker. Public by design — never a `service.` key |

### Backend — `backend/.env` (template: [`backend/.env.example`](backend/.env.example))

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | **yes** | — | `postgresql+asyncpg://…` |
| `DEPOT_LAT` | **yes** | — | Depot latitude (single depot, no DB table) |
| `DEPOT_LON` | **yes** | — | Depot longitude |
| `DEPOT_NAME` | no | `Default Depot` | Display name |
| `NESHAN_DISTANCE_MATRIX_KEY` | yes¹ | `""` | `service.` key for the distance matrix |
| `NESHAN_TSP_KEY` | yes¹ | `""` | A **separate** `service.` key for TSP/trip |
| `OPTIMIZATION_TIME_LIMIT_SEC` | no | `10` | OR-Tools search budget, seconds |
| `SERVICE_TIME_MIN` | no | `10` | Per-stop handover time, minutes |
| `WORK_START_HOUR` | no | `8` | Fleet start hour |
| `WORK_END_HOUR` | no | `16` | Fleet end hour |
| `TRAFFIC_ZONE_POLYGON` | no | built-in | JSON array of `[lat, lon]` pairs; empty uses the default polygon |
| `FRONTEND_URL` | no | `http://localhost:3000` | Added to the CORS allow-list |
| `APP_NAME`, `APP_VERSION`, `DEBUG`, `ENVIRONMENT`, `LOG_LEVEL` | no | see `config.py` | Server metadata |

¹ Not required to boot the app, but optimization refuses to run without them —
by design, since there is no approximation fallback.

---

## Tests

**There is currently no test suite.** Neither the backend nor the frontend has
any tests, and no test runner is configured in `package.json` or under
`backend/`. Adding one is planned work; until then the checks below are the
only automated verification available.

```bash
pnpm lint
```

```bash
npx tsc --noEmit
```

```bash
pnpm build
```

---

## Project layout

```
.
├── app/                    # Next.js App Router pages (orders, vehicles,
│   │                       #   optimization, routes, reports, settings)
│   └── api/                # Thin Next.js proxy routes to the FastAPI backend
├── components/             # UI components (layout, orders, vehicles, ui/)
├── hooks/                  # SWR data hooks
├── lib/
│   ├── api-client.ts       # Typed REST client for the backend
│   ├── date-utils.ts       # Persian (Shamsi) calendar helpers
│   └── geolink-utils.ts    # Map / driver-link generation
├── backend/
│   ├── alembic/            # Migrations (0001 = initial schema)
│   ├── app/
│   │   ├── core/           # config.py (settings), database.py (async engine)
│   │   ├── models/         # SQLAlchemy ORM models
│   │   ├── routers/        # orders, vehicles, optimize, routes, dashboard
│   │   ├── schemas/        # Pydantic request/response models
│   │   └── services/       # optimization, neshan_client, traffic_zone, …
│   ├── docker-compose.yml  # PostgreSQL + Adminer
│   └── requirements.txt
└── .env.example            # Frontend env template
```

> **Note on the docs:** `backend/README.md` and
> `BACKEND_IMPLEMENTATION_SUMMARY.md` are out of date. They describe a
> `depot_service.py` and a `depots` table that no longer exist, and they
> describe the optimization service as "coming soon" when it is fully
> implemented. **The code is the source of truth.** Those files are scheduled
> for a rewrite.
