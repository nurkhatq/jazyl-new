"""
Tenant management router for the tenant service
"""
from fastapi import APIRouter, HTTPException, Depends, status, Query
from typing import List, Optional, Dict, Any
from pydantic import BaseModel
import uuid
from datetime import datetime
from enum import Enum

router = APIRouter(prefix="/api/v1/tenants", tags=["tenants"])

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

# Mock data storage (in real app, this would be database)
tenants_db = {}

@router.get("/", response_model=List[Tenant])
async def get_tenants(
    status: Optional[TenantStatus] = Query(None),
    plan: Optional[TenantPlan] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100)
):
    """Get all tenants with filtering and pagination"""
    all_tenants = list(tenants_db.values())
    
    # Apply filters
    if status:
        all_tenants = [t for t in all_tenants if t.status == status]
    
    if plan:
        all_tenants = [t for t in all_tenants if t.plan == plan]
    
    if search:
        search_lower = search.lower()
        all_tenants = [
            t for t in all_tenants
            if search_lower in t.name.lower() or 
               search_lower in t.domain.lower()
        ]
    
    # Pagination
    total = len(all_tenants)
    start = (page - 1) * page_size
    end = start + page_size
    paginated_tenants = all_tenants[start:end]
    
    return paginated_tenants

@router.get("/{tenant_id}", response_model=Tenant)
async def get_tenant(tenant_id: str):
    """Get a specific tenant by ID"""
    if tenant_id not in tenants_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tenant not found"
        )
    
    return tenants_db[tenant_id]

@router.get("/domain/{domain}", response_model=Tenant)
async def get_tenant_by_domain(domain: str):
    """Get a tenant by domain"""
    for tenant in tenants_db.values():
        if tenant.domain == domain or tenant.subdomain == domain:
            return tenant
    
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Tenant not found"
    )

@router.post("/", response_model=Tenant)
async def create_tenant(tenant_data: TenantCreate):
    """Create a new tenant"""
    tenant_id = str(uuid.uuid4())
    
    # Check if domain is already taken
    for existing_tenant in tenants_db.values():
        if (existing_tenant.domain == tenant_data.domain or 
            (tenant_data.subdomain and existing_tenant.subdomain == tenant_data.subdomain)):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Domain or subdomain already taken"
            )
    
    # Set trial period for new tenants
    trial_end = None
    if tenant_data.plan == TenantPlan.BASIC:
        trial_end = datetime.now().replace(day=30)  # 30 days trial
    
    tenant = Tenant(
        id=tenant_id,
        status=TenantStatus.TRIAL if trial_end else TenantStatus.ACTIVE,
        trial_ends_at=trial_end,
        created_at=datetime.now(),
        updated_at=datetime.now(),
        **tenant_data.dict()
    )
    
    tenants_db[tenant_id] = tenant
    
    return tenant

@router.put("/{tenant_id}", response_model=Tenant)
async def update_tenant(tenant_id: str, tenant_data: TenantUpdate):
    """Update an existing tenant"""
    if tenant_id not in tenants_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tenant not found"
        )
    
    tenant = tenants_db[tenant_id]
    
    # Check if domain is being changed and if it's already taken
    if tenant_data.domain and tenant_data.domain != tenant.domain:
        for existing_tenant in tenants_db.values():
            if existing_tenant.id != tenant_id and existing_tenant.domain == tenant_data.domain:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Domain already taken"
                )
    
    # Update fields that are provided
    update_data = tenant_data.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(tenant, field, value)
    
    tenant.updated_at = datetime.now()
    
    return tenant

@router.delete("/{tenant_id}")
async def delete_tenant(tenant_id: str):
    """Delete a tenant (soft delete by suspending)"""
    if tenant_id not in tenants_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tenant not found"
        )
    
    tenant = tenants_db[tenant_id]
    tenant.status = TenantStatus.SUSPENDED
    tenant.updated_at = datetime.now()
    
    return {"message": "Tenant suspended successfully"}

@router.post("/{tenant_id}/activate")
async def activate_tenant(tenant_id: str):
    """Activate a tenant"""
    if tenant_id not in tenants_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tenant not found"
        )
    
    tenant = tenants_db[tenant_id]
    tenant.status = TenantStatus.ACTIVE
    tenant.updated_at = datetime.now()
    
    return {"message": "Tenant activated successfully"}

