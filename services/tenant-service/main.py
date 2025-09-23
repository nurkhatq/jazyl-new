# services/tenant-service/main.py
from fastapi import FastAPI, HTTPException, Depends, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, UUID4, EmailStr, HttpUrl
from typing import List, Optional, Dict, Any
from datetime import datetime, date
from enum import Enum
import os
import asyncpg
import redis.asyncio as redis
import uvicorn
from contextlib import asynccontextmanager
import logging
import json
from decimal import Decimal

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Environment variables
DATABASE_URL = os.getenv("DATABASE_URL")
REDIS_URL = os.getenv("REDIS_URL")
PORT = int(os.getenv("PORT", 8003))
DEFAULT_TIMEZONE = os.getenv("DEFAULT_TIMEZONE", "Asia/Almaty")
DEFAULT_LANGUAGE = os.getenv("DEFAULT_LANGUAGE", "kk")

# Enums
class SubscriptionPlan(str, Enum):
    FREE = "free"
    BASIC = "basic"
    PROFESSIONAL = "professional"
    ENTERPRISE = "enterprise"

class TenantStatus(str, Enum):
    ACTIVE = "active"
    SUSPENDED = "suspended"
    TRIAL = "trial"
    EXPIRED = "expired"

# Pydantic Models
class TenantSettings(BaseModel):
    allow_online_payments: bool = True
    require_deposit: bool = False
    auto_confirm_bookings: bool = False
    send_sms_notifications: bool = True
    send_email_notifications: bool = True
    booking_cancellation_hours: int = 24
    max_advance_booking_days: int = 30
    min_advance_booking_hours: int = 1
    working_days: List[int] = [1, 2, 3, 4, 5, 6]  # Monday to Saturday
    business_hours: Dict[str, str] = {"open": "09:00", "close": "18:00"}
    break_time: Optional[Dict[str, str]] = {"start": "13:00", "end": "14:00"}
    currency: str = "KZT"
    vat_rate: Optional[Decimal] = 0.12
    commission_rate: Optional[Decimal] = 0.20

class TenantBase(BaseModel):
    subdomain: str = Field(..., min_length=3, max_length=50)
    name: str = Field(..., min_length=2, max_length=255)
    description: Optional[str] = None
    logo_url: Optional[HttpUrl] = None
    timezone: str = DEFAULT_TIMEZONE
    default_language: str = DEFAULT_LANGUAGE

class TenantCreate(TenantBase):
    owner_email: EmailStr
    owner_first_name: str
    owner_last_name: str
    owner_phone: Optional[str] = None
    subscription_plan: SubscriptionPlan = SubscriptionPlan.TRIAL

class TenantUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    logo_url: Optional[HttpUrl] = None
    timezone: Optional[str] = None
    default_language: Optional[str] = None
    settings: Optional[TenantSettings] = None

class TenantResponse(TenantBase):
    id: UUID4
    is_active: bool
    subscription_plan: str
    subscription_expires_at: Optional[datetime]
    settings: TenantSettings
    created_at: datetime
    updated_at: datetime

class TenantStatistics(BaseModel):
    total_bookings: int
    total_clients: int
    total_masters: int
    total_services: int
    total_revenue: Decimal
    active_bookings: int
    completed_bookings: int
    cancelled_bookings: int
    average_rating: Decimal
    occupancy_rate: Decimal

class TenantSubscription(BaseModel):
    plan: SubscriptionPlan
    expires_at: Optional[datetime]
    auto_renew: bool = True
    payment_method: Optional[str] = None
    billing_email: Optional[EmailStr] = None

class BusinessInfo(BaseModel):
    legal_name: Optional[str] = None
    tax_id: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    postal_code: Optional[str] = None
    country: str = "KZ"
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    website: Optional[HttpUrl] = None
    instagram: Optional[str] = None
    facebook: Optional[str] = None

class TenantOnboarding(BaseModel):
    step: int = 1
    completed: bool = False
    business_info: Optional[BusinessInfo] = None
    has_imported_services: bool = False
    has_added_masters: bool = False
    has_configured_schedule: bool = False
    has_customized_theme: bool = False

# Database connection pool
db_pool: Optional[asyncpg.Pool] = None
redis_client: Optional[redis.Redis] = None

