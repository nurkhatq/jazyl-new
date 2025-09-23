"""
Discount management router for the discount service
"""
from fastapi import APIRouter, HTTPException, Depends, status, Query
from typing import List, Optional
from pydantic import BaseModel
import uuid
from datetime import datetime, timedelta
from enum import Enum

router = APIRouter(prefix="/api/v1/discounts", tags=["discounts"])

class DiscountType(str, Enum):
    PERCENTAGE = "percentage"
    FIXED = "fixed"

class DiscountStatus(str, Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    EXPIRED = "expired"

class Discount(BaseModel):
    id: Optional[str] = None
    tenant_id: str
    name: str
    description: Optional[str] = None
    type: DiscountType
    value: float
    min_order_amount: Optional[float] = None
    max_discount_amount: Optional[float] = None
    usage_limit: Optional[int] = None
    used_count: int = 0
    valid_from: datetime
    valid_until: datetime
    is_active: bool = True
    applicable_services: Optional[List[str]] = None
    applicable_masters: Optional[List[str]] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class DiscountCreate(BaseModel):
    name: str
    description: Optional[str] = None
    type: DiscountType
    value: float
    min_order_amount: Optional[float] = None
    max_discount_amount: Optional[float] = None
    usage_limit: Optional[int] = None
    valid_from: datetime
    valid_until: datetime
    is_active: bool = True
    applicable_services: Optional[List[str]] = None
    applicable_masters: Optional[List[str]] = None

class DiscountUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    type: Optional[DiscountType] = None
    value: Optional[float] = None
    min_order_amount: Optional[float] = None
    max_discount_amount: Optional[float] = None
    usage_limit: Optional[int] = None
    valid_from: Optional[datetime] = None
    valid_until: Optional[datetime] = None
    is_active: Optional[bool] = None
    applicable_services: Optional[List[str]] = None
    applicable_masters: Optional[List[str]] = None

class DiscountUsage(BaseModel):
    discount_id: str
    booking_id: str
    client_id: str
    amount_discounted: float
    used_at: datetime

# Mock data storage (in real app, this would be database)
discounts_db = {}
discount_usage_db = []

@router.get("/tenant/{tenant_id}", response_model=List[Discount])
async def get_discounts(
    tenant_id: str,
    status: Optional[DiscountStatus] = Query(None),
    active_only: bool = Query(False)
):
    """Get all discounts for a tenant"""
    tenant_discounts = [
        discount for discount in discounts_db.values() 
        if discount.tenant_id == tenant_id
    ]
    
    if active_only:
        tenant_discounts = [
            discount for discount in tenant_discounts 
            if discount.is_active and discount.valid_until > datetime.now()
        ]
    
    if status:
        if status == DiscountStatus.EXPIRED:
            tenant_discounts = [
                discount for discount in tenant_discounts 
                if discount.valid_until <= datetime.now()
            ]
        elif status == DiscountStatus.ACTIVE:
            tenant_discounts = [
                discount for discount in tenant_discounts 
                if discount.is_active and discount.valid_until > datetime.now()
            ]
        elif status == DiscountStatus.INACTIVE:
            tenant_discounts = [
                discount for discount in tenant_discounts 
                if not discount.is_active
            ]
    
    return tenant_discounts

@router.get("/{discount_id}", response_model=Discount)
async def get_discount(discount_id: str):
    """Get a specific discount by ID"""
    if discount_id not in discounts_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Discount not found"
        )
    
    return discounts_db[discount_id]

@router.post("/tenant/{tenant_id}", response_model=Discount)
async def create_discount(tenant_id: str, discount_data: DiscountCreate):
    """Create a new discount"""
    discount_id = str(uuid.uuid4())
    
    # Validate discount data
    if discount_data.value <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Discount value must be greater than 0"
        )
    
    if discount_data.type == DiscountType.PERCENTAGE and discount_data.value > 100:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Percentage discount cannot exceed 100%"
        )
    
    if discount_data.valid_until <= discount_data.valid_from:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Valid until date must be after valid from date"
        )
    
    discount = Discount(
        id=discount_id,
        tenant_id=tenant_id,
        created_at=datetime.now(),
        updated_at=datetime.now(),
        **discount_data.dict()
    )
    
    discounts_db[discount_id] = discount
    
    return discount

@router.put("/{discount_id}", response_model=Discount)
async def update_discount(discount_id: str, discount_data: DiscountUpdate):
    """Update an existing discount"""
    if discount_id not in discounts_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Discount not found"
        )
    
    discount = discounts_db[discount_id]
    
    # Update fields that are provided
    update_data = discount_data.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(discount, field, value)
    
    discount.updated_at = datetime.now()
    
    return discount

