# services/master-service/main.py
from fastapi import FastAPI, HTTPException, Depends, Query, Body, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, UUID4
from typing import List, Optional, Dict, Any
from datetime import datetime, date, time
from enum import Enum
import os
import asyncpg
import redis.asyncio as redis
import grpc
import uvicorn
from contextlib import asynccontextmanager
import logging
from decimal import Decimal

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Environment variables
DATABASE_URL = os.getenv("DATABASE_URL")
REDIS_URL = os.getenv("REDIS_URL")
HTTP_PORT = int(os.getenv("HTTP_PORT", 8006))
GRPC_PORT = int(os.getenv("GRPC_PORT", 50002))
AUTH_GRPC_HOST = os.getenv("AUTH_GRPC_HOST")

# Enums
class MasterPermission(str, Enum):
    # Profile Management
    EDIT_OWN_PROFILE = "edit_own_profile"
    UPLOAD_PHOTO = "upload_photo"
    EDIT_DESCRIPTION = "edit_description"
    
    # Schedule Management
    EDIT_SCHEDULE = "edit_schedule"
    MANAGE_BREAKS = "manage_breaks"
    SET_AVAILABILITY = "set_availability"
    
    # Service Management
    VIEW_ASSIGNED_SERVICES = "view_assigned_services"
    REQUEST_SERVICE_ASSIGNMENT = "request_service_assignment"
    SET_CUSTOM_PRICING = "set_custom_pricing"
    
    # Booking Management
    VIEW_OWN_BOOKINGS = "view_own_bookings"
    CONFIRM_BOOKINGS = "confirm_bookings"
    CANCEL_BOOKINGS = "cancel_bookings"
    RESCHEDULE_BOOKINGS = "reschedule_bookings"
    
    # Client Interaction
    VIEW_CLIENT_HISTORY = "view_client_history"
    ADD_CLIENT_NOTES = "add_client_notes"
    
    # Analytics
    VIEW_OWN_ANALYTICS = "view_own_analytics"
    VIEW_EARNINGS = "view_earnings"

class PermissionRequestStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"

class ExperienceLevel(str, Enum):
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    EXPERT = "expert"

# Pydantic Models
class MasterBase(BaseModel):
    display_name: str
    bio: Optional[str] = None
    specialization: Optional[str] = None
    years_experience: Optional[int] = None
    instagram_url: Optional[str] = None
    portfolio_urls: Optional[List[str]] = []
    is_active: bool = True
    is_visible: bool = True
    commission_rate: Optional[Decimal] = Field(default=0.00, ge=0, le=100)

class MasterCreate(MasterBase):
    user_id: UUID4
    tenant_id: UUID4

class MasterUpdate(BaseModel):
    display_name: Optional[str] = None
    bio: Optional[str] = None
    specialization: Optional[str] = None
    years_experience: Optional[int] = None
    instagram_url: Optional[str] = None
    portfolio_urls: Optional[List[str]] = None
    is_active: Optional[bool] = None
    is_visible: Optional[bool] = None
    commission_rate: Optional[Decimal] = None

class MasterResponse(MasterBase):
    id: UUID4
    user_id: UUID4
    tenant_id: UUID4
    rating: Decimal
    total_reviews: int
    created_at: datetime
    updated_at: datetime

class MasterServiceAssignment(BaseModel):
    service_id: UUID4
    custom_price: Optional[Decimal] = None
    custom_duration: Optional[int] = None
    experience_level: Optional[ExperienceLevel] = None
    portfolio_images: Optional[List[str]] = []

class MasterServiceUpdate(BaseModel):
    custom_price: Optional[Decimal] = None
    custom_duration: Optional[int] = None
    experience_level: Optional[ExperienceLevel] = None
    is_active: Optional[bool] = None

class MasterServiceResponse(BaseModel):
    id: UUID4
    master_id: UUID4
    service_id: UUID4
    service_name: Dict[str, str]  # Multilingual
    is_active: bool
    custom_price: Optional[Decimal]
    custom_duration: Optional[int]
    experience_level: Optional[str]
    portfolio_images: List[str]
    created_at: datetime
    updated_at: datetime

class PermissionUpdate(BaseModel):
    permissions: List[MasterPermission]
    action: str = "grant"  # "grant" or "revoke"

class PermissionRequest(BaseModel):
    permission: MasterPermission
    request_reason: Optional[str] = None

class PermissionRequestResponse(BaseModel):
    id: UUID4
    master_id: UUID4
    permission: str
    request_reason: Optional[str]
    status: PermissionRequestStatus
    requested_at: datetime
    reviewed_at: Optional[datetime]
    reviewed_by: Optional[UUID4]
    review_notes: Optional[str]

class PermissionRequestReview(BaseModel):
    status: PermissionRequestStatus
    review_notes: Optional[str] = None

