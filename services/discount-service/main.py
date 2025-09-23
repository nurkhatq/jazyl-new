# services/discount-service/main.py
from fastapi import FastAPI, HTTPException, Depends, Query, status, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, UUID4, validator
from typing import List, Optional, Dict, Any
from datetime import datetime, date, timedelta
from enum import Enum
import os
import asyncpg
import redis.asyncio as redis
import uvicorn
from contextlib import asynccontextmanager
import logging
import json
import random
import string
from decimal import Decimal

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Environment variables
DATABASE_URL = os.getenv("DATABASE_URL")
REDIS_URL = os.getenv("REDIS_URL")
PORT = int(os.getenv("PORT", 8007))

# Enums
class DiscountType(str, Enum):
    PERCENTAGE = "percentage"
    FIXED_AMOUNT = "fixed_amount"

class DiscountStatus(str, Enum):
    ACTIVE = "active"
    SCHEDULED = "scheduled"
    EXPIRED = "expired"
    DEPLETED = "depleted"
    PAUSED = "paused"

class DiscountTarget(str, Enum):
    ALL = "all"
    SERVICES = "services"
    MASTERS = "masters"
    CATEGORIES = "categories"
    FIRST_BOOKING = "first_booking"
    LOYAL_CUSTOMERS = "loyal_customers"

class CouponStatus(str, Enum):
    ACTIVE = "active"
    USED = "used"
    EXPIRED = "expired"
    CANCELLED = "cancelled"

# Pydantic Models
class DiscountBase(BaseModel):
    name: str = Field(..., min_length=3, max_length=255)
    description: Optional[str] = None
    type: DiscountType
    value: Decimal = Field(..., gt=0)
    min_booking_amount: Optional[Decimal] = Field(None, ge=0)
    max_discount_amount: Optional[Decimal] = Field(None, ge=0)
    valid_from: datetime
    valid_until: datetime
    usage_limit: Optional[int] = Field(None, ge=1)
    usage_limit_per_customer: Optional[int] = Field(None, ge=1)
    is_active: bool = True
    auto_apply: bool = False
    combinable: bool = False
    
    @validator('value')
    def validate_percentage(cls, v, values):
        if values.get('type') == DiscountType.PERCENTAGE and v > 100:
            raise ValueError('Percentage discount cannot exceed 100')
        return v
    
    @validator('valid_until')
    def validate_dates(cls, v, values):
        if 'valid_from' in values and v <= values['valid_from']:
            raise ValueError('valid_until must be after valid_from')
        return v

class DiscountCreate(DiscountBase):
    tenant_id: UUID4
    code: Optional[str] = None
    target_type: DiscountTarget = DiscountTarget.ALL
    applicable_services: Optional[List[UUID4]] = []
    applicable_masters: Optional[List[UUID4]] = []
    applicable_categories: Optional[List[UUID4]] = []
    required_service_count: Optional[int] = None
    required_booking_count: Optional[int] = None
    days_of_week: Optional[List[int]] = None  # 0-6 (Monday-Sunday)
    time_slots: Optional[List[str]] = None  # ["09:00-12:00", "14:00-17:00"]
    customer_segments: Optional[List[str]] = None  # ["new", "returning", "vip"]

class DiscountUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    value: Optional[Decimal] = None
    min_booking_amount: Optional[Decimal] = None
    max_discount_amount: Optional[Decimal] = None
    valid_until: Optional[datetime] = None
    usage_limit: Optional[int] = None
    is_active: Optional[bool] = None
    auto_apply: Optional[bool] = None

class DiscountResponse(DiscountBase):
    id: UUID4
    tenant_id: UUID4
    code: Optional[str]
    usage_count: int
    target_type: str
    applicable_services: List[UUID4]
    applicable_masters: List[UUID4]
    applicable_categories: List[UUID4]
    metadata: Optional[Dict[str, Any]]
    created_by: Optional[UUID4]
    created_at: datetime
    updated_at: datetime
    status: DiscountStatus

class CouponGenerate(BaseModel):
    discount_id: UUID4
    quantity: int = Field(..., ge=1, le=1000)
    prefix: Optional[str] = Field(None, max_length=10)
    suffix: Optional[str] = Field(None, max_length=10)
    length: int = Field(8, ge=6, le=20)
    valid_days: Optional[int] = Field(None, ge=1)
    single_use: bool = True
    customer_emails: Optional[List[str]] = None

class CouponResponse(BaseModel):
    id: UUID4
    code: str
    discount_id: UUID4
    discount_name: str
    status: CouponStatus
    assigned_to: Optional[str]
    used_by: Optional[UUID4]
    used_at: Optional[datetime]
    valid_until: Optional[datetime]
    created_at: datetime

