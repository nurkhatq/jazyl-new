"""
Theme customization router for the customization service
"""
from fastapi import APIRouter, HTTPException, Depends, status
from typing import List, Optional
from pydantic import BaseModel
import uuid
from datetime import datetime

router = APIRouter(prefix="/api/v1/themes", tags=["themes"])

# Pydantic models
class TenantTheme(BaseModel):
    id: Optional[str] = None
    tenant_id: str
    primary_color: str = "#3b82f6"
    secondary_color: str = "#64748b"
    accent_color: str = "#f59e0b"
    background_color: str = "#ffffff"
    text_color: str = "#1f2937"
    font_family: str = "Inter"
    border_radius: str = "8px"
    custom_css: Optional[str] = None
    layout_template: str = "modern"
    header_layout: str = "centered"
    booking_layout: str = "grid"
    show_master_ratings: bool = True
    show_service_duration: bool = True
    show_price_range: bool = True
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class ThemeUpdate(BaseModel):
    primary_color: Optional[str] = None
    secondary_color: Optional[str] = None
    accent_color: Optional[str] = None
    background_color: Optional[str] = None
    text_color: Optional[str] = None
    font_family: Optional[str] = None
    border_radius: Optional[str] = None
    custom_css: Optional[str] = None
    layout_template: Optional[str] = None
    header_layout: Optional[str] = None
    booking_layout: Optional[str] = None
    show_master_ratings: Optional[bool] = None
    show_service_duration: Optional[bool] = None
    show_price_range: Optional[bool] = None

# Mock data storage (in real app, this would be database)
themes_db = {}

@router.get("/tenant/{tenant_id}", response_model=TenantTheme)
async def get_tenant_theme(tenant_id: str):
    """Get theme for a specific tenant"""
    if tenant_id not in themes_db:
        # Return default theme
        default_theme = TenantTheme(
            id=str(uuid.uuid4()),
            tenant_id=tenant_id,
            created_at=datetime.now(),
            updated_at=datetime.now()
        )
        themes_db[tenant_id] = default_theme
        return default_theme
    
    return themes_db[tenant_id]

@router.put("/tenant/{tenant_id}", response_model=TenantTheme)
async def update_tenant_theme(tenant_id: str, theme_update: ThemeUpdate):
    """Update theme for a specific tenant"""
    if tenant_id not in themes_db:
        # Create new theme
        theme = TenantTheme(
            id=str(uuid.uuid4()),
            tenant_id=tenant_id,
            created_at=datetime.now(),
            updated_at=datetime.now()
        )
        themes_db[tenant_id] = theme
    
    theme = themes_db[tenant_id]
    
    # Update fields that are provided
    update_data = theme_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(theme, field, value)
    
    theme.updated_at = datetime.now()
    
    return theme

@router.post("/tenant/{tenant_id}/reset", response_model=TenantTheme)
async def reset_tenant_theme(tenant_id: str):
    """Reset theme to default values"""
    default_theme = TenantTheme(
        id=str(uuid.uuid4()),
        tenant_id=tenant_id,
        created_at=datetime.now(),
        updated_at=datetime.now()
    )
    themes_db[tenant_id] = default_theme
    
    return default_theme

@router.get("/tenant/{tenant_id}/preview")
async def preview_theme(tenant_id: str):
    """Generate CSS for theme preview"""
    theme = await get_tenant_theme(tenant_id)
    
    css = f"""
    :root {{
        --primary: {theme.primary_color};
        --secondary: {theme.secondary_color};
        --accent: {theme.accent_color};
        --background: {theme.background_color};
        --text: {theme.text_color};
        --border-radius: {theme.border_radius};
        --font-family: {theme.font_family};
    }}
    
    .theme-preview {{
        font-family: var(--font-family);
        background-color: var(--background);
        color: var(--text);
        border-radius: var(--border-radius);
        padding: 1rem;
    }}
    
    .theme-preview .btn-primary {{
        background-color: var(--primary);
        border-radius: var(--border-radius);
    }}
    
    .theme-preview .btn-secondary {{
        background-color: var(--secondary);
        border-radius: var(--border-radius);
    }}
    
    .theme-preview .accent {{
        color: var(--accent);
    }}
    """
    
    if theme.custom_css:
        css += f"\n/* Custom CSS */\n{theme.custom_css}"
    
    return {"css": css}

@router.get("/templates")
async def get_layout_templates():
    """Get available layout templates"""
    templates = {
        "modern": {
            "name": "Modern",
            "description": "Clean and contemporary design",
            "features": ["Grid layout", "Card-based components", "Minimal styling"]
        },
        "classic": {
            "name": "Classic",
            "description": "Traditional and professional look",
            "features": ["List layout", "Form-based components", "Conservative styling"]
        },
        "minimal": {
            "name": "Minimal",
            "description": "Ultra-clean and focused design",
            "features": ["Simple layout", "Text-focused", "Minimal colors"]
        }
    }
    
    return {"templates": templates}

@router.get("/fonts")
async def get_available_fonts():
    """Get available font families"""
    fonts = [
        {"name": "Inter", "display": "Inter", "category": "Sans-serif"},
        {"name": "Roboto", "display": "Roboto", "category": "Sans-serif"},
        {"name": "Open Sans", "display": "Open Sans", "category": "Sans-serif"},
        {"name": "Poppins", "display": "Poppins", "category": "Sans-serif"},
        {"name": "Montserrat", "display": "Montserrat", "category": "Sans-serif"},
        {"name": "Lato", "display": "Lato", "category": "Sans-serif"},
        {"name": "Source Sans Pro", "display": "Source Sans Pro", "category": "Sans-serif"},
    ]
    
    return {"fonts": fonts}

@router.get("/colors/palettes")
async def get_color_palettes():
    """Get predefined color palettes"""
    palettes = {
        "blue": {
            "name": "Ocean Blue",
            "primary": "#3b82f6",
            "secondary": "#64748b",
            "accent": "#06b6d4"
        },
        "purple": {
            "name": "Royal Purple",
            "primary": "#8b5cf6",
            "secondary": "#6b7280",
            "accent": "#ec4899"
        },
        "green": {
            "name": "Forest Green",
            "primary": "#10b981",
            "secondary": "#6b7280",
            "accent": "#f59e0b"
        },
        "red": {
            "name": "Cherry Red",
            "primary": "#ef4444",
            "secondary": "#6b7280",
            "accent": "#f97316"
        },
        "pink": {
            "name": "Rose Pink",
            "primary": "#ec4899",
            "secondary": "#6b7280",
            "accent": "#8b5cf6"
        }
    }
    
    return {"palettes": palettes}
