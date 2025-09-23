# services/service-catalog/main.py
from fastapi import FastAPI, HTTPException, Depends, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, UUID4
from typing import List, Optional, Dict, Any
from datetime import datetime
from enum import Enum
import os
import asyncpg
import redis.asyncio as redis
import grpc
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
HTTP_PORT = int(os.getenv("HTTP_PORT", 8005))
GRPC_PORT = int(os.getenv("GRPC_PORT", 50004))

# Pydantic Models
class LocalizedString(BaseModel):
    kk: str
    ru: str
    en: str

class ServiceCategoryBase(BaseModel):
    name: LocalizedString
    description: Optional[LocalizedString] = None
    icon: Optional[str] = None
    display_order: int = 0
    is_active: bool = True

class ServiceCategoryCreate(ServiceCategoryBase):
    tenant_id: UUID4

class ServiceCategoryUpdate(BaseModel):
    name: Optional[LocalizedString] = None
    description: Optional[LocalizedString] = None
    icon: Optional[str] = None
    display_order: Optional[int] = None
    is_active: Optional[bool] = None

class ServiceCategoryResponse(ServiceCategoryBase):
    id: UUID4
    tenant_id: UUID4
    created_at: datetime
    updated_at: datetime

class ServiceBase(BaseModel):
    name: LocalizedString
    description: Optional[LocalizedString] = None
    base_price: Decimal = Field(ge=0)
    base_duration: int = Field(gt=0)  # in minutes
    buffer_time: int = Field(ge=0, default=0)
    max_advance_booking_days: int = Field(default=30)
    min_advance_booking_hours: int = Field(default=1)
    is_active: bool = True
    requires_deposit: bool = False
    deposit_amount: Optional[Decimal] = None

class ServiceCreate(ServiceBase):
    tenant_id: UUID4
    category_id: Optional[UUID4] = None

class ServiceUpdate(BaseModel):
    name: Optional[LocalizedString] = None
    description: Optional[LocalizedString] = None
    category_id: Optional[UUID4] = None
    base_price: Optional[Decimal] = None
    base_duration: Optional[int] = None
    buffer_time: Optional[int] = None
    max_advance_booking_days: Optional[int] = None
    min_advance_booking_hours: Optional[int] = None
    is_active: Optional[bool] = None
    requires_deposit: Optional[bool] = None
    deposit_amount: Optional[Decimal] = None

class ServiceResponse(ServiceBase):
    id: UUID4
    tenant_id: UUID4
    category_id: Optional[UUID4]
    category_name: Optional[LocalizedString]
    metadata: Optional[Dict[str, Any]]
    created_at: datetime
    updated_at: datetime

class ServiceWithMasters(ServiceResponse):
    available_masters: List[Dict[str, Any]]
    master_count: int

class BulkServiceImport(BaseModel):
    services: List[ServiceCreate]
    category_id: Optional[UUID4] = None
    skip_duplicates: bool = True

class ServicePricingRule(BaseModel):
    service_id: UUID4
    day_of_week: Optional[int] = None  # 0-6 (Monday-Sunday)
    time_start: Optional[str] = None  # "09:00"
    time_end: Optional[str] = None  # "18:00"
    price_adjustment: Decimal  # Positive for increase, negative for discount
    adjustment_type: str = "percentage"  # "percentage" or "fixed"
    is_active: bool = True

class ServicePackage(BaseModel):
    name: LocalizedString
    description: Optional[LocalizedString]
    services: List[UUID4]
    package_price: Decimal
    validity_days: Optional[int] = None
    max_usage: Optional[int] = None
    is_active: bool = True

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
    title="Service Catalog",
    description="Service and category management for booking platform",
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
        "service": "service-catalog",
        "timestamp": datetime.utcnow().isoformat()
    }

# Service Category endpoints
@app.post("/categories", response_model=ServiceCategoryResponse)
async def create_category(
    category: ServiceCategoryCreate,
    db: asyncpg.Connection = Depends(get_db)
):
    """Create a new service category"""
    # TODO: Implement business logic
    # 1. Validate tenant exists
    # 2. Check for duplicate names
    # 3. Create category
    # 4. Invalidate cache
    pass

