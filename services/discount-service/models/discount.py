"""
Discount models for the discount service
"""
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from enum import Enum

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

class DiscountValidation(BaseModel):
    valid: bool
    reason: Optional[str] = None
    discount_amount: Optional[float] = None
    final_amount: Optional[float] = None
    discount: Optional[Discount] = None