class MasterSchedule(BaseModel):
    day_of_week: int = Field(ge=0, le=6)
    start_time: time
    end_time: time
    is_working: bool = True
    break_start: Optional[time] = None
    break_end: Optional[time] = None

class MasterUnavailability(BaseModel):
    start_date: date
    end_date: date
    reason: Optional[str] = None
    is_recurring: bool = False
    recurrence_pattern: Optional[Dict[str, Any]] = None

class AvailabilitySlot(BaseModel):
    date: date
    start_time: time
    end_time: time
    is_available: bool

class MasterAvailabilityRequest(BaseModel):
    service_id: UUID4
    start_date: date
    end_date: date
    duration: Optional[int] = None  # Override service duration

class MasterAvailabilityResponse(BaseModel):
    master_id: UUID4
    master_name: str
    service_id: UUID4
    service_name: str
    available_slots: List[AvailabilitySlot]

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
    
    # Initialize gRPC server
    await start_grpc_server()
    
    yield
    
    # Shutdown
    if db_pool:
        await db_pool.close()
    if redis_client:
        await redis_client.close()

# FastAPI app
app = FastAPI(
    title="Master Service",
    description="Master management, permissions, and service assignments",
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

# Health check endpoint
@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "master-service",
        "timestamp": datetime.utcnow().isoformat()
    }

# Master CRUD endpoints
@app.post("/masters", response_model=MasterResponse)
async def create_master(
    master: MasterCreate,
    db: asyncpg.Connection = Depends(get_db)
):
    """Create a new master profile (Owner only)"""
    # TODO: Implement business logic
    # 1. Validate user exists and has correct role
    # 2. Check tenant exists
    # 3. Create master record
    # 4. Grant default permissions
    pass

