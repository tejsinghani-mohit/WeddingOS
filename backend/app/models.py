import enum, uuid
from datetime import datetime
from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base
class UserRole(str, enum.Enum):
    super_admin="super_admin"; bride_admin="bride_admin"; groom_admin="groom_admin"
class FamilySide(str, enum.Enum):
    bride="bride"; groom="groom"
class Wedding(Base):
    __tablename__="weddings"
    id: Mapped[uuid.UUID]=mapped_column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    name: Mapped[str]=mapped_column(String(160),nullable=False)
    location: Mapped[str]=mapped_column(String(240),nullable=False)
    start_date: Mapped[datetime]=mapped_column(DateTime(timezone=True),nullable=False)
    end_date: Mapped[datetime]=mapped_column(DateTime(timezone=True),nullable=False)
    timezone: Mapped[str]=mapped_column(String(64),default="Asia/Kolkata",nullable=False)
    created_at: Mapped[datetime]=mapped_column(DateTime(timezone=True),server_default=func.now())
class User(Base):
    __tablename__="users"
    __table_args__=(UniqueConstraint("email",name="uq_users_email"),)
    id: Mapped[uuid.UUID]=mapped_column(UUID(as_uuid=True),primary_key=True)
    email: Mapped[str]=mapped_column(String(255),nullable=False,index=True)
    full_name: Mapped[str]=mapped_column(String(160),nullable=False)
    wedding_id: Mapped[uuid.UUID|None]=mapped_column(UUID(as_uuid=True),ForeignKey("weddings.id",ondelete="SET NULL"),nullable=True)
    role: Mapped[UserRole]=mapped_column(Enum(UserRole,name="user_role"),nullable=False)
    side: Mapped[FamilySide|None]=mapped_column(Enum(FamilySide,name="family_side"),nullable=True)
    is_active: Mapped[bool]=mapped_column(Boolean,default=True,nullable=False)
    created_at: Mapped[datetime]=mapped_column(DateTime(timezone=True),server_default=func.now())