@router.post("/{tenant_id}/suspend")
async def suspend_tenant(tenant_id: str):
    """Suspend a tenant"""
    if tenant_id not in tenants_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tenant not found"
        )
    
    tenant = tenants_db[tenant_id]
    tenant.status = TenantStatus.SUSPENDED
    tenant.updated_at = datetime.now()
    
    return {"message": "Tenant suspended successfully"}

@router.get("/{tenant_id}/stats", response_model=TenantStats)
async def get_tenant_stats(tenant_id: str):
    """Get statistics for a tenant"""
    if tenant_id not in tenants_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tenant not found"
        )
    
    tenant = tenants_db[tenant_id]
    
    # Mock statistics - in real app, these would come from database queries
    stats = TenantStats(
        total_users=25,
        active_masters=3,
        total_services=8,
        total_bookings=156,
        monthly_revenue=240000,
        subscription_status="active" if tenant.status == TenantStatus.ACTIVE else tenant.status.value
    )
    
    # Calculate days until trial/subscription ends
    if tenant.trial_ends_at:
        days_until_trial = (tenant.trial_ends_at - datetime.now()).days
        if days_until_trial > 0:
            stats.days_until_trial_end = days_until_trial
    
    if tenant.subscription_ends_at:
        days_until_subscription = (tenant.subscription_ends_at - datetime.now()).days
        if days_until_subscription > 0:
            stats.days_until_subscription_end = days_until_subscription
    
    return stats

@router.get("/{tenant_id}/settings")
async def get_tenant_settings(tenant_id: str):
    """Get tenant settings"""
    if tenant_id not in tenants_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tenant not found"
        )
    
    tenant = tenants_db[tenant_id]
    
    return {
        "tenant_id": tenant.id,
        "settings": tenant.settings,
        "timezone": tenant.timezone,
        "language": tenant.language,
        "currency": tenant.currency
    }

@router.put("/{tenant_id}/settings")
async def update_tenant_settings(tenant_id: str, settings: Dict[str, Any]):
    """Update tenant settings"""
    if tenant_id not in tenants_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tenant not found"
        )
    
    tenant = tenants_db[tenant_id]
    tenant.settings.update(settings)
    tenant.updated_at = datetime.now()
    
    return {"message": "Settings updated successfully", "settings": tenant.settings}

@router.post("/{tenant_id}/upgrade")
async def upgrade_tenant_plan(tenant_id: str, new_plan: TenantPlan):
    """Upgrade tenant plan"""
    if tenant_id not in tenants_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tenant not found"
        )
    
    tenant = tenants_db[tenant_id]
    
    # In a real app, you'd handle payment processing here
    tenant.plan = new_plan
    tenant.status = TenantStatus.ACTIVE
    tenant.trial_ends_at = None  # End trial when upgrading
    tenant.subscription_ends_at = datetime.now().replace(month=12)  # Mock subscription end
    tenant.updated_at = datetime.now()
    
    return {"message": f"Plan upgraded to {new_plan.value}", "tenant": tenant}

@router.get("/analytics/overview")
async def get_tenants_analytics():
    """Get overall analytics for all tenants"""
    all_tenants = list(tenants_db.values())
    
    total_tenants = len(all_tenants)
    active_tenants = len([t for t in all_tenants if t.status == TenantStatus.ACTIVE])
    trial_tenants = len([t for t in all_tenants if t.status == TenantStatus.TRIAL])
    suspended_tenants = len([t for t in all_tenants if t.status == TenantStatus.SUSPENDED])
    
    # Tenants by plan
    tenants_by_plan = {}
    for tenant in all_tenants:
        plan = tenant.plan.value
        if plan not in tenants_by_plan:
            tenants_by_plan[plan] = 0
        tenants_by_plan[plan] += 1
    
    # Recent registrations (last 30 days)
    thirty_days_ago = datetime.now().replace(day=1)  # Mock date
    recent_registrations = len([
        t for t in all_tenants 
        if t.created_at and t.created_at >= thirty_days_ago
    ])
    
    return {
        "total_tenants": total_tenants,
        "active_tenants": active_tenants,
        "trial_tenants": trial_tenants,
        "suspended_tenants": suspended_tenants,
        "tenants_by_plan": tenants_by_plan,
        "recent_registrations": recent_registrations
    }
