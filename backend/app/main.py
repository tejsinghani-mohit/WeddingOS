from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.config import settings
from app.database import get_db
from app.dependencies import current_user
from app.models import User
from app.schemas import UserResponse
app=FastAPI(title="WeddingOS API",version="0.2.0",description="WeddingOS foundation API using Supabase Auth and PostgreSQL")
app.add_middleware(CORSMiddleware,allow_origins=settings.allowed_origins,allow_credentials=False,allow_methods=["GET","POST","OPTIONS"],allow_headers=["Authorization","Content-Type"])
@app.get("/health/live",tags=["health"])
def live(): return {"status":"ok","service":"weddingos-api"}
@app.get("/health/ready",tags=["health"])
def ready(db: Session=Depends(get_db)):
    db.execute(text("SELECT 1")); return {"status":"ready","database":"connected"}
@app.get("/api/v1/auth/me",response_model=UserResponse,tags=["auth"])
def me(user: User=Depends(current_user)): return user
