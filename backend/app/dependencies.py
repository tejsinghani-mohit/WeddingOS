from uuid import UUID
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.security import decode_supabase_access_token
bearer=HTTPBearer(auto_error=False)
def current_user(credentials: HTTPAuthorizationCredentials|None=Depends(bearer),db: Session=Depends(get_db))->User:
    if not credentials or credentials.scheme.lower()!="bearer": raise HTTPException(status_code=401,detail="Authentication required")
    try:
        claims=decode_supabase_access_token(credentials.credentials); user_uuid=UUID(claims["sub"])
    except Exception: raise HTTPException(status_code=401,detail="Invalid or expired Supabase session")
    user=db.get(User,user_uuid)
    if not user or not user.is_active: raise HTTPException(status_code=403,detail="User profile is not provisioned or is inactive")
    return user
def require_roles(*roles):
    def guard(user: User=Depends(current_user))->User:
        if user.role.value not in roles: raise HTTPException(status_code=403,detail="Insufficient permissions")
        return user
    return guard
def assert_side_access(user: User,requested_side: str)->None:
    if user.role.value=="super_admin": return
    if not user.side or user.side.value!=requested_side: raise HTTPException(status_code=403,detail="You cannot access records for this family side")