@app.get("/masters", response_model=List[MasterResponse])
async def get_masters(
    tenant_id: Optional[UUID4] = Query(None),
    is_active: Optional[bool] = Query(None),
    is_visible: Optional[bool] = Query(None),
    service_id: Optional[UUID4] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get list of masters with filters"""
    # TODO: Implement business logic
    # 1. Build query with filters
    # 2. Join with master_services if service_id provided
    # 3. Return paginated results
    pass

@app.get("/masters/{master_id}", response_model=MasterResponse)
async def get_master(
    master_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get master details by ID"""
    # TODO: Implement business logic
    pass

@app.put("/masters/{master_id}", response_model=MasterResponse)
async def update_master(
    master_id: UUID4,
    master_update: MasterUpdate,
    db: asyncpg.Connection = Depends(get_db)
):
    """Update master profile (Owner or Master with permission)"""
    # TODO: Implement business logic
    # 1. Check permissions
    # 2. Update master record
    # 3. Invalidate cache
    pass

@app.delete("/masters/{master_id}")
async def delete_master(
    master_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Delete/deactivate master (Owner only)"""
    # TODO: Implement business logic
    pass

# Master-Service relationship endpoints
@app.post("/masters/{master_id}/services", response_model=List[MasterServiceResponse])
async def assign_services_to_master(
    master_id: UUID4,
    assignments: List[MasterServiceAssignment],
    db: asyncpg.Connection = Depends(get_db)
):
    """Assign multiple services to a master (Owner only)"""
    # TODO: Implement business logic
    # 1. Validate master exists
    # 2. Validate all services exist
    # 3. Create master_services records
    # 4. Return assigned services
    pass

@app.get("/masters/{master_id}/services", response_model=List[MasterServiceResponse])
async def get_master_services(
    master_id: UUID4,
    is_active: Optional[bool] = Query(None),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get services provided by a master"""
    # TODO: Implement business logic
    pass

@app.put("/masters/{master_id}/services/{service_id}", response_model=MasterServiceResponse)
async def update_master_service(
    master_id: UUID4,
    service_id: UUID4,
    update: MasterServiceUpdate,
    db: asyncpg.Connection = Depends(get_db)
):
    """Update master-service relationship (custom pricing, duration, etc.)"""
    # TODO: Implement business logic
    pass

@app.delete("/masters/{master_id}/services/{service_id}")
async def remove_service_from_master(
    master_id: UUID4,
    service_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Remove service from master (Owner only)"""
    # TODO: Implement business logic
    pass

@app.get("/services/{service_id}/masters", response_model=List[MasterResponse])
async def get_service_masters(
    service_id: UUID4,
    is_active: Optional[bool] = Query(True),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get all masters providing a specific service"""
    # TODO: Implement business logic
    pass

# Permission management endpoints
@app.get("/masters/{master_id}/permissions")
async def get_master_permissions(
    master_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get master's current permissions"""
    # TODO: Implement business logic
    pass

@app.put("/masters/{master_id}/permissions")
async def update_master_permissions(
    master_id: UUID4,
    permission_update: PermissionUpdate,
    db: asyncpg.Connection = Depends(get_db)
):
    """Grant or revoke master permissions (Owner only)"""
    # TODO: Implement business logic
    # 1. Validate owner permission
    # 2. Grant or revoke permissions
    # 3. Log audit trail
    pass

# Permission request endpoints
@app.post("/masters/{master_id}/permission-requests", response_model=PermissionRequestResponse)
async def request_permission(
    master_id: UUID4,
    request: PermissionRequest,
    db: asyncpg.Connection = Depends(get_db)
):
    """Request a permission (Master only)"""
    # TODO: Implement business logic
    # 1. Validate master identity
    # 2. Check if permission already granted
    # 3. Create permission request
    # 4. Notify owner
    pass

@app.get("/permission-requests", response_model=List[PermissionRequestResponse])
async def get_permission_requests(
    tenant_id: UUID4,
    status: Optional[PermissionRequestStatus] = Query(None),
    master_id: Optional[UUID4] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get permission requests (Owner sees all, Master sees own)"""
    # TODO: Implement business logic
    pass

@app.put("/permission-requests/{request_id}", response_model=PermissionRequestResponse)
async def review_permission_request(
    request_id: UUID4,
    review: PermissionRequestReview,
    db: asyncpg.Connection = Depends(get_db)
):
    """Review and approve/reject permission request (Owner only)"""
    # TODO: Implement business logic
    # 1. Validate owner permission
    # 2. Update request status
    # 3. If approved, grant permission
    # 4. Notify master
    pass

# Schedule management endpoints
@app.get("/masters/{master_id}/schedule")
async def get_master_schedule(
    master_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get master's weekly schedule"""
    # TODO: Implement business logic
    pass

@app.put("/masters/{master_id}/schedule")
async def update_master_schedule(
    master_id: UUID4,
    schedule: List[MasterSchedule],
    db: asyncpg.Connection = Depends(get_db)
):
    """Update master's weekly schedule"""
    # TODO: Implement business logic
    # 1. Check permission (owner or master with EDIT_SCHEDULE)
    # 2. Validate schedule (no overlaps, valid times)
    # 3. Update schedule
    pass

@app.post("/masters/{master_id}/unavailability")
async def add_master_unavailability(
    master_id: UUID4,
    unavailability: MasterUnavailability,
    db: asyncpg.Connection = Depends(get_db)
):
    """Add unavailability period for master"""
    # TODO: Implement business logic
    pass

@app.get("/masters/{master_id}/unavailability")
async def get_master_unavailability(
    master_id: UUID4,
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get master's unavailability periods"""
    # TODO: Implement business logic
    pass

# Availability endpoints (for booking system)
@app.post("/masters/{master_id}/availability", response_model=MasterAvailabilityResponse)
async def get_master_availability(
    master_id: UUID4,
    request: MasterAvailabilityRequest,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get master's available time slots for a service"""
    # TODO: Implement complex availability calculation
    # 1. Get master schedule
    # 2. Get existing bookings
    # 3. Get unavailability periods
    # 4. Calculate available slots
    # 5. Consider service duration and buffer time
    pass

@app.post("/masters/bulk-availability")
async def get_bulk_master_availability(
    master_ids: List[UUID4],
    service_id: UUID4,
    date: date,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get availability for multiple masters on a specific date"""
    # TODO: Implement business logic
    pass

# Analytics endpoints
@app.get("/masters/{master_id}/analytics")
async def get_master_analytics(
    master_id: UUID4,
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get master's performance analytics"""
    # TODO: Implement business logic
    # Check permission (owner or master with VIEW_OWN_ANALYTICS)
    pass

@app.get("/masters/{master_id}/earnings")
async def get_master_earnings(
    master_id: UUID4,
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get master's earnings report"""
    # TODO: Implement business logic
    # Check permission (owner or master with VIEW_EARNINGS)
    pass

# gRPC Server Implementation
async def start_grpc_server():
    """Start gRPC server for internal service communication"""
    # TODO: Implement gRPC server
    # 1. Define proto service implementation
    # 2. Start server on GRPC_PORT
    logger.info(f"gRPC server would start on port {GRPC_PORT}")
    pass

# Helper functions
async def check_master_permission(
    master_id: UUID4,
    permission: MasterPermission,
    db: asyncpg.Connection
) -> bool:
    """Check if master has specific permission"""
    # TODO: Implement permission check
    pass

async def invalidate_master_cache(master_id: UUID4):
    """Invalidate master-related cache entries"""
    if redis_client:
        # TODO: Implement cache invalidation
        pass

async def calculate_available_slots(
    master_id: UUID4,
    service_id: UUID4,
    start_date: date,
    end_date: date,
    db: asyncpg.Connection
) -> List[AvailabilitySlot]:
    """Calculate available time slots for booking"""
    # TODO: Implement complex availability calculation
    pass

# Main entry point
if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=HTTP_PORT,
        reload=False,
        log_level="info"
    )