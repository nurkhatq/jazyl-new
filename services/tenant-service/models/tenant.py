"""
Tenant models for the tenant service
"""
from pydantic import BaseModel
from typing import Optional, Dict, Any, List
from datetime import datetime
from enum import Enum

class TenantStatus(str, Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    SUSPENDED = "suspended"
    TRIAL = "trial"

class TenantPlan(str, Enum):
    BASIC = "basic"
    PREMIUM = "premium"
    ENTERPRISE = "enterprise"

class Tenant(BaseModel):
    id: Optional[str] = None
    name: str
    domain: str
    subdomain: Optional[str] = None
    status: TenantStatus
    plan: TenantPlan
    owner_id: str
    business_type: Optional[str] = None
    description: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    website: Optional[str] = None
    logo_url: Optional[str] = None
    timezone: str = "Asia/Almaty"
    language: str = "kk"
    currency: str = "KZT"
    settings: Dict[str, Any] = {}
    trial_ends_at: Optional[datetime] = None
    subscription_ends_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class TenantCreate(BaseModel):
    name: str
    domain: str
    subdomain: Optional[str] = None
    plan: TenantPlan = TenantPlan.BASIC
    owner_id: str
    business_type: Optional[str] = None
    description: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    website: Optional[str] = None
    logo_url: Optional[str] = None
    timezone: str = "Asia/Almaty"
    language: str = "kk"
    currency: str = "KZT"
    settings: Dict[str, Any] = {}

class TenantUpdate(BaseModel):
    name: Optional[str] = None
    domain: Optional[str] = None
    subdomain: Optional[str] = None
    status: Optional[TenantStatus] = None
    plan: Optional[TenantPlan] = None
    business_type: Optional[str] = None
    description: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    website: Optional[str] = None
    logo_url: Optional[str] = None
    timezone: Optional[str] = None
    language: Optional[str] = None
    currency: Optional[str] = None
    settings: Optional[Dict[str, Any]] = None
    trial_ends_at: Optional[datetime] = None
    subscription_ends_at: Optional[datetime] = None

class TenantStats(BaseModel):
    total_users: int
    active_masters: int
    total_services: int
    total_bookings: int
    monthly_revenue: float
    subscription_status: str
    days_until_trial_end: Optional[int] = None
    days_until_subscription_end: Optional[int] = None