# Lifespan context manager
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    global db_pool, redis_client
    
    # Initialize database pool
    try:
        db_pool = await asyncpg.create_pool(DATABASE_URL, min_size=5, max_size=20)
        logger.info("✅ Connected to PostgreSQL")
    except Exception as e:
        logger.error(f"❌ Failed to connect to PostgreSQL: {e}")
    
    # Initialize Redis
    try:
        redis_client = await redis.from_url(REDIS_URL, encoding="utf-8", decode_responses=True)
        await redis_client.ping()
        logger.info("✅ Connected to Redis")
    except Exception as e:
        logger.error(f"❌ Failed to connect to Redis: {e}")
    
    yield
    
    # Shutdown
    if db_pool:
        await db_pool.close()
    if redis_client:
        await redis_client.close()

# FastAPI app
app = FastAPI(
    title="Tenant Service",
    description="Multi-tenancy management for Jazyl platform",
    version="1.0.0",
    lifespan=lifespan
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Dependency to get database connection
async def get_db():
    async with db_pool.acquire() as connection:
        yield connection

# Dependency to get current tenant from subdomain or header
async def get_current_tenant(
    subdomain: Optional[str] = Query(None),
    x_tenant_id: Optional[str] = Query(None, alias="X-Tenant-ID"),
    db: asyncpg.Connection = Depends(get_db)
) -> Dict[str, Any]:
    tenant_identifier = subdomain or x_tenant_id
    if not tenant_identifier:
        raise HTTPException(status_code=400, detail="Tenant identifier required")
    
    # Try to get from cache first
    if redis_client:
        cached = await redis_client.get(f"tenant:{tenant_identifier}")
        if cached:
            return json.loads(cached)
    
    # Query database
    query = """
        SELECT id, subdomain, name, description, logo_url, timezone, 
               default_language, is_active, subscription_plan, 
               subscription_expires_at, settings
        FROM tenants 
        WHERE subdomain = $1 OR id::text = $1
    """
    
    row = await db.fetchrow(query, tenant_identifier)
    if not row:
        raise HTTPException(status_code=404, detail="Tenant not found")
    
    tenant = dict(row)
    
    # Cache for 5 minutes
    if redis_client:
        await redis_client.set(
            f"tenant:{tenant_identifier}", 
            json.dumps(tenant, default=str), 
            ex=300
        )
    
    return tenant

# Health check endpoint
@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "tenant-service",
        "timestamp": datetime.utcnow().isoformat()
    }

# Tenant CRUD endpoints
@app.post("/tenants", response_model=TenantResponse)
async def create_tenant(
    tenant: TenantCreate,
    db: asyncpg.Connection = Depends(get_db)
):
    """Create a new tenant and owner account"""
    # TODO: Implement business logic
    # 1. Validate subdomain uniqueness
    # 2. Create tenant record
    # 3. Create owner user account
    # 4. Create default service categories
    # 5. Initialize theme settings
    # 6. Send welcome email
    # 7. Start trial period
    pass

