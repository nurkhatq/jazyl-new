"""
Service catalog router for managing services
"""
from fastapi import APIRouter, HTTPException, Depends, status, Query
from typing import List, Optional, Dict, Any
from pydantic import BaseModel
import uuid
from datetime import datetime

router = APIRouter(prefix="/api/v1/services", tags=["services"])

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

# Mock data storage (in real app, this would be database)
services_db = {}
categories_db = {}
master_services_db = {}

@router.get("/tenant/{tenant_id}", response_model=List[Service])
async def get_services(
    tenant_id: str,
    category_id: Optional[str] = Query(None),
    active_only: bool = Query(True),
    search: Optional[str] = Query(None)
):
    """Get all services for a tenant"""
    tenant_services = [
        service for service in services_db.values() 
        if service.tenant_id == tenant_id
    ]
    
    if category_id:
        tenant_services = [
            service for service in tenant_services 
            if service.category_id == category_id
        ]
    
    if active_only:
        tenant_services = [
            service for service in tenant_services 
            if service.is_active
        ]
    
    if search:
        search_lower = search.lower()
        filtered_services = []
        for service in tenant_services:
            if (search_lower in service.name.kk.lower() or 
                search_lower in service.name.ru.lower() or 
                search_lower in service.name.en.lower()):
                filtered_services.append(service)
        tenant_services = filtered_services
    
    return tenant_services

@router.get("/{service_id}", response_model=Service)
async def get_service(service_id: str):
    """Get a specific service by ID"""
    if service_id not in services_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Service not found"
        )
    
    return services_db[service_id]

@router.post("/tenant/{tenant_id}", response_model=Service)
async def create_service(tenant_id: str, service_data: ServiceCreate):
    """Create a new service"""
    service_id = str(uuid.uuid4())
    
    # Validate service data
    if service_data.base_price < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Base price cannot be negative"
        )
    
    if service_data.base_duration <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Base duration must be greater than 0"
        )
    
    if service_data.buffer_time < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Buffer time cannot be negative"
        )
    
    service = Service(
        id=service_id,
        tenant_id=tenant_id,
        created_at=datetime.now(),
        updated_at=datetime.now(),
        **service_data.dict()
    )
    
    services_db[service_id] = service
    
    return service

@router.put("/{service_id}", response_model=Service)
async def update_service(service_id: str, service_data: ServiceUpdate):
    """Update an existing service"""
    if service_id not in services_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Service not found"
        )
    
    service = services_db[service_id]
    
    # Update fields that are provided
    update_data = service_data.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(service, field, value)
    
    service.updated_at = datetime.now()
    
    return service

@router.delete("/{service_id}")
async def delete_service(service_id: str):
    """Delete a service"""
    if service_id not in services_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Service not found"
        )
    
    # Check if service is used by any masters
    service_in_use = any(
        ms.service_id == service_id for ms in master_services_db.values()
    )
    
    if service_in_use:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete service that is assigned to masters"
        )
    
    del services_db[service_id]
    
    return {"message": "Service deleted successfully"}

@router.post("/{service_id}/activate")
async def activate_service(service_id: str):
    """Activate a service"""
    if service_id not in services_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Service not found"
        )
    
    service = services_db[service_id]
    service.is_active = True
    service.updated_at = datetime.now()
    
    return {"message": "Service activated successfully"}

@router.post("/{service_id}/deactivate")
async def deactivate_service(service_id: str):
    """Deactivate a service"""
    if service_id not in services_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Service not found"
        )
    
    service = services_db[service_id]
    service.is_active = False
    service.updated_at = datetime.now()
    
    return {"message": "Service deactivated successfully"}

@router.get("/{service_id}/masters", response_model=List[MasterService])
async def get_service_masters(service_id: str):
    """Get all masters who provide this service"""
    if service_id not in services_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Service not found"
        )
    
    service_masters = [
        ms for ms in master_services_db.values()
        if ms.service_id == service_id and ms.is_active
    ]
    
    return service_masters

