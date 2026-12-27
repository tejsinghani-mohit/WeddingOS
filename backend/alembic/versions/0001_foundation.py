from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
revision = "0001_foundation"
down_revision = None
branch_labels = None
depends_on = None
user_role = sa.Enum("super_admin", "bride_admin", "groom_admin", name="user_role")
family_side = sa.Enum("bride", "groom", name="family_side")

def upgrade():
    bind = op.get_bind()
    user_role.create(bind, checkfirst=True)
    family_side.create(bind, checkfirst=True)
    op.create_table("weddings", sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True), sa.Column("name", sa.String(160), nullable=False), sa.Column("location", sa.String(240), nullable=False), sa.Column("start_date", sa.DateTime(timezone=True), nullable=False), sa.Column("end_date", sa.DateTime(timezone=True), nullable=False), sa.Column("timezone", sa.String(64), nullable=False, server_default="Asia/Kolkata"), sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()))
    op.create_table("users", sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True), sa.Column("email", sa.String(255), nullable=False), sa.Column("full_name", sa.String(160), nullable=False), sa.Column("wedding_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("weddings.id", ondelete="SET NULL"), nullable=True), sa.Column("role", user_role, nullable=False), sa.Column("side", family_side, nullable=True), sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()), sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()), sa.UniqueConstraint("email", name="uq_users_email"))
    op.create_index("ix_users_email", "users", ["email"])
    op.execute("ALTER TABLE public.users ENABLE ROW LEVEL SECURITY")
    op.execute("CREATE POLICY users_read_own_profile ON public.users FOR SELECT TO authenticated USING (id = auth.uid())")
    op.execute("GRANT SELECT ON public.users TO authenticated")

def downgrade():
    op.execute("DROP POLICY IF EXISTS users_read_own_profile ON public.users")
    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")
    op.drop_table("weddings")
    family_side.drop(op.get_bind(), checkfirst=True)
    user_role.drop(op.get_bind(), checkfirst=True)
