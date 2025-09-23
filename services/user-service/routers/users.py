"""
User management router for the user service
"""
from fastapi import APIRouter, HTTPException, Depends, status, Query
from typing import List, Optional, Dict, Any
from pydantic import BaseModel
import uuid
from datetime import datetime
from enum import Enum

router = APIRouter(prefix="/api/v1/users", tags=["users"])

class UserRole(str, Enum):
    SUPER_ADMIN = "super_admin"
    OWNER = "owner"
    MASTER = "master"
    CLIENT = "client"

class User(BaseModel):
    id: Optional[str] = None
    email: str
    phone: Optional[str] = None
    role: UserRole
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    avatar_url: Optional[str] = None
    language: str = "kk"
    tenant_id: Optional[str] = None
    is_active: bool = True
    email_verified: bool = False
    phone_verified: bool = False
    last_login_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class UserCreate(BaseModel):
    email: str
    phone: Optional[str] = None
    role: UserRole
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    avatar_url: Optional[str] = None
    language: str = "kk"
    tenant_id: Optional[str] = None
    is_active: bool = True

class UserUpdate(BaseModel):
    email: Optional[str] = None
    phone: Optional[str] = None
    role: Optional[UserRole] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    avatar_url: Optional[str] = None
    language: Optional[str] = None
    tenant_id: Optional[str] = None
    is_active: Optional[bool] = None

class UserProfile(BaseModel):
    user: User
    master_info: Optional[Dict[str, Any]] = None
    client_stats: Optional[Dict[str, Any]] = None
    permissions: List[str] = []

# Mock data storage (in real app, this would be database)
users_db = {}

@router.get("/tenant/{tenant_id}", response_model=List[User])
async def get_users(
    tenant_id: str,
    role: Optional[UserRole] = Query(None),
    active_only: bool = Query(True),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100)
):
    """Get all users for a tenant with pagination"""
    tenant_users = [
        user for user in users_db.values()
        if user.tenant_id == tenant_id
    ]
    
    if role:
        tenant_users = [
            user for user in tenant_users
            if user.role == role
        ]
    
    if active_only:
        tenant_users = [
            user for user in tenant_users
            if user.is_active
        ]
    
    if search:
        search_lower = search.lower()
        filtered_users = []
        for user in tenant_users:
            if (search_lower in user.email.lower() or
                (user.first_name and search_lower in user.first_name.lower()) or
                (user.last_name and search_lower in user.last_name.lower())):
                filtered_users.append(user)
        tenant_users = filtered_users
    
    # Pagination
    total = len(tenant_users)
    start = (page - 1) * page_size
    end = start + page_size
    paginated_users = tenant_users[start:end]
    
    return paginated_users

@router.get("/{user_id}", response_model=User)
async def get_user(user_id: str):
    """Get a specific user by ID"""
    if user_id not in users_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    return users_db[user_id]

@router.get("/{user_id}/profile", response_model=UserProfile)
async def get_user_profile(user_id: str):
    """Get detailed user profile with additional info"""
    if user_id not in users_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    user = users_db[user_id]
    
    # Mock additional profile data
    master_info = None
    client_stats = None
    permissions = []
    
    if user.role == UserRole.MASTER:
        master_info = {
            "display_name": f"{user.first_name} {user.last_name}",
            "specialization": "Hair Stylist",
            "years_experience": 5,
            "rating": 4.8,
            "total_reviews": 156,
            "is_active": True,
            "is_visible": True
        }
        permissions = ["manage_bookings", "view_client_data"]
    elif user.role == UserRole.CLIENT:
        client_stats = {
            "total_bookings": 12,
            "total_spent": 48000,
            "last_visit": "2024-01-15",
            "average_rating": 4.7,
            "favorite_master": "Айдана Жумабаева",
            "favorite_service": "Стрижка и укладка"
        }
        permissions = ["view_own_bookings"]
    elif user.role == UserRole.OWNER:
        permissions = ["manage_all", "view_analytics", "manage_masters", "manage_services"]
    elif user.role == UserRole.SUPER_ADMIN:
        permissions = ["manage_all", "manage_tenants", "view_all_analytics"]
    
    profile = UserProfile(
        user=user,
        master_info=master_info,
        client_stats=client_stats,
        permissions=permissions
    )
    
    return profile

