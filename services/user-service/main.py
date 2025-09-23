# services/user-service/main.py
from fastapi import FastAPI, HTTPException, Depends, Query, status, File, UploadFile, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field, UUID4, EmailStr, validator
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
import bcrypt
import secrets
import aiofiles
from jose import JWTError, jwt

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Environment variables
DATABASE_URL = os.getenv("DATABASE_URL")
REDIS_URL = os.getenv("REDIS_URL")
PORT = int(os.getenv("PORT", 8004))
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
UPLOAD_DIR = os.getenv("UPLOAD_DIR", "/app/uploads")

# Security
security = HTTPBearer()

# Enums
class UserRole(str, Enum):
    SUPER_ADMIN = "super_admin"
    OWNER = "owner"
    MASTER = "master"
    CLIENT = "client"

class Gender(str, Enum):
    MALE = "male"
    FEMALE = "female"
    OTHER = "other"
    PREFER_NOT_TO_SAY = "prefer_not_to_say"

class NotificationPreference(str, Enum):
    EMAIL = "email"
    SMS = "sms"
    PUSH = "push"
    NONE = "none"

# Pydantic Models
class UserBase(BaseModel):
    email: EmailStr
    phone: Optional[str] = Field(None, regex=r'^\+?[1-9]\d{1,14}$')
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    language: str = Field(default="kk", regex=r'^(kk|ru|en)$')
    avatar_url: Optional[str] = None

class UserCreate(UserBase):
    password: str = Field(..., min_length=8, max_length=100)
    role: UserRole = UserRole.CLIENT
    tenant_id: Optional[UUID4] = None
    
    @validator('password')
    def validate_password_strength(cls, v):
        if len(v) < 8:
            raise ValueError('Password must be at least 8 characters')
        if not any(c.isupper() for c in v):
            raise ValueError('Password must contain at least one uppercase letter')
        if not any(c.islower() for c in v):
            raise ValueError('Password must contain at least one lowercase letter')
        if not any(c.isdigit() for c in v):
            raise ValueError('Password must contain at least one digit')
        return v

class UserUpdate(BaseModel):
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    language: Optional[str] = None
    avatar_url: Optional[str] = None

class UserResponse(UserBase):
    id: UUID4
    tenant_id: Optional[UUID4]
    role: UserRole
    is_active: bool
    email_verified: bool
    phone_verified: bool
    last_login_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime

class UserProfile(UserResponse):
    metadata: Optional[Dict[str, Any]]
    preferences: Optional[Dict[str, Any]]
    notification_settings: Optional[Dict[str, Any]]

class ClientProfile(BaseModel):
    user_id: UUID4
    date_of_birth: Optional[date] = None
    gender: Optional[Gender] = None
    preferences: Optional[Dict[str, Any]] = {}
    notes: Optional[str] = None
    loyalty_points: int = 0
    total_bookings: int = 0
    total_spent: float = 0.0
    last_visit_date: Optional[date] = None
    favorite_masters: List[UUID4] = []
    favorite_services: List[UUID4] = []
    tags: List[str] = []

class MasterProfile(BaseModel):
    user_id: UUID4
    display_name: str
    bio: Optional[str] = None
    specialization: Optional[str] = None
    years_experience: Optional[int] = None
    instagram_url: Optional[str] = None
    portfolio_urls: List[str] = []
    certifications: List[Dict[str, Any]] = []
    working_hours: Dict[str, Any] = {}

class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8)
    
    @validator('new_password')
    def validate_password_strength(cls, v, values):
        if 'current_password' in values and v == values['current_password']:
            raise ValueError('New password must be different from current password')
        return v

class PasswordReset(BaseModel):
    email: EmailStr

class PasswordResetConfirm(BaseModel):
    token: str
    new_password: str = Field(..., min_length=8)

class EmailVerification(BaseModel):
    email: EmailStr
    verification_code: str

class PhoneVerification(BaseModel):
    phone: str
    verification_code: str

class NotificationSettings(BaseModel):
    booking_confirmation: NotificationPreference = NotificationPreference.EMAIL
    booking_reminder: NotificationPreference = NotificationPreference.EMAIL
    booking_cancellation: NotificationPreference = NotificationPreference.EMAIL
    marketing: NotificationPreference = NotificationPreference.NONE
    news_updates: NotificationPreference = NotificationPreference.NONE
    reminder_hours_before: int = Field(24, ge=1, le=72)