class DiscountValidation(BaseModel):
    code: Optional[str] = None
    discount_id: Optional[UUID4] = None
    booking_amount: Decimal
    service_ids: List[UUID4]
    master_id: UUID4
    customer_id: Optional[UUID4] = None
    booking_date: datetime

class DiscountValidationResponse(BaseModel):
    valid: bool
    discount_id: Optional[UUID4]
    discount_name: Optional[str]
    discount_type: Optional[DiscountType]
    discount_value: Optional[Decimal]
    discount_amount: Optional[Decimal]
    final_amount: Optional[Decimal]
    reason: Optional[str]

class LoyaltyProgram(BaseModel):
    name: str
    description: Optional[str]
    points_per_currency: Decimal = Field(1, gt=0)  # Points earned per 1 KZT
    points_for_registration: int = Field(0, ge=0)
    points_for_referral: int = Field(0, ge=0)
    points_for_review: int = Field(0, ge=0)
    tier_benefits: Dict[str, Dict[str, Any]] = {
        "bronze": {"min_points": 0, "discount": 0},
        "silver": {"min_points": 1000, "discount": 5},
        "gold": {"min_points": 5000, "discount": 10},
        "platinum": {"min_points": 10000, "discount": 15}
    }
    points_expiry_days: Optional[int] = None
    is_active: bool = True

class CustomerLoyalty(BaseModel):
    customer_id: UUID4
    tenant_id: UUID4
    points_balance: int
    lifetime_points: int
    tier: str
    tier_discount: Decimal
    last_earned: Optional[datetime]
    last_redeemed: Optional[datetime]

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
    title="Discount Service",
    description="Discount, coupon, and loyalty management",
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
        "service": "discount-service",
        "timestamp": datetime.utcnow().isoformat()
    }

# Discount CRUD endpoints
@app.post("/discounts", response_model=DiscountResponse)
async def create_discount(
    discount: DiscountCreate,
    db: asyncpg.Connection = Depends(get_db)
):
    """Create a new discount campaign"""
    # Generate code if not provided
    if not discount.code:
        discount.code = generate_discount_code()
    
    # Validate code uniqueness
    existing = await db.fetchval(
        "SELECT id FROM discounts WHERE code = $1 AND tenant_id = $2",
        discount.code, discount.tenant_id
    )
    if existing:
        raise HTTPException(status_code=400, detail="Discount code already exists")
    
    # TODO: Complete implementation
    # 1. Create discount record
    # 2. Store targeting rules
    # 3. Schedule activation if future dated
    # 4. Clear discount cache
    pass