@app.get("/tenants", response_model=List[TenantResponse])
async def get_tenants(
    is_active: Optional[bool] = Query(None),
    subscription_plan: Optional[SubscriptionPlan] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get list of tenants (Super Admin only)"""
    # TODO: Implement business logic
    # 1. Check super admin permission
    # 2. Build query with filters
    # 3. Return paginated results
    pass

@app.get("/tenants/{subdomain}", response_model=TenantResponse)
async def get_tenant_by_subdomain(
    subdomain: str,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get tenant by subdomain (public endpoint for booking pages)"""
    # Check cache first
    if redis_client:
        cached = await redis_client.get(f"tenant:{subdomain}")
        if cached:
            return json.loads(cached)
    
    query = """
        SELECT id, subdomain, name, description, logo_url, timezone, 
               default_language, is_active, subscription_plan, 
               subscription_expires_at, settings, created_at, updated_at
        FROM tenants 
        WHERE subdomain = $1 AND is_active = true
    """
    
    row = await db.fetchrow(query, subdomain)
    if not row:
        raise HTTPException(status_code=404, detail="Tenant not found")
    
    tenant = dict(row)
    
    # Parse settings JSON
    if tenant['settings']:
        tenant['settings'] = json.loads(tenant['settings']) if isinstance(tenant['settings'], str) else tenant['settings']
    else:
        tenant['settings'] = TenantSettings().dict()
    
    # Cache for 5 minutes
    if redis_client:
        await redis_client.set(
            f"tenant:{subdomain}", 
            json.dumps(tenant, default=str), 
            ex=300
        )
    
    return tenant

@app.put("/tenants/{tenant_id}", response_model=TenantResponse)
async def update_tenant(
    tenant_id: UUID4,
    tenant_update: TenantUpdate,
    db: asyncpg.Connection = Depends(get_db)
):
    """Update tenant information (Owner only)"""
    # TODO: Implement business logic
    # 1. Check owner permission
    # 2. Update tenant record
    # 3. Invalidate cache
    # 4. Log audit trail
    pass

@app.delete("/tenants/{tenant_id}")
async def delete_tenant(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Delete/deactivate tenant (Super Admin only)"""
    # TODO: Implement business logic
    # 1. Check super admin permission
    # 2. Deactivate tenant (soft delete)
    # 3. Deactivate all users
    # 4. Cancel subscriptions
    # 5. Archive data
    pass

# Tenant settings endpoints
@app.get("/tenants/{tenant_id}/settings", response_model=TenantSettings)
async def get_tenant_settings(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get tenant settings"""
    query = "SELECT settings FROM tenants WHERE id = $1"
    row = await db.fetchrow(query, tenant_id)
    
    if not row:
        raise HTTPException(status_code=404, detail="Tenant not found")
    
    settings = row['settings'] or {}
    return TenantSettings(**settings)

@app.put("/tenants/{tenant_id}/settings", response_model=TenantSettings)
async def update_tenant_settings(
    tenant_id: UUID4,
    settings: TenantSettings,
    db: asyncpg.Connection = Depends(get_db)
):
    """Update tenant settings (Owner only)"""
    # TODO: Implement business logic
    # 1. Check owner permission
    # 2. Validate settings
    # 3. Update settings
    # 4. Invalidate cache
    pass

# Subscription management
@app.get("/tenants/{tenant_id}/subscription", response_model=TenantSubscription)
async def get_tenant_subscription(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get tenant subscription details"""
    # TODO: Implement business logic
    pass

@app.put("/tenants/{tenant_id}/subscription", response_model=TenantSubscription)
async def update_tenant_subscription(
    tenant_id: UUID4,
    subscription: TenantSubscription,
    db: asyncpg.Connection = Depends(get_db)
):
    """Update tenant subscription (Owner only)"""
    # TODO: Implement business logic
    # 1. Validate payment
    # 2. Update subscription
    # 3. Extend expiry date
    # 4. Update features/limits
    pass

@app.post("/tenants/{tenant_id}/subscription/cancel")
async def cancel_subscription(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Cancel tenant subscription"""
    # TODO: Implement business logic
    pass

# Statistics and analytics
@app.get("/tenants/{tenant_id}/statistics", response_model=TenantStatistics)
async def get_tenant_statistics(
    tenant_id: UUID4,
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get tenant statistics and metrics"""
    # TODO: Implement complex statistics calculation
    # 1. Total bookings count
    # 2. Unique clients count
    # 3. Active masters count
    # 4. Total revenue calculation
    # 5. Average rating
    # 6. Occupancy rate
    
    stats = TenantStatistics(
        total_bookings=0,
        total_clients=0,
        total_masters=0,
        total_services=0,
        total_revenue=Decimal("0.00"),
        active_bookings=0,
        completed_bookings=0,
        cancelled_bookings=0,
        average_rating=Decimal("0.00"),
        occupancy_rate=Decimal("0.00")
    )
    
    return stats

@app.get("/tenants/{tenant_id}/dashboard")
async def get_tenant_dashboard(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get tenant dashboard data"""
    # TODO: Implement dashboard data aggregation
    # 1. Today's bookings
    # 2. Week revenue
    # 3. Top services
    # 4. Top masters
    # 5. Recent activities
    # 6. Upcoming bookings
    
    return {
        "today_bookings": 0,
        "week_revenue": "0.00",
        "month_revenue": "0.00",
        "new_clients_this_week": 0,
        "top_services": [],
        "top_masters": [],
        "recent_bookings": [],
        "upcoming_bookings": []
    }

# Business information
@app.get("/tenants/{tenant_id}/business-info", response_model=BusinessInfo)
async def get_business_info(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get tenant business information"""
    # TODO: Implement business info retrieval
    pass

@app.put("/tenants/{tenant_id}/business-info", response_model=BusinessInfo)
async def update_business_info(
    tenant_id: UUID4,
    business_info: BusinessInfo,
    db: asyncpg.Connection = Depends(get_db)
):
    """Update tenant business information"""
    # TODO: Implement business info update
    pass

# Onboarding
@app.get("/tenants/{tenant_id}/onboarding", response_model=TenantOnboarding)
async def get_onboarding_status(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get tenant onboarding status"""
    # TODO: Check onboarding progress
    # 1. Check if business info completed
    # 2. Check if services imported
    # 3. Check if masters added
    # 4. Check if schedule configured
    # 5. Check if theme customized
    
    return TenantOnboarding(
        step=1,
        completed=False,
        has_imported_services=False,
        has_added_masters=False,
        has_configured_schedule=False,
        has_customized_theme=False
    )

@app.post("/tenants/{tenant_id}/onboarding/complete-step")
async def complete_onboarding_step(
    tenant_id: UUID4,
    step: int,
    db: asyncpg.Connection = Depends(get_db)
):
    """Mark onboarding step as complete"""
    # TODO: Update onboarding progress
    pass

# Subdomain validation
@app.post("/tenants/validate-subdomain")
async def validate_subdomain(
    subdomain: str,
    db: asyncpg.Connection = Depends(get_db)
):
    """Check if subdomain is available"""
    # Validate format
    import re
    if not re.match(r'^[a-z0-9]([a-z0-9-]{0,48}[a-z0-9])?$', subdomain):
        return {"available": False, "reason": "Invalid format"}
    
    # Check reserved subdomains
    reserved = ["www", "api", "admin", "platform", "owner", "master", "app", "blog", "support"]
    if subdomain in reserved:
        return {"available": False, "reason": "Reserved subdomain"}
    
    # Check availability in database
    query = "SELECT EXISTS(SELECT 1 FROM tenants WHERE subdomain = $1)"
    exists = await db.fetchval(query, subdomain)
    
    if exists:
        return {"available": False, "reason": "Already taken"}
    
    return {"available": True}

# Import/Export
@app.post("/tenants/{tenant_id}/import-data")
async def import_tenant_data(
    tenant_id: UUID4,
    file_type: str = Query(..., regex="^(csv|excel|json)$"),
    db: asyncpg.Connection = Depends(get_db)
):
    """Import services, masters, or clients from file"""
    # TODO: Implement data import
    # 1. Parse uploaded file
    # 2. Validate data format
    # 3. Import into database
    # 4. Return import summary
    pass

@app.get("/tenants/{tenant_id}/export-data")
async def export_tenant_data(
    tenant_id: UUID4,
    data_type: str = Query(..., regex="^(services|masters|clients|bookings|all)$"),
    format: str = Query("csv", regex="^(csv|excel|json)$"),
    db: asyncpg.Connection = Depends(get_db)
):
    """Export tenant data"""
    # TODO: Implement data export
    # 1. Query requested data
    # 2. Format according to requested type
    # 3. Return file download
    pass

# Tenant limits based on subscription
async def check_tenant_limits(tenant_id: UUID4, resource: str, db: asyncpg.Connection) -> bool:
    """Check if tenant has reached subscription limits"""
    # TODO: Implement subscription limit checking
    # 1. Get tenant subscription plan
    # 2. Get resource limits for plan
    # 3. Count current resources
    # 4. Compare with limits
    
    limits = {
        "free": {"masters": 3, "services": 10, "bookings_per_month": 50},
        "basic": {"masters": 10, "services": 50, "bookings_per_month": 500},
        "professional": {"masters": 50, "services": 200, "bookings_per_month": 5000},
        "enterprise": {"masters": -1, "services": -1, "bookings_per_month": -1}  # Unlimited
    }
    
    return True

# Notifications
async def send_tenant_notification(tenant_id: UUID4, notification_type: str, data: Dict[str, Any]):
    """Send notification to tenant owner"""
    # TODO: Integrate with notification service
    logger.info(f"Would send {notification_type} notification to tenant {tenant_id}")

# Cache invalidation
async def invalidate_tenant_cache(tenant_id: UUID4):
    """Invalidate tenant cache entries"""
    if redis_client:
        # Clear all tenant-related cache keys
        await redis_client.delete(f"tenant:{tenant_id}")
        # TODO: Clear other related cache keys

# Main entry point
if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=PORT,
        reload=False,
        log_level="info"
    )