@app.get("/categories", response_model=List[ServiceCategoryResponse])
async def get_categories(
    tenant_id: UUID4,
    is_active: Optional[bool] = Query(True),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get service categories for a tenant"""
    query = """
        SELECT id, tenant_id, name, description, icon, display_order, 
               is_active, created_at, updated_at
        FROM service_categories
        WHERE tenant_id = $1
        AND ($2::boolean IS NULL OR is_active = $2)
        ORDER BY display_order ASC, created_at DESC
        LIMIT $3 OFFSET $4
    """
    
    rows = await db.fetch(query, tenant_id, is_active, limit, skip)
    
    categories = []
    for row in rows:
        category = dict(row)
        # Parse JSON fields
        category['name'] = json.loads(category['name']) if isinstance(category['name'], str) else category['name']
        category['description'] = json.loads(category['description']) if category['description'] and isinstance(category['description'], str) else category['description']
        categories.append(category)
    
    return categories

@app.get("/categories/{category_id}", response_model=ServiceCategoryResponse)
async def get_category(
    category_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get a specific service category"""
    query = """
        SELECT id, tenant_id, name, description, icon, display_order, 
               is_active, created_at, updated_at
        FROM service_categories
        WHERE id = $1
    """
    
    row = await db.fetchrow(query, category_id)
    if not row:
        raise HTTPException(status_code=404, detail="Category not found")
    
    category = dict(row)
    category['name'] = json.loads(category['name']) if isinstance(category['name'], str) else category['name']
    category['description'] = json.loads(category['description']) if category['description'] else None
    
    return category

@app.put("/categories/{category_id}", response_model=ServiceCategoryResponse)
async def update_category(
    category_id: UUID4,
    category_update: ServiceCategoryUpdate,
    db: asyncpg.Connection = Depends(get_db)
):
    """Update a service category"""
    # TODO: Implement business logic
    # 1. Check permissions
    # 2. Update category
    # 3. Invalidate cache
    pass

@app.delete("/categories/{category_id}")
async def delete_category(
    category_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Delete a service category"""
    # TODO: Implement business logic
    # 1. Check permissions
    # 2. Check if category has services
    # 3. Soft delete or move services
    pass

# Service endpoints
@app.post("/services", response_model=ServiceResponse)
async def create_service(
    service: ServiceCreate,
    db: asyncpg.Connection = Depends(get_db)
):
    """Create a new service"""
    # TODO: Implement business logic
    # 1. Validate tenant exists
    # 2. Validate category if provided
    # 3. Check subscription limits
    # 4. Create service
    # 5. Invalidate cache
    pass

@app.get("/services", response_model=List[ServiceResponse])
async def get_services(
    tenant_id: UUID4,
    category_id: Optional[UUID4] = Query(None),
    is_active: Optional[bool] = Query(None),
    min_price: Optional[Decimal] = Query(None),
    max_price: Optional[Decimal] = Query(None),
    search: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get services with filters"""
    # Build dynamic query
    query = """
        SELECT s.id, s.tenant_id, s.category_id, s.name, s.description,
               s.base_price, s.base_duration, s.buffer_time,
               s.max_advance_booking_days, s.min_advance_booking_hours,
               s.is_active, s.requires_deposit, s.deposit_amount,
               s.metadata, s.created_at, s.updated_at,
               c.name as category_name
        FROM services s
        LEFT JOIN service_categories c ON s.category_id = c.id
        WHERE s.tenant_id = $1
    """
    
    params = [tenant_id]
    param_count = 1
    
    if category_id:
        param_count += 1
        query += f" AND s.category_id = ${param_count}"
        params.append(category_id)
    
    if is_active is not None:
        param_count += 1
        query += f" AND s.is_active = ${param_count}"
        params.append(is_active)
    
    if min_price is not None:
        param_count += 1
        query += f" AND s.base_price >= ${param_count}"
        params.append(min_price)
    
    if max_price is not None:
        param_count += 1
        query += f" AND s.base_price <= ${param_count}"
        params.append(max_price)
    
    if search:
        param_count += 1
        query += f" AND (s.name::text ILIKE ${param_count} OR s.description::text ILIKE ${param_count})"
        params.append(f"%{search}%")
    
    query += f" ORDER BY s.created_at DESC LIMIT ${param_count + 1} OFFSET ${param_count + 2}"
    params.extend([limit, skip])
    
    rows = await db.fetch(query, *params)
    
    services = []
    for row in rows:
        service = dict(row)
        # Parse JSON fields
        service['name'] = json.loads(service['name']) if isinstance(service['name'], str) else service['name']
        service['description'] = json.loads(service['description']) if service['description'] else None
        service['category_name'] = json.loads(service['category_name']) if service['category_name'] else None
        services.append(service)
    
    return services

@app.get("/services/{service_id}", response_model=ServiceWithMasters)
async def get_service(
    service_id: UUID4,
    include_masters: bool = Query(False),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get a specific service with optional master information"""
    # Get service details
    query = """
        SELECT s.*, c.name as category_name
        FROM services s
        LEFT JOIN service_categories c ON s.category_id = c.id
        WHERE s.id = $1
    """
    
    row = await db.fetchrow(query, service_id)
    if not row:
        raise HTTPException(status_code=404, detail="Service not found")
    
    service = dict(row)
    service['name'] = json.loads(service['name']) if isinstance(service['name'], str) else service['name']
    service['description'] = json.loads(service['description']) if service['description'] else None
    service['category_name'] = json.loads(service['category_name']) if service['category_name'] else None
    
    # Get masters providing this service if requested
    if include_masters:
        masters_query = """
            SELECT m.id, m.display_name, m.rating, m.total_reviews,
                   ms.custom_price, ms.custom_duration, ms.experience_level
            FROM master_services ms
            JOIN masters m ON ms.master_id = m.id
            WHERE ms.service_id = $1 AND ms.is_active = true AND m.is_active = true
            ORDER BY m.rating DESC
        """
        
        master_rows = await db.fetch(masters_query, service_id)
        service['available_masters'] = [dict(row) for row in master_rows]
        service['master_count'] = len(master_rows)
    else:
        service['available_masters'] = []
        service['master_count'] = 0
    
    return service

@app.put("/services/{service_id}", response_model=ServiceResponse)
async def update_service(
    service_id: UUID4,
    service_update: ServiceUpdate,
    db: asyncpg.Connection = Depends(get_db)
):
    """Update a service"""
    # TODO: Implement business logic
    # 1. Check permissions
    # 2. Validate changes
    # 3. Update service
    # 4. Update related master_services if pricing changed
    # 5. Invalidate cache
    pass

@app.delete("/services/{service_id}")
async def delete_service(
    service_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Delete/deactivate a service"""
    # TODO: Implement business logic
    # 1. Check permissions
    # 2. Check for active bookings
    # 3. Soft delete service
    # 4. Remove from master assignments
    # 5. Invalidate cache
    pass

# Service-Master relationships
@app.get("/services/{service_id}/masters")
async def get_service_masters(
    service_id: UUID4,
    is_active: Optional[bool] = Query(True),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get all masters providing a specific service"""
    query = """
        SELECT m.id, m.display_name, m.bio, m.specialization,
               m.years_experience, m.rating, m.total_reviews,
               m.instagram_url, m.is_visible,
               ms.custom_price, ms.custom_duration, ms.experience_level,
               ms.portfolio_images
        FROM master_services ms
        JOIN masters m ON ms.master_id = m.id
        WHERE ms.service_id = $1
        AND ($2::boolean IS NULL OR ms.is_active = $2)
        AND m.is_active = true
        ORDER BY m.rating DESC, m.total_reviews DESC
    """
    
    rows = await db.fetch(query, service_id, is_active)
    
    masters = []
    for row in rows:
        master = dict(row)
        if master.get('portfolio_images'):
            master['portfolio_images'] = json.loads(master['portfolio_images']) if isinstance(master['portfolio_images'], str) else master['portfolio_images']
        masters.append(master)
    
    return masters

@app.post("/services/{service_id}/masters/{master_id}")
async def assign_service_to_master(
    service_id: UUID4,
    master_id: UUID4,
    custom_price: Optional[Decimal] = None,
    custom_duration: Optional[int] = None,
    experience_level: Optional[str] = None,
    db: asyncpg.Connection = Depends(get_db)
):
    """Assign a service to a master"""
    # TODO: Implement business logic
    # 1. Check permissions (owner only)
    # 2. Validate service and master exist
    # 3. Create or update master_services record
    # 4. Notify master
    # 5. Invalidate cache
    pass

# Bulk operations
@app.post("/services/bulk-import")
async def bulk_import_services(
    import_data: BulkServiceImport,
    db: asyncpg.Connection = Depends(get_db)
):
    """Bulk import services"""
    # TODO: Implement bulk import
    # 1. Validate all services
    # 2. Check subscription limits
    # 3. Insert services in batch
    # 4. Return import summary
    pass

@app.post("/services/duplicate/{service_id}")
async def duplicate_service(
    service_id: UUID4,
    new_name: Optional[LocalizedString] = None,
    db: asyncpg.Connection = Depends(get_db)
):
    """Duplicate an existing service"""
    # TODO: Implement service duplication
    # 1. Get original service
    # 2. Create new service with same settings
    # 3. Optionally copy master assignments
    pass

# Pricing rules
@app.post("/services/{service_id}/pricing-rules")
async def create_pricing_rule(
    service_id: UUID4,
    rule: ServicePricingRule,
    db: asyncpg.Connection = Depends(get_db)
):
    """Create dynamic pricing rule for a service"""
    # TODO: Implement dynamic pricing
    # 1. Validate service exists
    # 2. Check for conflicting rules
    # 3. Create pricing rule
    pass

@app.get("/services/{service_id}/pricing-rules")
async def get_pricing_rules(
    service_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get pricing rules for a service"""
    # TODO: Get all pricing rules for service
    pass

# Service packages
@app.post("/service-packages", response_model=Dict[str, Any])
async def create_service_package(
    package: ServicePackage,
    db: asyncpg.Connection = Depends(get_db)
):
    """Create a service package/bundle"""
    # TODO: Implement package creation
    # 1. Validate all services exist
    # 2. Calculate discount percentage
    # 3. Create package
    pass

@app.get("/service-packages")
async def get_service_packages(
    tenant_id: UUID4,
    is_active: Optional[bool] = Query(True),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get available service packages"""
    # TODO: Get all packages for tenant
    pass

# Statistics
@app.get("/services/statistics")
async def get_service_statistics(
    tenant_id: UUID4,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get service booking statistics"""
    # TODO: Calculate service statistics
    # 1. Most booked services
    # 2. Revenue per service
    # 3. Average rating per service
    # 4. Utilization rate
    
    return {
        "total_services": 0,
        "active_services": 0,
        "most_booked": [],
        "highest_revenue": [],
        "best_rated": [],
        "total_bookings": 0,
        "total_revenue": "0.00"
    }

# Search
@app.get("/services/search")
async def search_services(
    q: str = Query(..., min_length=2),
    tenant_id: Optional[UUID4] = None,
    categories: Optional[List[UUID4]] = Query(None),
    price_range: Optional[str] = Query(None),  # "0-10000"
    duration_range: Optional[str] = Query(None),  # "30-120"
    limit: int = Query(20, ge=1, le=100),
    db: asyncpg.Connection = Depends(get_db)
):
    """Search services across tenants or within a tenant"""
    # TODO: Implement full-text search
    # 1. Parse search query
    # 2. Apply filters
    # 3. Rank results by relevance
    # 4. Return with highlights
    pass

# Cache management
async def invalidate_service_cache(service_id: UUID4):
    """Invalidate service-related cache entries"""
    if redis_client:
        await redis_client.delete(f"service:{service_id}")
        # Clear related cache keys
        # TODO: Implement comprehensive cache invalidation

async def invalidate_category_cache(category_id: UUID4):
    """Invalidate category-related cache entries"""
    if redis_client:
        await redis_client.delete(f"category:{category_id}")
        # Clear services in this category
        # TODO: Clear all services in category

# gRPC Server Implementation
async def start_grpc_server():
    """Start gRPC server for internal service communication"""
    # TODO: Implement gRPC server
    # 1. Define proto service implementation
    # 2. Start server on GRPC_PORT
    logger.info(f"gRPC server would start on port {GRPC_PORT}")

# Helper functions
async def check_service_availability(
    service_id: UUID4,
    date: datetime,
    db: asyncpg.Connection
) -> List[Dict[str, Any]]:
    """Check which masters are available for a service on a specific date"""
    # TODO: Complex availability calculation
    # 1. Get all masters providing this service
    # 2. Check their schedules
    # 3. Check existing bookings
    # 4. Return available time slots per master
    return []

async def calculate_service_price(
    service_id: UUID4,
    master_id: Optional[UUID4],
    booking_date: datetime,
    apply_discounts: bool = True,
    db: asyncpg.Connection = None
) -> Decimal:
    """Calculate final service price with all adjustments"""
    # TODO: Calculate price with:
    # 1. Base price
    # 2. Master custom price
    # 3. Dynamic pricing rules
    # 4. Applicable discounts
    # 5. Deposits if required
    return Decimal("0.00")

# Main entry point
if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=HTTP_PORT,
        reload=False,
        log_level="info"
    )