@router.post("/tenant/{tenant_id}", response_model=User)
async def create_user(tenant_id: str, user_data: UserCreate):
    """Create a new user"""
    user_id = str(uuid.uuid4())
    
    # Check if email already exists
    for existing_user in users_db.values():
        if existing_user.email == user_data.email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered"
            )
    
    user = User(
        id=user_id,
        tenant_id=tenant_id,
        created_at=datetime.now(),
        updated_at=datetime.now(),
        **user_data.dict()
    )
    
    users_db[user_id] = user
    
    return user

@router.put("/{user_id}", response_model=User)
async def update_user(user_id: str, user_data: UserUpdate):
    """Update an existing user"""
    if user_id not in users_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    user = users_db[user_id]
    
    # Check if email is being changed and if it already exists
    if user_data.email and user_data.email != user.email:
        for existing_user in users_db.values():
            if existing_user.email == user_data.email and existing_user.id != user_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Email already registered"
                )
    
    # Update fields that are provided
    update_data = user_data.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(user, field, value)
    
    user.updated_at = datetime.now()
    
    return user

@router.delete("/{user_id}")
async def delete_user(user_id: str):
    """Delete a user (soft delete by deactivating)"""
    if user_id not in users_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    user = users_db[user_id]
    user.is_active = False
    user.updated_at = datetime.now()
    
    return {"message": "User deactivated successfully"}

@router.post("/{user_id}/activate")
async def activate_user(user_id: str):
    """Activate a user"""
    if user_id not in users_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    user = users_db[user_id]
    user.is_active = True
    user.updated_at = datetime.now()
    
    return {"message": "User activated successfully"}

@router.post("/{user_id}/deactivate")
async def deactivate_user(user_id: str):
    """Deactivate a user"""
    if user_id not in users_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    user = users_db[user_id]
    user.is_active = False
    user.updated_at = datetime.now()
    
    return {"message": "User deactivated successfully"}

@router.post("/{user_id}/verify-email")
async def verify_email(user_id: str):
    """Mark user's email as verified"""
    if user_id not in users_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    user = users_db[user_id]
    user.email_verified = True
    user.updated_at = datetime.now()
    
    return {"message": "Email verified successfully"}

@router.post("/{user_id}/verify-phone")
async def verify_phone(user_id: str):
    """Mark user's phone as verified"""
    if user_id not in users_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    user = users_db[user_id]
    user.phone_verified = True
    user.updated_at = datetime.now()
    
    return {"message": "Phone verified successfully"}

@router.get("/tenant/{tenant_id}/analytics")
async def get_user_analytics(tenant_id: str):
    """Get user analytics for a tenant"""
    tenant_users = [
        user for user in users_db.values()
        if user.tenant_id == tenant_id
    ]
    
    total_users = len(tenant_users)
    active_users = len([u for u in tenant_users if u.is_active])
    
    # Users by role
    users_by_role = {}
    for user in tenant_users:
        role = user.role.value
        if role not in users_by_role:
            users_by_role[role] = 0
        users_by_role[role] += 1
    
    # Users by language
    users_by_language = {}
    for user in tenant_users:
        language = user.language
        if language not in users_by_language:
            users_by_language[language] = 0
        users_by_language[language] += 1
    
    # Email verification stats
    email_verified = len([u for u in tenant_users if u.email_verified])
    phone_verified = len([u for u in tenant_users if u.phone_verified])
    
    # Recent registrations (last 30 days)
    thirty_days_ago = datetime.now().replace(day=1)  # Mock date
    recent_registrations = len([
        u for u in tenant_users 
        if u.created_at and u.created_at >= thirty_days_ago
    ])
    
    return {
        "total_users": total_users,
        "active_users": active_users,
        "users_by_role": users_by_role,
        "users_by_language": users_by_language,
        "email_verified_count": email_verified,
        "phone_verified_count": phone_verified,
        "recent_registrations": recent_registrations
    }

@router.get("/search/email/{email}")
async def search_user_by_email(email: str):
    """Search for a user by email"""
    for user in users_db.values():
        if user.email.lower() == email.lower():
            return user
    
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="User not found"
    )

@router.get("/tenant/{tenant_id}/roles")
async def get_available_roles(tenant_id: str):
    """Get available roles for a tenant"""
    # In a real app, this might be configurable per tenant
    roles = [
        {
            "value": "owner",
            "label": "Owner",
            "description": "Full access to tenant management"
        },
        {
            "value": "master",
            "label": "Master",
            "description": "Service provider with limited permissions"
        },
        {
            "value": "client",
            "label": "Client",
            "description": "Customer with booking access"
        }
    ]
    
    return {"roles": roles}