class UserPreferences(BaseModel):
    preferred_language: str = "kk"
    preferred_currency: str = "KZT"
    date_format: str = "DD.MM.YYYY"
    time_format: str = "24h"
    timezone: Optional[str] = None
    theme: str = "light"

class BulkUserImport(BaseModel):
    users: List[UserCreate]
    send_welcome_email: bool = True
    auto_generate_passwords: bool = False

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
    
    # Create upload directory if it doesn't exist
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    os.makedirs(f"{UPLOAD_DIR}/avatars", exist_ok=True)
    
    yield
    
    # Shutdown
    if db_pool:
        await db_pool.close()
    if redis_client:
        await redis_client.close()

# FastAPI app
app = FastAPI(
    title="User Service",
    description="User management, profiles, and preferences",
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

# Dependency to get current user from JWT token
async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: asyncpg.Connection = Depends(get_db)
) -> Dict[str, Any]:
    token = credentials.credentials
    
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    # Get user from cache or database
    user = await get_user_by_id(user_id, db)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return user

# Health check endpoint
@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "user-service",
        "timestamp": datetime.utcnow().isoformat()
    }

# User CRUD endpoints
@app.post("/users", response_model=UserResponse)
async def create_user(
    user: UserCreate,
    background_tasks: BackgroundTasks,
    db: asyncpg.Connection = Depends(get_db)
):
    """Create a new user account"""
    # Check if email already exists
    existing = await db.fetchval(
        "SELECT id FROM users WHERE email = $1",
        user.email
    )
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Hash password
    password_hash = bcrypt.hashpw(user.password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    
    # Create user
    query = """
        INSERT INTO users (
            id, tenant_id, email, phone, password_hash, role,
            first_name, last_name, language, avatar_url,
            is_active, email_verified, phone_verified
        ) VALUES (
            gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12
        ) RETURNING *
    """
    
    row = await db.fetchrow(
        query,
        user.tenant_id, user.email, user.phone, password_hash, user.role,
        user.first_name, user.last_name, user.language, user.avatar_url,
        True, False, False
    )
    
    user_data = dict(row)
    
    # Create client profile if role is client
    if user.role == UserRole.CLIENT:
        await create_client_profile(user_data['id'], user.tenant_id, db)
    
    # Send welcome email in background
    background_tasks.add_task(send_welcome_email, user.email, user.first_name)
    background_tasks.add_task(send_verification_email, user.email, user_data['id'])
    
    return user_data

@app.get("/users", response_model=List[UserResponse])
async def get_users(
    tenant_id: Optional[UUID4] = Query(None),
    role: Optional[UserRole] = Query(None),
    is_active: Optional[bool] = Query(None),
    search: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get users with filters (Admin only)"""
    # Check admin permission
    if current_user['role'] not in ['super_admin', 'owner']:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    # Build query
    query = "SELECT * FROM users WHERE 1=1"
    params = []
    param_count = 0
    
    if tenant_id:
        param_count += 1
        query += f" AND tenant_id = ${param_count}"
        params.append(tenant_id)
    
    if role:
        param_count += 1
        query += f" AND role = ${param_count}"
        params.append(role)
    
    if is_active is not None:
        param_count += 1
        query += f" AND is_active = ${param_count}"
        params.append(is_active)
    
    if search:
        param_count += 1
        query += f" AND (email ILIKE ${param_count} OR first_name ILIKE ${param_count} OR last_name ILIKE ${param_count})"
        params.append(f"%{search}%")
    
    query += f" ORDER BY created_at DESC LIMIT ${param_count + 1} OFFSET ${param_count + 2}"
    params.extend([limit, skip])
    
    rows = await db.fetch(query, *params)
    return [dict(row) for row in rows]

@app.get("/users/me", response_model=UserProfile)
async def get_current_user_profile(
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get current user's profile"""
    user_id = current_user['id']
    
    # Get full user profile with preferences
    user_data = await get_user_profile(user_id, db)
    
    return user_data

@app.get("/users/{user_id}", response_model=UserProfile)
async def get_user(
    user_id: UUID4,
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get user by ID"""
    # Check permission
    if str(user_id) != current_user['id'] and current_user['role'] not in ['super_admin', 'owner']:
        raise HTTPException(status_code=403, detail="Access denied")
    
    user_data = await get_user_profile(user_id, db)
    if not user_data:
        raise HTTPException(status_code=404, detail="User not found")
    
    return user_data

@app.put("/users/me", response_model=UserResponse)
async def update_current_user(
    user_update: UserUpdate,
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Update current user's profile"""
    user_id = current_user['id']
    
    # Build update query
    update_fields = []
    params = [user_id]
    param_count = 1
    
    for field, value in user_update.dict(exclude_unset=True).items():
        param_count += 1
        update_fields.append(f"{field} = ${param_count}")
        params.append(value)
    
    if not update_fields:
        return current_user
    
    query = f"""
        UPDATE users 
        SET {', '.join(update_fields)}, updated_at = NOW()
        WHERE id = $1
        RETURNING *
    """
    
    row = await db.fetchrow(query, *params)
    
    # Clear cache
    await invalidate_user_cache(user_id)
    
    return dict(row)

@app.put("/users/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: UUID4,
    user_update: UserUpdate,
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Update user by ID (Admin only)"""
    # Check admin permission
    if current_user['role'] not in ['super_admin', 'owner']:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    # Build update query
    update_fields = []
    params = [user_id]
    param_count = 1
    
    for field, value in user_update.dict(exclude_unset=True).items():
        param_count += 1
        update_fields.append(f"{field} = ${param_count}")
        params.append(value)
    
    if not update_fields:
        return await get_user_by_id(user_id, db)
    
    query = f"""
        UPDATE users 
        SET {', '.join(update_fields)}, updated_at = NOW()
        WHERE id = $1
        RETURNING *
    """
    
    row = await db.fetchrow(query, *params)
    if not row:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Clear cache
    await invalidate_user_cache(user_id)
    
    return dict(row)

@app.delete("/users/{user_id}")
async def delete_user(
    user_id: UUID4,
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Delete/deactivate user (Admin only)"""
    # Check admin permission
    if current_user['role'] not in ['super_admin', 'owner']:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    # Soft delete - just deactivate
    await db.execute(
        "UPDATE users SET is_active = false, updated_at = NOW() WHERE id = $1",
        user_id
    )
    
    # Clear cache and sessions
    await invalidate_user_cache(user_id)
    await revoke_user_sessions(user_id, db)
    
    return {"message": "User deactivated"}

# Password management
@app.post("/users/change-password")
async def change_password(
    password_change: PasswordChange,
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Change current user's password"""
    user_id = current_user['id']
    
    # Verify current password
    password_hash = await db.fetchval(
        "SELECT password_hash FROM users WHERE id = $1",
        user_id
    )
    
    if not bcrypt.checkpw(password_change.current_password.encode('utf-8'), password_hash.encode('utf-8')):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    
    # Hash new password
    new_password_hash = bcrypt.hashpw(password_change.new_password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    
    # Update password
    await db.execute(
        "UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2",
        new_password_hash, user_id
    )
    
    # Revoke all sessions
    await revoke_user_sessions(user_id, db)
    
    return {"message": "Password changed successfully"}

@app.post("/users/reset-password")
async def request_password_reset(
    password_reset: PasswordReset,
    background_tasks: BackgroundTasks,
    db: asyncpg.Connection = Depends(get_db)
):
    """Request password reset email"""
    # Find user by email
    user = await db.fetchrow(
        "SELECT id, first_name FROM users WHERE email = $1",
        password_reset.email
    )
    
    if user:
        # Generate reset token
        reset_token = secrets.token_urlsafe(32)
        
        # Store token in Redis with 1 hour expiry
        if redis_client:
            await redis_client.setex(
                f"password_reset:{reset_token}",
                3600,
                str(user['id'])
            )
        
        # Send reset email
        background_tasks.add_task(
            send_password_reset_email,
            password_reset.email,
            user['first_name'],
            reset_token
        )
    
    # Always return success to avoid email enumeration
    return {"message": "If the email exists, a reset link has been sent"}

@app.post("/users/reset-password/confirm")
async def confirm_password_reset(
    reset_confirm: PasswordResetConfirm,
    db: asyncpg.Connection = Depends(get_db)
):
    """Confirm password reset with token"""
    # Verify token
    if not redis_client:
        raise HTTPException(status_code=503, detail="Service temporarily unavailable")
    
    user_id = await redis_client.get(f"password_reset:{reset_confirm.token}")
    if not user_id:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    
    # Hash new password
    password_hash = bcrypt.hashpw(reset_confirm.new_password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    
    # Update password
    await db.execute(
        "UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2",
        password_hash, user_id
    )
    
    # Delete reset token
    await redis_client.delete(f"password_reset:{reset_confirm.token}")
    
    # Revoke all sessions
    await revoke_user_sessions(user_id, db)
    
    return {"message": "Password reset successfully"}

# Email/Phone verification
@app.post("/users/verify-email")
async def verify_email(
    verification: EmailVerification,
    db: asyncpg.Connection = Depends(get_db)
):
    """Verify email address"""
    # TODO: Implement email verification
    # 1. Check verification code in Redis
    # 2. Update email_verified flag
    # 3. Clear verification code
    
    return {"message": "Email verified successfully"}

@app.post("/users/verify-phone")
async def verify_phone(
    verification: PhoneVerification,
    db: asyncpg.Connection = Depends(get_db)
):
    """Verify phone number"""
    # TODO: Implement phone verification
    # 1. Check verification code in Redis
    # 2. Update phone_verified flag
    # 3. Clear verification code
    
    return {"message": "Phone verified successfully"}

# Avatar upload
@app.post("/users/avatar")
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Upload user avatar"""
    user_id = current_user['id']
    
    # Validate file type
    if not file.content_type.startswith('image/'):
        raise HTTPException(status_code=400, detail="Only image files are allowed")
    
    # Validate file size (max 5MB)
    if file.size > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File size must be less than 5MB")
    
    # Generate unique filename
    file_extension = file.filename.split('.')[-1]
    filename = f"{user_id}_{secrets.token_urlsafe(16)}.{file_extension}"
    filepath = f"{UPLOAD_DIR}/avatars/{filename}"
    
    # Save file
    async with aiofiles.open(filepath, 'wb') as f:
        content = await file.read()
        await f.write(content)
    
    # Update user avatar URL
    avatar_url = f"/uploads/avatars/{filename}"
    await db.execute(
        "UPDATE users SET avatar_url = $1, updated_at = NOW() WHERE id = $2",
        avatar_url, user_id
    )
    
    # Clear cache
    await invalidate_user_cache(user_id)
    
    return {"avatar_url": avatar_url}

# User preferences
@app.get("/users/me/preferences", response_model=UserPreferences)
async def get_user_preferences(
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get current user's preferences"""
    user_id = current_user['id']
    
    # Get preferences from database or return defaults
    # TODO: Implement preferences storage
    
    return UserPreferences()

@app.put("/users/me/preferences", response_model=UserPreferences)
async def update_user_preferences(
    preferences: UserPreferences,
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Update current user's preferences"""
    user_id = current_user['id']
    
    # TODO: Update preferences in database
    # Store as JSONB in users.metadata or separate table
    
    return preferences

# Notification settings
@app.get("/users/me/notifications", response_model=NotificationSettings)
async def get_notification_settings(
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get current user's notification settings"""
    user_id = current_user['id']
    
    # TODO: Get notification settings from database
    
    return NotificationSettings()

@app.put("/users/me/notifications", response_model=NotificationSettings)
async def update_notification_settings(
    settings: NotificationSettings,
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Update current user's notification settings"""
    user_id = current_user['id']
    
    # TODO: Update notification settings in database
    
    return settings

# Client profile management
@app.get("/users/me/client-profile", response_model=ClientProfile)
async def get_client_profile(
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get current user's client profile"""
    if current_user['role'] != UserRole.CLIENT:
        raise HTTPException(status_code=403, detail="Only clients have client profiles")
    
    profile = await db.fetchrow(
        "SELECT * FROM clients WHERE user_id = $1",
        current_user['id']
    )
    
    if not profile:
        # Create profile if doesn't exist
        profile = await create_client_profile(current_user['id'], current_user.get('tenant_id'), db)
    
    return dict(profile)

@app.put("/users/me/client-profile", response_model=ClientProfile)
async def update_client_profile(
    profile: ClientProfile,
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Update current user's client profile"""
    if current_user['role'] != UserRole.CLIENT:
        raise HTTPException(status_code=403, detail="Only clients have client profiles")
    
    # TODO: Update client profile
    
    return profile

# Master profile management (if user is a master)
@app.get("/users/me/master-profile", response_model=MasterProfile)
async def get_master_profile(
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Get current user's master profile"""
    if current_user['role'] != UserRole.MASTER:
        raise HTTPException(status_code=403, detail="Only masters have master profiles")
    
    profile = await db.fetchrow(
        "SELECT * FROM masters WHERE user_id = $1",
        current_user['id']
    )
    
    if not profile:
        raise HTTPException(status_code=404, detail="Master profile not found")
    
    return dict(profile)

# Bulk operations
@app.post("/users/bulk-import")
async def bulk_import_users(
    import_data: BulkUserImport,
    background_tasks: BackgroundTasks,
    current_user: Dict = Depends(get_current_user),
    db: asyncpg.Connection = Depends(get_db)
):
    """Bulk import users (Admin only)"""
    # Check admin permission
    if current_user['role'] not in ['super_admin', 'owner']:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    imported = []
    failed = []
    
    for user_data in import_data.users:
        try:
            # Auto-generate password if requested
            if import_data.auto_generate_passwords:
                user_data.password = secrets.token_urlsafe(12)
            
            # Create user
            # TODO: Implement bulk user creation
            
            imported.append(user_data.email)
            
            if import_data.send_welcome_email:
                background_tasks.add_task(
                    send_welcome_email,
                    user_data.email,
                    user_data.first_name
                )
        except Exception as e:
            failed.append({
                "email": user_data.email,
                "error": str(e)
            })
    
    return {
        "imported": len(imported),
        "failed": len(failed),
        "details": {
            "imported": imported,
            "failed": failed
        }
    }

# Helper functions
async def get_user_by_id(user_id: str, db: asyncpg.Connection) -> Optional[Dict]:
    """Get user by ID from cache or database"""
    # Try cache first
    if redis_client:
        cached = await redis_client.get(f"user:{user_id}")
        if cached:
            return json.loads(cached)
    
    # Get from database
    row = await db.fetchrow(
        "SELECT * FROM users WHERE id = $1",
        user_id
    )
    
    if row:
        user = dict(row)
        # Cache for 5 minutes
        if redis_client:
            await redis_client.setex(
                f"user:{user_id}",
                300,
                json.dumps(user, default=str)
            )
        return user
    
    return None

async def get_user_profile(user_id: str, db: asyncpg.Connection) -> Dict:
    """Get complete user profile with metadata"""
    user = await get_user_by_id(user_id, db)
    if not user:
        return None
    
    # TODO: Add preferences, notification settings, etc.
    user['preferences'] = {}
    user['notification_settings'] = {}
    
    return user

async def create_client_profile(user_id: str, tenant_id: Optional[str], db: asyncpg.Connection) -> Dict:
    """Create client profile for new client user"""
    query = """
        INSERT INTO clients (id, user_id, tenant_id)
        VALUES (gen_random_uuid(), $1, $2)
        RETURNING *
    """
    
    row = await db.fetchrow(query, user_id, tenant_id)
    return dict(row)

async def invalidate_user_cache(user_id: str):
    """Invalidate user cache entries"""
    if redis_client:
        await redis_client.delete(f"user:{user_id}")

async def revoke_user_sessions(user_id: str, db: asyncpg.Connection):
    """Revoke all user sessions"""
    await db.execute(
        "DELETE FROM sessions WHERE user_id = $1",
        user_id
    )

async def send_welcome_email(email: str, first_name: str):
    """Send welcome email to new user"""
    # TODO: Integrate with notification service
    logger.info(f"Would send welcome email to {email}")

async def send_verification_email(email: str, user_id: str):
    """Send email verification link"""
    # Generate verification code
    verification_code = secrets.token_urlsafe(32)
    
    # Store in Redis with 24 hour expiry
    if redis_client:
        await redis_client.setex(
            f"email_verification:{verification_code}",
            86400,
            user_id
        )
    
    # TODO: Send email via notification service
    logger.info(f"Would send verification email to {email}")

async def send_password_reset_email(email: str, first_name: str, reset_token: str):
    """Send password reset email"""
    # TODO: Integrate with notification service
    reset_link = f"https://platform.jazyl.tech/reset-password?token={reset_token}"
    logger.info(f"Would send password reset email to {email} with link: {reset_link}")

# Main entry point
if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=PORT,
        reload=False,
        log_level="info"
    )