@app.get("/discounts", response_model=List[DiscountResponse])
async def get_discounts(
    tenant_id: UUID4,
    status: Optional[DiscountStatus] = Query(None),
    target_type: Optional[DiscountTarget] = Query(None),
    is_active: Optional[bool] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get discounts for a tenant with filters"""
    query = """
        SELECT id, tenant_id, name, description, code, type, value,
               min_booking_amount, max_discount_amount, valid_from, valid_until,
               usage_limit, usage_count, is_active, 
               applicable_services, applicable_masters, applicable_categories,
               metadata, created_by, created_at, updated_at
        FROM discounts
        WHERE tenant_id = $1
    """
    
    params = [tenant_id]
    param_count = 1
    
    if is_active is not None:
        param_count += 1
        query += f" AND is_active = ${param_count}"
        params.append(is_active)
    
    if status:
        # Calculate status based on dates and usage
        if status == DiscountStatus.ACTIVE:
            query += " AND is_active = true AND valid_from <= NOW() AND valid_until > NOW()"
        elif status == DiscountStatus.EXPIRED:
            query += " AND valid_until < NOW()"
        elif status == DiscountStatus.SCHEDULED:
            query += " AND valid_from > NOW()"
    
    query += f" ORDER BY created_at DESC LIMIT ${param_count + 1} OFFSET ${param_count + 2}"
    params.extend([limit, skip])
    
    rows = await db.fetch(query, *params)
    
    discounts = []
    for row in rows:
        discount = dict(row)
        discount['status'] = calculate_discount_status(discount)
        discounts.append(discount)
    
    return discounts

@app.get("/discounts/{discount_id}", response_model=DiscountResponse)
async def get_discount(
    discount_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get a specific discount"""
    query = """
        SELECT * FROM discounts WHERE id = $1
    """
    
    row = await db.fetchrow(query, discount_id)
    if not row:
        raise HTTPException(status_code=404, detail="Discount not found")
    
    discount = dict(row)
    discount['status'] = calculate_discount_status(discount)
    
    return discount

@app.put("/discounts/{discount_id}", response_model=DiscountResponse)
async def update_discount(
    discount_id: UUID4,
    discount_update: DiscountUpdate,
    db: asyncpg.Connection = Depends(get_db)
):
    """Update a discount"""
    # TODO: Implement business logic
    # 1. Check permissions
    # 2. Validate changes
    # 3. Update discount
    # 4. Clear cache
    pass

@app.delete("/discounts/{discount_id}")
async def delete_discount(
    discount_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Delete a discount"""
    # TODO: Implement business logic
    # 1. Check permissions
    # 2. Check if discount has been used
    # 3. Soft delete or archive
    pass

# Coupon management
@app.post("/discounts/{discount_id}/generate-coupons", response_model=List[str])
async def generate_coupons(
    discount_id: UUID4,
    generation: CouponGenerate,
    db: asyncpg.Connection = Depends(get_db)
):
    """Generate unique coupon codes for a discount"""
    # Verify discount exists
    discount = await db.fetchrow(
        "SELECT * FROM discounts WHERE id = $1",
        discount_id
    )
    if not discount:
        raise HTTPException(status_code=404, detail="Discount not found")
    
    generated_codes = []
    for i in range(generation.quantity):
        code = generate_coupon_code(
            generation.prefix,
            generation.suffix,
            generation.length
        )
        
        # Ensure uniqueness
        while await db.fetchval("SELECT 1 FROM coupons WHERE code = $1", code):
            code = generate_coupon_code(
                generation.prefix,
                generation.suffix,
                generation.length
            )
        
        # TODO: Insert coupon record
        generated_codes.append(code)
    
    return generated_codes

@app.get("/coupons", response_model=List[CouponResponse])
async def get_coupons(
    tenant_id: UUID4,
    discount_id: Optional[UUID4] = Query(None),
    status: Optional[CouponStatus] = Query(None),
    customer_email: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get generated coupons"""
    # TODO: Implement coupon retrieval with filters
    pass

@app.post("/coupons/{code}/assign")
async def assign_coupon(
    code: str,
    customer_email: str = Body(...),
    db: asyncpg.Connection = Depends(get_db)
):
    """Assign a coupon to a specific customer"""
    # TODO: Implement coupon assignment
    # 1. Verify coupon exists and is active
    # 2. Assign to customer email
    # 3. Send notification email
    pass

# Discount validation
@app.post("/discounts/validate", response_model=DiscountValidationResponse)
async def validate_discount(
    validation: DiscountValidation,
    db: asyncpg.Connection = Depends(get_db)
):
    """Validate if a discount can be applied to a booking"""
    
    # Find discount by code or ID
    if validation.code:
        discount = await db.fetchrow(
            "SELECT * FROM discounts WHERE code = $1",
            validation.code
        )
    elif validation.discount_id:
        discount = await db.fetchrow(
            "SELECT * FROM discounts WHERE id = $1",
            validation.discount_id
        )
    else:
        return DiscountValidationResponse(
            valid=False,
            reason="No discount code or ID provided"
        )
    
    if not discount:
        return DiscountValidationResponse(
            valid=False,
            reason="Discount not found"
        )
    
    # Check if discount is active
    if not discount['is_active']:
        return DiscountValidationResponse(
            valid=False,
            reason="Discount is not active"
        )
    
    # Check validity dates
    now = datetime.utcnow()
    if now < discount['valid_from']:
        return DiscountValidationResponse(
            valid=False,
            reason="Discount not yet valid"
        )
    
    if now > discount['valid_until']:
        return DiscountValidationResponse(
            valid=False,
            reason="Discount has expired"
        )
    
    # Check usage limits
    if discount['usage_limit'] and discount['usage_count'] >= discount['usage_limit']:
        return DiscountValidationResponse(
            valid=False,
            reason="Discount usage limit reached"
        )
    
    # Check minimum booking amount
    if discount['min_booking_amount'] and validation.booking_amount < discount['min_booking_amount']:
        return DiscountValidationResponse(
            valid=False,
            reason=f"Minimum booking amount is {discount['min_booking_amount']}"
        )
    
    # Calculate discount amount
    if discount['type'] == DiscountType.PERCENTAGE:
        discount_amount = validation.booking_amount * (discount['value'] / 100)
    else:
        discount_amount = min(discount['value'], validation.booking_amount)
    
    # Apply max discount cap if set
    if discount['max_discount_amount']:
        discount_amount = min(discount_amount, discount['max_discount_amount'])
    
    final_amount = validation.booking_amount - discount_amount
    
    return DiscountValidationResponse(
        valid=True,
        discount_id=discount['id'],
        discount_name=discount['name'],
        discount_type=discount['type'],
        discount_value=discount['value'],
        discount_amount=discount_amount,
        final_amount=final_amount
    )

@app.post("/discounts/apply")
async def apply_discount(
    discount_id: UUID4,
    booking_id: UUID4,
    customer_id: Optional[UUID4] = None,
    db: asyncpg.Connection = Depends(get_db)
):
    """Apply a discount to a booking"""
    # TODO: Implement discount application
    # 1. Validate discount again
    # 2. Update booking with discount
    # 3. Increment usage counter
    # 4. Log discount usage
    pass

# Loyalty program
@app.post("/loyalty-programs", response_model=Dict[str, Any])
async def create_loyalty_program(
    program: LoyaltyProgram,
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Create or update loyalty program for tenant"""
    # TODO: Implement loyalty program creation
    # 1. Check if program exists for tenant
    # 2. Create or update program
    # 3. Initialize customer points
    pass

@app.get("/loyalty-programs/{tenant_id}")
async def get_loyalty_program(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get loyalty program for a tenant"""
    # TODO: Retrieve loyalty program configuration
    pass

@app.get("/customers/{customer_id}/loyalty")
async def get_customer_loyalty(
    customer_id: UUID4,
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get customer loyalty status and points"""
    # TODO: Get customer loyalty information
    # 1. Get points balance
    # 2. Calculate tier
    # 3. Get transaction history
    pass

@app.post("/customers/{customer_id}/loyalty/earn")
async def earn_loyalty_points(
    customer_id: UUID4,
    tenant_id: UUID4,
    points: int = Body(..., gt=0),
    reason: str = Body(...),
    reference_id: Optional[UUID4] = Body(None),
    db: asyncpg.Connection = Depends(get_db)
):
    """Add loyalty points to customer account"""
    # TODO: Add points to customer balance
    # 1. Update points balance
    # 2. Check for tier upgrade
    # 3. Send notification
    pass

@app.post("/customers/{customer_id}/loyalty/redeem")
async def redeem_loyalty_points(
    customer_id: UUID4,
    tenant_id: UUID4,
    points: int = Body(..., gt=0),
    booking_id: Optional[UUID4] = Body(None),
    db: asyncpg.Connection = Depends(get_db)
):
    """Redeem loyalty points for discount"""
    # TODO: Redeem points
    # 1. Check points balance
    # 2. Calculate discount value
    # 3. Apply to booking or generate coupon
    pass

# Statistics
@app.get("/discounts/statistics")
async def get_discount_statistics(
    tenant_id: UUID4,
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get discount usage statistics"""
    # TODO: Calculate discount statistics
    # 1. Total discounts given
    # 2. Revenue impact
    # 3. Most used discounts
    # 4. Customer acquisition through discounts
    
    return {
        "total_discounts": 0,
        "active_campaigns": 0,
        "total_savings": "0.00",
        "revenue_impact": "0.00",
        "usage_rate": 0.0,
        "top_discounts": [],
        "conversion_rate": 0.0
    }

# Helper functions
def generate_discount_code(length: int = 8) -> str:
    """Generate a random discount code"""
    characters = string.ascii_uppercase + string.digits
    return ''.join(random.choices(characters, k=length))

def generate_coupon_code(
    prefix: Optional[str] = None,
    suffix: Optional[str] = None,
    length: int = 8
) -> str:
    """Generate a unique coupon code with optional prefix/suffix"""
    code = ''.join(random.choices(string.ascii_uppercase + string.digits, k=length))
    
    if prefix:
        code = f"{prefix}{code}"
    if suffix:
        code = f"{code}{suffix}"
    
    return code

def calculate_discount_status(discount: Dict[str, Any]) -> DiscountStatus:
    """Calculate current discount status based on dates and usage"""
    now = datetime.utcnow()
    
    if not discount['is_active']:
        return DiscountStatus.PAUSED
    
    if now < discount['valid_from']:
        return DiscountStatus.SCHEDULED
    
    if now > discount['valid_until']:
        return DiscountStatus.EXPIRED
    
    if discount['usage_limit'] and discount['usage_count'] >= discount['usage_limit']:
        return DiscountStatus.DEPLETED
    
    return DiscountStatus.ACTIVE

async def check_customer_eligibility(
    customer_id: UUID4,
    discount: Dict[str, Any],
    db: asyncpg.Connection
) -> tuple[bool, str]:
    """Check if customer is eligible for discount"""
    # TODO: Implement eligibility checks
    # 1. Check customer segment
    # 2. Check booking history
    # 3. Check previous usage
    return True, "Eligible"

# Main entry point
if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=PORT,
        reload=False,
        log_level="info"
    )