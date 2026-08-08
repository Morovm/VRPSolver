# Backend image for local development.
#
# Schema is owned by Alembic, never by create_all(), so the container runs
# `alembic upgrade head` before handing over to uvicorn. Compose gates startup
# on the postgres healthcheck, so the database is already accepting
# connections by the time this runs.

FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# psycopg2-binary needs libpq at runtime; curl is used by the healthcheck.
RUN apt-get update \
 && apt-get install -y --no-install-recommends libpq5 curl \
 && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install -r requirements.txt

COPY . .

EXPOSE 8000

CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000"]