@router.delete("/{discount_id}")
async def delete_discount(discount_id: str):
    """Delete a discount"""
    if discount_id not in discounts_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Discount not found"
        )
    
    del discounts_db[discount_id]
    
    return {"message": "Discount deleted successfully"}

@router.post("/{discount_id}/activate")
async def activate_discount(discount_id: str):
    """Activate a discount"""
    if discount_id not in discounts_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Discount not found"
        )
    
    discount = discounts_db[discount_id]
    discount.is_active = True
    discount.updated_at = datetime.now()
    
    return {"message": "Discount activated successfully"}

@router.post("/{discount_id}/deactivate")
async def deactivate_discount(discount_id: str):
    """Deactivate a discount"""
    if discount_id not in discounts_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Discount not found"
        )
    
    discount = discounts_db[discount_id]
    discount.is_active = False
    discount.updated_at = datetime.now()
    
    return {"message": "Discount deactivated successfully"}

@router.get("/{discount_id}/usage", response_model=List[DiscountUsage])
async def get_discount_usage(discount_id: str):
    """Get usage history for a discount"""
    usage = [
        usage_record for usage_record in discount_usage_db
        if usage_record.discount_id == discount_id
    ]
    
    return usage

@router.post("/validate")
async def validate_discount(
    discount_code: str,
    tenant_id: str,
    service_ids: List[str],
    master_id: str,
    total_amount: float
):
    """Validate if a discount can be applied"""
    # Find discount by code (in real app, you'd have a code field)
    discount = None
    for d in discounts_db.values():
        if d.tenant_id == tenant_id and d.is_active:
            # Simple validation logic
            discount = d
            break
    
    if not discount:
        return {
            "valid": False,
            "reason": "Discount not found or inactive"
        }
    
    # Check if discount is still valid
    now = datetime.now()
    if now < discount.valid_from or now > discount.valid_until:
        return {
            "valid": False,
            "reason": "Discount has expired"
        }
    
    # Check usage limit
    if discount.usage_limit and discount.used_count >= discount.usage_limit:
        return {
            "valid": False,
            "reason": "Discount usage limit reached"
        }
    
    # Check minimum order amount
    if discount.min_order_amount and total_amount < discount.min_order_amount:
        return {
            "valid": False,
            "reason": f"Minimum order amount of {discount.min_order_amount} required"
        }
    
    # Check applicable services
    if discount.applicable_services:
        if not any(service_id in discount.applicable_services for service_id in service_ids):
            return {
                "valid": False,
                "reason": "Discount not applicable to selected services"
            }
    
    # Check applicable masters
    if discount.applicable_masters:
        if master_id not in discount.applicable_masters:
            return {
                "valid": False,
                "reason": "Discount not applicable to selected master"
            }
    
    # Calculate discount amount
    if discount.type == DiscountType.PERCENTAGE:
        discount_amount = total_amount * (discount.value / 100)
    else:
        discount_amount = discount.value
    
    # Apply maximum discount limit
    if discount.max_discount_amount:
        discount_amount = min(discount_amount, discount.max_discount_amount)
    
    return {
        "valid": True,
        "discount_amount": discount_amount,
        "final_amount": total_amount - discount_amount,
        "discount": discount
    }

@router.post("/{discount_id}/apply")
async def apply_discount(
    discount_id: str,
    booking_id: str,
    client_id: str,
    amount_discounted: float
):
    """Apply a discount to a booking"""
    if discount_id not in discounts_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Discount not found"
        )
    
    discount = discounts_db[discount_id]
    
    # Increment usage count
    discount.used_count += 1
    discount.updated_at = datetime.now()
    
    # Record usage
    usage = DiscountUsage(
        discount_id=discount_id,
        booking_id=booking_id,
        client_id=client_id,
        amount_discounted=amount_discounted,
        used_at=datetime.now()
    )
    discount_usage_db.append(usage)
    
    return {"message": "Discount applied successfully", "usage": usage}

@router.get("/tenant/{tenant_id}/analytics")
async def get_discount_analytics(tenant_id: str):
    """Get analytics for discounts"""
    tenant_discounts = [
        discount for discount in discounts_db.values() 
        if discount.tenant_id == tenant_id
    ]
    
    total_discounts = len(tenant_discounts)
    active_discounts = len([d for d in tenant_discounts if d.is_active and d.valid_until > datetime.now()])
    expired_discounts = len([d for d in tenant_discounts if d.valid_until <= datetime.now()])
    
    total_usage = sum(d.used_count for d in tenant_discounts)
    total_savings = sum(
        usage.amount_discounted for usage in discount_usage_db
        if usage.discount_id in [d.id for d in tenant_discounts]
    )
    
    return {
        "total_discounts": total_discounts,
        "active_discounts": active_discounts,
        "expired_discounts": expired_discounts,
        "total_usage": total_usage,
        "total_savings": total_savings
    }
