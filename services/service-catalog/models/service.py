"""
Service models for the service catalog
"""
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class LocalizedString(BaseModel):
    kk: str
    ru: str
    en: str

class Service(BaseModel):
    id: Optional[str] = None
    tenant_id: str
    category_id: Optional[str] = None
    name: LocalizedString
    description: Optional[LocalizedString] = None
    base_price: float
    base_duration: int  # in minutes
    buffer_time: int = 0  # in minutes
    is_active: bool = True
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class ServiceCreate(BaseModel):
    category_id: Optional[str] = None
    name: LocalizedString
    description: Optional[LocalizedString] = None
    base_price: float
    base_duration: int
    buffer_time: int = 0
    is_active: bool = True

class ServiceUpdate(BaseModel):
    category_id: Optional[str] = None
    name: Optional[LocalizedString] = None
    description: Optional[LocalizedString] = None
    base_price: Optional[float] = None
    base_duration: Optional[int] = None
    buffer_time: Optional[int] = None
    is_active: Optional[bool] = None

class ServiceCategory(BaseModel):
    id: Optional[str] = None
    tenant_id: str
    name: LocalizedString
    description: Optional[LocalizedString] = None
    sort_order: int = 0
    is_active: bool = True
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class MasterService(BaseModel):
    id: Optional[str] = None
    master_id: str
    service_id: str
    service_name: LocalizedString
    is_active: bool = True
    custom_price: Optional[float] = None
    custom_duration: Optional[int] = None
    experience_level: Optional[str] = None
    portfolio_images: List[str] = []
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
