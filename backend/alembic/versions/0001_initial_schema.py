"""Initial schema for logistic VRP backend.

Revision ID: 0001_initial_schema
Revises: 
Create Date: 2026-02-27
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Enums
    order_status_enum = postgresql.ENUM(
        "pending", "assigned", "delivered", "cancelled",
        name="orderstatus",
    )
    route_status_enum = postgresql.ENUM(
        "planned", "in_progress", "completed", "cancelled",
        name="routestatus",
    )
    order_status_enum.create(op.get_bind(), checkfirst=True)
    route_status_enum.create(op.get_bind(), checkfirst=True)

    # depots
    op.create_table(
        "depots",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(length=255), nullable=False, unique=True),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("TRUE")),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("idx_depots_is_active", "depots", ["is_active"])

    # vehicles
    op.create_table(
        "vehicles",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(length=255), nullable=False, unique=True),
        sa.Column("max_weight_kg", sa.Numeric(10, 2), nullable=False),
        sa.Column("max_volume_m3", sa.Numeric(10, 2), nullable=False),
        sa.Column("cost_per_km", sa.Numeric(10, 4), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("TRUE")),
        sa.Column("depot_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("depots.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("is_deleted", sa.Boolean(), nullable=False, server_default=sa.text("FALSE")),
        sa.Column("deleted_at", sa.DateTime(), nullable=True),
    )
    op.create_index("idx_vehicles_is_active", "vehicles", ["is_active"])
    op.create_index("idx_vehicles_depot_id", "vehicles", ["depot_id"])
    op.create_index("idx_vehicles_is_deleted", "vehicles", ["is_deleted"])

    # orders
    op.create_table(
        "orders",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("customer_name", sa.String(length=255), nullable=False),
        sa.Column("customer_phone", sa.String(length=20), nullable=True),
        sa.Column("delivery_address", sa.Text(), nullable=False),
        sa.Column("delivery_latitude", sa.Float(), nullable=False),
        sa.Column("delivery_longitude", sa.Float(), nullable=False),
        sa.Column("delivery_date", sa.Date(), nullable=False),
        sa.Column("weight_kg", sa.Numeric(10, 2), nullable=False),
        sa.Column("volume_m3", sa.Numeric(10, 2), nullable=False),
        sa.Column("delivery_time_window_start", sa.Time(), nullable=False),
        sa.Column("delivery_time_window_end", sa.Time(), nullable=False),
        sa.Column("status", sa.Enum(name="orderstatus", native_enum=False), nullable=False, server_default="pending"),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("delivered_at", sa.DateTime(), nullable=True),
        sa.Column("is_deleted", sa.Boolean(), nullable=False, server_default=sa.text("FALSE")),
        sa.Column("deleted_at", sa.DateTime(), nullable=True),
    )
    op.create_index("idx_orders_status", "orders", ["status"])
    op.create_index("idx_orders_delivery_date", "orders", ["delivery_date"])
    op.create_index("idx_orders_status_delivery_date", "orders", ["status", "delivery_date"])
    op.create_index("idx_orders_created_at", "orders", ["created_at"])
    op.create_index("idx_orders_is_deleted", "orders", ["is_deleted"])
    op.create_index("idx_orders_optimization_run_id", "orders", ["optimization_run_id"])

    # routes
    op.create_table(
        "routes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("vehicle_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("vehicles.id"), nullable=False),
        sa.Column("depot_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("depots.id"), nullable=False),
        sa.Column("total_distance_km", sa.Numeric(12, 2), nullable=True),
        sa.Column("total_weight_kg", sa.Numeric(10, 2), nullable=False, server_default="0"),
        sa.Column("total_volume_m3", sa.Numeric(10, 2), nullable=False, server_default="0"),
        sa.Column("estimated_cost", sa.Numeric(12, 4), nullable=True),
        sa.Column("status", sa.Enum(name="routestatus", native_enum=False), nullable=False, server_default="planned"),
        sa.Column("optimization_run_id", sa.String(length=36), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
    )
    op.create_index("idx_routes_vehicle_id", "routes", ["vehicle_id"])
    op.create_index("idx_routes_depot_id", "routes", ["depot_id"])
    op.create_index("idx_routes_status", "routes", ["status"])
    op.create_index("idx_routes_created_at", "routes", ["created_at"])
    op.create_index("idx_routes_optimization_run_id", "routes", ["optimization_run_id"])

    # route_assignments
    op.create_table(
        "route_assignments",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("route_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("routes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("order_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sequence_number", sa.Integer(), nullable=False),
        sa.Column("distance_to_next_km", sa.Numeric(12, 2), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("idx_route_assignments_route_id", "route_assignments", ["route_id"])
    op.create_index("idx_route_assignments_order_id", "route_assignments", ["order_id"])
    op.create_index(
        "idx_route_assignments_sequence",
        "route_assignments",
        ["route_id", "sequence_number"],
    )

    # optimization_logs (runs)
    op.create_table(
        "optimization_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("optimization_run_id", sa.String(length=36), nullable=False, unique=True),
        sa.Column("delivery_date", sa.Date(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("TRUE")),
        sa.Column("total_orders_count", sa.Integer(), nullable=True),
        sa.Column("total_vehicles_count", sa.Integer(), nullable=True),
        sa.Column("routes_created_count", sa.Integer(), nullable=True),
        sa.Column("total_distance_km", sa.Numeric(12, 2), nullable=True),
        sa.Column("total_estimated_cost", sa.Numeric(12, 4), nullable=True),
        sa.Column("execution_time_ms", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("idx_optimization_logs_run_id", "optimization_logs", ["optimization_run_id"])
    op.create_index("idx_optimization_logs_delivery_date", "optimization_logs", ["delivery_date"])
    op.create_index(
        "idx_optimization_logs_active_date",
        "optimization_logs",
        ["delivery_date", "is_active"],
    )


def downgrade() -> None:
    op.drop_index("idx_optimization_logs_active_date", table_name="optimization_logs")
    op.drop_index("idx_optimization_logs_delivery_date", table_name="optimization_logs")
    op.drop_index("idx_optimization_logs_run_id", table_name="optimization_logs")
    op.drop_table("optimization_logs")

    op.drop_index("idx_route_assignments_sequence", table_name="route_assignments")
    op.drop_index("idx_route_assignments_order_id", table_name="route_assignments")
    op.drop_index("idx_route_assignments_route_id", table_name="route_assignments")
    op.drop_table("route_assignments")

    op.drop_index("idx_routes_optimization_run_id", table_name="routes")
    op.drop_index("idx_routes_created_at", table_name="routes")
    op.drop_index("idx_routes_status", table_name="routes")
    op.drop_index("idx_routes_depot_id", table_name="routes")
    op.drop_index("idx_routes_vehicle_id", table_name="routes")
    op.drop_table("routes")

    op.drop_index("idx_orders_optimization_run_id", table_name="orders")
    op.drop_index("idx_orders_is_deleted", table_name="orders")
    op.drop_index("idx_orders_created_at", table_name="orders")
    op.drop_index("idx_orders_status_delivery_date", table_name="orders")
    op.drop_index("idx_orders_delivery_date", table_name="orders")
    op.drop_index("idx_orders_status", table_name="orders")
    op.drop_table("orders")

    op.drop_index("idx_vehicles_is_deleted", table_name="vehicles")
    op.drop_index("idx_vehicles_depot_id", table_name="vehicles")
    op.drop_index("idx_vehicles_is_active", table_name="vehicles")
    op.drop_table("vehicles")

    op.drop_index("idx_depots_is_active", table_name="depots")
    op.drop_table("depots")

    # Drop enums
    order_status_enum = postgresql.ENUM(
        "pending", "assigned", "delivered", "cancelled",
        name="orderstatus",
    )
    route_status_enum = postgresql.ENUM(
        "planned", "in_progress", "completed", "cancelled",
        name="routestatus",
    )
    route_status_enum.drop(op.get_bind(), checkfirst=True)
    order_status_enum.drop(op.get_bind(), checkfirst=True)