# Service Categories endpoints
@router.get("/tenant/{tenant_id}/categories", response_model=List[ServiceCategory])
async def get_service_categories(tenant_id: str):
    """Get all service categories for a tenant"""
    tenant_categories = [
        category for category in categories_db.values()
        if category.tenant_id == tenant_id
    ]
    
    # Sort by sort_order
    tenant_categories.sort(key=lambda x: x.sort_order)
    
    return tenant_categories

@router.post("/tenant/{tenant_id}/categories", response_model=ServiceCategory)
async def create_service_category(tenant_id: str, category_data: dict):
    """Create a new service category"""
    category_id = str(uuid.uuid4())
    
    category = ServiceCategory(
        id=category_id,
        tenant_id=tenant_id,
        created_at=datetime.now(),
        updated_at=datetime.now(),
        **category_data
    )
    
    categories_db[category_id] = category
    
    return category

# Master Service assignments
@router.post("/{service_id}/masters/{master_id}", response_model=MasterService)
async def assign_service_to_master(
    service_id: str,
    master_id: str,
    custom_price: Optional[float] = None,
    custom_duration: Optional[int] = None,
    experience_level: Optional[str] = None
):
    """Assign a service to a master"""
    if service_id not in services_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Service not found"
        )
    
    service = services_db[service_id]
    
    # Check if assignment already exists
    existing_assignment = None
    for ms in master_services_db.values():
        if ms.master_id == master_id and ms.service_id == service_id:
            existing_assignment = ms
            break
    
    if existing_assignment:
        # Update existing assignment
        existing_assignment.custom_price = custom_price
        existing_assignment.custom_duration = custom_duration
        existing_assignment.experience_level = experience_level
        existing_assignment.updated_at = datetime.now()
        return existing_assignment
    
    # Create new assignment
    assignment_id = str(uuid.uuid4())
    
    master_service = MasterService(
        id=assignment_id,
        master_id=master_id,
        service_id=service_id,
        service_name=service.name,
        custom_price=custom_price,
        custom_duration=custom_duration,
        experience_level=experience_level,
        created_at=datetime.now(),
        updated_at=datetime.now()
    )
    
    master_services_db[assignment_id] = master_service
    
    return master_service

@router.delete("/{service_id}/masters/{master_id}")
async def remove_service_from_master(service_id: str, master_id: str):
    """Remove a service assignment from a master"""
    assignment_to_remove = None
    assignment_id = None
    
    for id, ms in master_services_db.items():
        if ms.master_id == master_id and ms.service_id == service_id:
            assignment_to_remove = ms
            assignment_id = id
            break
    
    if not assignment_to_remove:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Service assignment not found"
        )
    
    del master_services_db[assignment_id]
    
    return {"message": "Service assignment removed successfully"}

@router.get("/tenant/{tenant_id}/analytics")
async def get_service_analytics(tenant_id: str):
    """Get analytics for services"""
    tenant_services = [
        service for service in services_db.values()
        if service.tenant_id == tenant_id
    ]
    
    total_services = len(tenant_services)
    active_services = len([s for s in tenant_services if s.is_active])
    
    # Calculate average price and duration
    if tenant_services:
        avg_price = sum(s.base_price for s in tenant_services) / len(tenant_services)
        avg_duration = sum(s.base_duration for s in tenant_services) / len(tenant_services)
    else:
        avg_price = 0
        avg_duration = 0
    
    # Services by category
    services_by_category = {}
    for service in tenant_services:
        category_id = service.category_id or "uncategorized"
        if category_id not in services_by_category:
            services_by_category[category_id] = 0
        services_by_category[category_id] += 1
    
    return {
        "total_services": total_services,
        "active_services": active_services,
        "average_price": round(avg_price, 2),
        "average_duration": round(avg_duration, 2),
        "services_by_category": services_by_category
    }
