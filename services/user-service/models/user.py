"""
User models for the user service
"""
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum

class UserRole(str, Enum):
    SUPER_ADMIN = "super_admin"
    OWNER = "owner"
    MASTER = "master"
    CLIENT = "client"

class User(BaseModel):
    id: Optional[str] = None
    email: str
    phone: Optional[str] = None
    role: UserRole
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    avatar_url: Optional[str] = None
    language: str = "kk"
    tenant_id: Optional[str] = None
    is_active: bool = True
    email_verified: bool = False
    phone_verified: bool = False
    last_login_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class UserCreate(BaseModel):
    email: str
    phone: Optional[str] = None
    role: UserRole
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    avatar_url: Optional[str] = None
    language: str = "kk"
    tenant_id: Optional[str] = None
    is_active: bool = True

class UserUpdate(BaseModel):
    email: Optional[str] = None
    phone: Optional[str] = None
    role: Optional[UserRole] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    avatar_url: Optional[str] = None
    language: Optional[str] = None
    tenant_id: Optional[str] = None
    is_active: Optional[bool] = None

class UserProfile(BaseModel):
    user: User
    master_info: Optional[Dict[str, Any]] = None
    client_stats: Optional[Dict[str, Any]] = None
    permissions: List[str] = []

class UserRoleInfo(BaseModel):
    value: str
    label: str
    description: str
