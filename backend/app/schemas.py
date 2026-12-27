from pydantic import BaseModel, EmailStr, ConfigDict
from uuid import UUID
from app.models import UserRole, FamilySide
class UserResponse(BaseModel):
    model_config=ConfigDict(from_attributes=True)
    id: UUID
    email: EmailStr
    full_name: str
    role: UserRole
    side: FamilySide|None
