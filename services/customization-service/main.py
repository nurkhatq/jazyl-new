# services/customization-service/main.py
from fastapi import FastAPI, HTTPException, Depends, Query, status, BackgroundTasks, Body
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, HTMLResponse
from pydantic import BaseModel, Field, UUID4, HttpUrl, validator
from typing import List, Optional, Dict, Any
from datetime import datetime
from enum import Enum
import os
import asyncpg
import redis.asyncio as redis
import uvicorn
from contextlib import asynccontextmanager
import logging
import json
import colorsys
import re

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Environment variables
DATABASE_URL = os.getenv("DATABASE_URL")
REDIS_URL = os.getenv("REDIS_URL")
PORT = int(os.getenv("PORT", 8008))

# Enums
class LayoutTemplate(str, Enum):
    MODERN = "modern"
    CLASSIC = "classic"
    MINIMAL = "minimal"
    BOLD = "bold"
    ELEGANT = "elegant"

class HeaderLayout(str, Enum):
    CENTERED = "centered"
    LEFT_ALIGNED = "left_aligned"
    RIGHT_ALIGNED = "right_aligned"
    SPLIT = "split"
    STACKED = "stacked"

class BookingLayout(str, Enum):
    CARD = "card"
    LIST = "list"
    GRID = "grid"
    TIMELINE = "timeline"
    CALENDAR = "calendar"

class ColorScheme(str, Enum):
    LIGHT = "light"
    DARK = "dark"
    AUTO = "auto"

class FontFamily(str, Enum):
    INTER = "Inter"
    ROBOTO = "Roboto"
    OPEN_SANS = "Open Sans"
    LATO = "Lato"
    MONTSERRAT = "Montserrat"
    POPPINS = "Poppins"
    PLAYFAIR = "Playfair Display"
    MERRIWEATHER = "Merriweather"

# Pydantic Models
class ColorPalette(BaseModel):
    primary: str = Field("#3B82F6", regex=r'^#[0-9A-Fa-f]{6}$')
    secondary: str = Field("#10B981", regex=r'^#[0-9A-Fa-f]{6}$')
    accent: str = Field("#F59E0B", regex=r'^#[0-9A-Fa-f]{6}$')
    background: str = Field("#FFFFFF", regex=r'^#[0-9A-Fa-f]{6}$')
    surface: str = Field("#F9FAFB", regex=r'^#[0-9A-Fa-f]{6}$')
    text: str = Field("#1F2937", regex=r'^#[0-9A-Fa-f]{6}$')
    text_secondary: str = Field("#6B7280", regex=r'^#[0-9A-Fa-f]{6}$')
    error: str = Field("#EF4444", regex=r'^#[0-9A-Fa-f]{6}$')
    warning: str = Field("#F59E0B", regex=r'^#[0-9A-Fa-f]{6}$')
    success: str = Field("#10B981", regex=r'^#[0-9A-Fa-f]{6}$')
    info: str = Field("#3B82F6", regex=r'^#[0-9A-Fa-f]{6}$')
    
    @validator('*')
    def validate_color_format(cls, v):
        if not re.match(r'^#[0-9A-Fa-f]{6}$', v):
            raise ValueError('Color must be in hex format (#RRGGBB)')
        return v.upper()

class Typography(BaseModel):
    font_family: FontFamily = FontFamily.INTER
    font_size_base: int = Field(16, ge=12, le=20)
    font_size_scale: float = Field(1.25, ge=1.1, le=1.5)
    line_height_base: float = Field(1.5, ge=1.2, le=2.0)
    heading_font_family: Optional[FontFamily] = None
    heading_font_weight: int = Field(700, ge=100, le=900)
    body_font_weight: int = Field(400, ge=100, le=900)

class Spacing(BaseModel):
    base_unit: int = Field(4, ge=2, le=8)
    scale_factor: float = Field(1.5, ge=1.2, le=2.0)
    container_padding: str = Field("1rem", regex=r'^\d+(\.\d+)?(px|rem|em)$')
    section_spacing: str = Field("2rem", regex=r'^\d+(\.\d+)?(px|rem|em)$')

class BordersAndShadows(BaseModel):
    border_radius: str = Field("8px", regex=r'^\d+(px|rem|em)$')
    border_width: str = Field("1px", regex=r'^\d+(px|rem|em)$')
    border_style: str = Field("solid", regex=r'^(solid|dashed|dotted|none)$')
    box_shadow_sm: str = "0 1px 2px 0 rgba(0, 0, 0, 0.05)"
    box_shadow_md: str = "0 4px 6px -1px rgba(0, 0, 0, 0.1)"
    box_shadow_lg: str = "0 10px 15px -3px rgba(0, 0, 0, 0.1)"
    box_shadow_xl: str = "0 20px 25px -5px rgba(0, 0, 0, 0.1)"

class Animations(BaseModel):
    enable_animations: bool = True
    transition_duration: str = Field("200ms", regex=r'^\d+(ms|s)$')
    transition_timing: str = Field("ease-in-out", regex=r'^(ease|ease-in|ease-out|ease-in-out|linear)$')
    hover_scale: float = Field(1.02, ge=1.0, le=1.1)
    hover_brightness: float = Field(1.1, ge=0.9, le=1.2)

class Components(BaseModel):
    button_style: str = Field("rounded", regex=r'^(rounded|square|pill)$')
    card_style: str = Field("elevated", regex=r'^(elevated|outlined|flat)$')
    input_style: str = Field("outlined", regex=r'^(outlined|filled|underlined)$')
    avatar_style: str = Field("circle", regex=r'^(circle|square|rounded)$')
    chip_style: str = Field("rounded", regex=r'^(rounded|square)$')

class ThemeBase(BaseModel):
    name: str = Field(..., min_length=3, max_length=100)
    description: Optional[str] = None
    layout_template: LayoutTemplate = LayoutTemplate.MODERN
    header_layout: HeaderLayout = HeaderLayout.CENTERED
    booking_layout: BookingLayout = BookingLayout.CARD
    color_scheme: ColorScheme = ColorScheme.LIGHT
    colors: ColorPalette
    typography: Typography
    spacing: Spacing
    borders_shadows: BordersAndShadows
    animations: Animations
    components: Components
    custom_css: Optional[str] = Field(None, max_length=10000)
    custom_javascript: Optional[str] = Field(None, max_length=5000)
    is_active: bool = True

class ThemeCreate(ThemeBase):
    tenant_id: UUID4

class ThemeUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    layout_template: Optional[LayoutTemplate] = None
    header_layout: Optional[HeaderLayout] = None
    booking_layout: Optional[BookingLayout] = None
    color_scheme: Optional[ColorScheme] = None
    colors: Optional[ColorPalette] = None
    typography: Optional[Typography] = None
    spacing: Optional[Spacing] = None
    borders_shadows: Optional[BordersAndShadows] = None
    animations: Optional[Animations] = None
    components: Optional[Components] = None
    custom_css: Optional[str] = None
    custom_javascript: Optional[str] = None
    is_active: Optional[bool] = None

class ThemeResponse(ThemeBase):
    id: UUID4
    tenant_id: UUID4
    created_by: Optional[UUID4]
    created_at: datetime
    updated_at: datetime

class DisplaySettings(BaseModel):
    show_master_ratings: bool = True
    show_service_duration: bool = True
    show_price_range: bool = True
    show_master_portfolio: bool = True
    show_service_categories: bool = True
    show_availability_calendar: bool = True
    show_booking_steps: bool = True
    show_social_links: bool = True
    show_working_hours: bool = True
    show_address_map: bool = False
    enable_reviews: bool = True
    enable_online_payments: bool = True
    enable_guest_booking: bool = False

class SEOSettings(BaseModel):
    meta_title: str = Field(..., max_length=60)
    meta_description: str = Field(..., max_length=160)
    meta_keywords: List[str] = Field(default_factory=list, max_items=10)
    og_title: Optional[str] = Field(None, max_length=60)
    og_description: Optional[str] = Field(None, max_length=160)
    og_image: Optional[HttpUrl] = None
    twitter_card: str = Field("summary", regex=r'^(summary|summary_large_image|app|player)$')
    twitter_handle: Optional[str] = None
    custom_meta_tags: List[Dict[str, str]] = Field(default_factory=list)
    robots_txt: str = "User-agent: *\nAllow: /"
    sitemap_enabled: bool = True

class BrandingSettings(BaseModel):
    logo_url: Optional[HttpUrl] = None
    logo_dark_url: Optional[HttpUrl] = None
    favicon_url: Optional[HttpUrl] = None
    apple_touch_icon_url: Optional[HttpUrl] = None
    brand_name: str
    tagline: Optional[str] = None
    watermark_enabled: bool = False
    watermark_text: Optional[str] = None
    watermark_position: str = Field("bottom-right", regex=r'^(top-left|top-right|bottom-left|bottom-right|center)$')

class WidgetSettings(BaseModel):
    booking_widget_enabled: bool = True
    booking_widget_position: str = Field("bottom-right", regex=r'^(top-left|top-right|bottom-left|bottom-right)$')
    booking_widget_color: str = Field("#3B82F6", regex=r'^#[0-9A-Fa-f]{6}$')
    chat_widget_enabled: bool = False
    chat_widget_provider: Optional[str] = None
    chat_widget_config: Optional[Dict[str, Any]] = None
    analytics_enabled: bool = True
    analytics_provider: str = Field("internal", regex=r'^(internal|google|yandex|facebook)$')
    analytics_config: Optional[Dict[str, Any]] = None

class ThemePreset(BaseModel):
    name: str
    description: str
    thumbnail_url: Optional[HttpUrl]
    category: str = Field(..., regex=r'^(modern|classic|minimal|bold|elegant|professional)$')
    colors: ColorPalette
    typography: Typography
    layout_template: LayoutTemplate
    is_premium: bool = False

class CustomizationExport(BaseModel):
    theme: ThemeResponse
    display_settings: DisplaySettings
    seo_settings: SEOSettings
    branding_settings: BrandingSettings
    widget_settings: WidgetSettings
    exported_at: datetime
    version: str = "1.0.0"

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
    title="Customization Service",
    description="Theme customization and branding management",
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
        "service": "customization-service",
        "timestamp": datetime.utcnow().isoformat()
    }

# Theme CRUD endpoints
@app.post("/themes", response_model=ThemeResponse)
async def create_theme(
    theme: ThemeCreate,
    db: asyncpg.Connection = Depends(get_db)
):
    """Create a new theme for a tenant"""
    # TODO: Implement business logic
    # 1. Check permissions (owner only)
    # 2. Validate theme settings
    # 3. Create theme record
    # 4. Generate CSS from theme settings
    # 5. Clear cache
    pass

@app.get("/themes/{tenant_id}", response_model=ThemeResponse)
async def get_tenant_theme(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get active theme for a tenant"""
    # Try cache first
    if redis_client:
        cached = await redis_client.get(f"theme:{tenant_id}")
        if cached:
            return json.loads(cached)
    
    # Get from database
    query = """
        SELECT * FROM tenant_themes
        WHERE tenant_id = $1 AND is_active = true
        ORDER BY updated_at DESC
        LIMIT 1
    """
    
    row = await db.fetchrow(query, tenant_id)
    if not row:
        # Return default theme
        return generate_default_theme(tenant_id)
    
    theme = dict(row)
    
    # Parse JSON fields
    for field in ['colors', 'typography', 'spacing', 'borders_shadows', 'animations', 'components']:
        if theme.get(field):
            theme[field] = json.loads(theme[field]) if isinstance(theme[field], str) else theme[field]
    
    # Cache for 10 minutes
    if redis_client:
        await redis_client.setex(
            f"theme:{tenant_id}",
            600,
            json.dumps(theme, default=str)
        )
    
    return theme

@app.put("/themes/{theme_id}", response_model=ThemeResponse)
async def update_theme(
    theme_id: UUID4,
    theme_update: ThemeUpdate,
    db: asyncpg.Connection = Depends(get_db)
):
    """Update theme settings"""
    # TODO: Implement business logic
    # 1. Check permissions
    # 2. Update theme
    # 3. Regenerate CSS
    # 4. Clear cache
    pass

@app.delete("/themes/{theme_id}")
async def delete_theme(
    theme_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Delete a theme"""
    # TODO: Implement business logic
    # 1. Check permissions
    # 2. Check if it's the active theme
    # 3. Delete or deactivate
    pass

@app.post("/themes/{theme_id}/activate")
async def activate_theme(
    theme_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Activate a theme for the tenant"""
    # TODO: Implement business logic
    # 1. Check permissions
    # 2. Deactivate current theme
    # 3. Activate new theme
    # 4. Clear cache
    pass

@app.post("/themes/{theme_id}/duplicate")
async def duplicate_theme(
    theme_id: UUID4,
    new_name: str = Body(...),
    db: asyncpg.Connection = Depends(get_db)
):
    """Duplicate an existing theme"""
    # TODO: Implement theme duplication
    pass

# Theme presets
@app.get("/themes/presets", response_model=List[ThemePreset])
async def get_theme_presets(
    category: Optional[str] = Query(None),
    is_premium: Optional[bool] = Query(None)
):
    """Get available theme presets"""
    presets = get_available_presets()
    
    if category:
        presets = [p for p in presets if p['category'] == category]
    
    if is_premium is not None:
        presets = [p for p in presets if p['is_premium'] == is_premium]
    
    return presets

@app.post("/themes/from-preset")
async def create_from_preset(
    tenant_id: UUID4,
    preset_name: str,
    db: asyncpg.Connection = Depends(get_db)
):
    """Create a theme from a preset"""
    # TODO: Implement theme creation from preset
    # 1. Get preset
    # 2. Create theme with preset settings
    # 3. Allow customization
    pass

# CSS generation
@app.get("/themes/{theme_id}/css", response_class=HTMLResponse)
async def get_theme_css(
    theme_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Generate CSS from theme settings"""
    # Get theme
    theme = await get_theme_by_id(theme_id, db)
    if not theme:
        raise HTTPException(status_code=404, detail="Theme not found")
    
    # Generate CSS
    css = generate_css_from_theme(theme)
    
    return HTMLResponse(content=css, media_type="text/css")

@app.post("/themes/preview")
async def preview_theme(
    theme_settings: ThemeBase
):
    """Preview theme without saving"""
    # Generate CSS for preview
    css = generate_css_from_theme(theme_settings.dict())
    
    # Generate preview HTML
    preview_html = generate_preview_html(theme_settings.dict(), css)
    
    return {
        "css": css,
        "preview_url": f"/themes/preview/{generate_preview_id()}",
        "expires_in": 3600
    }

# Display settings
@app.get("/tenants/{tenant_id}/display-settings", response_model=DisplaySettings)
async def get_display_settings(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get display settings for a tenant"""
    # TODO: Get display settings from database
    return DisplaySettings()

@app.put("/tenants/{tenant_id}/display-settings", response_model=DisplaySettings)
async def update_display_settings(
    tenant_id: UUID4,
    settings: DisplaySettings,
    db: asyncpg.Connection = Depends(get_db)
):
    """Update display settings"""
    # TODO: Update display settings
    # 1. Check permissions
    # 2. Update settings
    # 3. Clear cache
    return settings

# SEO settings
@app.get("/tenants/{tenant_id}/seo", response_model=SEOSettings)
async def get_seo_settings(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get SEO settings for a tenant"""
    # TODO: Get SEO settings
    return SEOSettings(
        meta_title="Default Title",
        meta_description="Default Description"
    )

@app.put("/tenants/{tenant_id}/seo", response_model=SEOSettings)
async def update_seo_settings(
    tenant_id: UUID4,
    settings: SEOSettings,
    db: asyncpg.Connection = Depends(get_db)
):
    """Update SEO settings"""
    # TODO: Update SEO settings
    # 1. Check permissions
    # 2. Validate settings
    # 3. Update database
    # 4. Generate sitemap if enabled
    return settings

@app.get("/tenants/{tenant_id}/sitemap.xml")
async def get_sitemap(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Generate sitemap for tenant"""
    # TODO: Generate sitemap
    sitemap = generate_sitemap(tenant_id)
    return HTMLResponse(content=sitemap, media_type="application/xml")

# Branding settings
@app.get("/tenants/{tenant_id}/branding", response_model=BrandingSettings)
async def get_branding_settings(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get branding settings for a tenant"""
    # TODO: Get branding settings
    return BrandingSettings(brand_name="Default Brand")

@app.put("/tenants/{tenant_id}/branding", response_model=BrandingSettings)
async def update_branding_settings(
    tenant_id: UUID4,
    settings: BrandingSettings,
    db: asyncpg.Connection = Depends(get_db)
):
    """Update branding settings"""
    # TODO: Update branding settings
    return settings

# Widget settings
@app.get("/tenants/{tenant_id}/widgets", response_model=WidgetSettings)
async def get_widget_settings(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Get widget settings for a tenant"""
    # TODO: Get widget settings
    return WidgetSettings()

@app.put("/tenants/{tenant_id}/widgets", response_model=WidgetSettings)
async def update_widget_settings(
    tenant_id: UUID4,
    settings: WidgetSettings,
    db: asyncpg.Connection = Depends(get_db)
):
    """Update widget settings"""
    # TODO: Update widget settings
    return settings

@app.get("/tenants/{tenant_id}/booking-widget.js")
async def get_booking_widget_script(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Generate booking widget JavaScript"""
    widget_settings = await get_widget_settings(tenant_id, db)
    script = generate_booking_widget_script(tenant_id, widget_settings)
    
    return HTMLResponse(content=script, media_type="application/javascript")

# Import/Export
@app.get("/tenants/{tenant_id}/customization/export", response_model=CustomizationExport)
async def export_customization(
    tenant_id: UUID4,
    db: asyncpg.Connection = Depends(get_db)
):
    """Export all customization settings"""
    # TODO: Export all customization settings
    # 1. Get theme
    # 2. Get display settings
    # 3. Get SEO settings
    # 4. Get branding settings
    # 5. Get widget settings
    # 6. Package as export
    pass

@app.post("/tenants/{tenant_id}/customization/import")
async def import_customization(
    tenant_id: UUID4,
    import_data: CustomizationExport,
    db: asyncpg.Connection = Depends(get_db)
):
    """Import customization settings"""
    # TODO: Import customization settings
    # 1. Validate import data
    # 2. Create/update theme
    # 3. Update display settings
    # 4. Update SEO settings
    # 5. Update branding settings
    # 6. Update widget settings
    pass

# Helper functions

def generate_default_theme(tenant_id: str) -> Dict:
    """Generate default theme for a tenant"""
    return {
        "id": "default",
        "tenant_id": tenant_id,
        "name": "Default Theme",
        "layout_template": "modern",
        "header_layout": "centered",
        "booking_layout": "card",
        "color_scheme": "light",
        "colors": ColorPalette().dict(),
        "typography": Typography().dict(),
        "spacing": Spacing().dict(),
        "borders_shadows": BordersAndShadows().dict(),
        "animations": Animations().dict(),
        "components": Components().dict(),
        "is_active": True,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }

def generate_css_from_theme(theme: Dict) -> str:
    """Generate CSS from theme settings"""
    colors = theme.get('colors', {})
    typography = theme.get('typography', {})
    spacing = theme.get('spacing', {})
    borders = theme.get('borders_shadows', {})
    animations = theme.get('animations', {})
    
    css = f"""
    :root {{
        /* Colors */
        --color-primary: {colors.get('primary', '#3B82F6')};
        --color-secondary: {colors.get('secondary', '#10B981')};
        --color-accent: {colors.get('accent', '#F59E0B')};
        --color-background: {colors.get('background', '#FFFFFF')};
        --color-surface: {colors.get('surface', '#F9FAFB')};
        --color-text: {colors.get('text', '#1F2937')};
        --color-text-secondary: {colors.get('text_secondary', '#6B7280')};
        --color-error: {colors.get('error', '#EF4444')};
        --color-warning: {colors.get('warning', '#F59E0B')};
        --color-success: {colors.get('success', '#10B981')};
        --color-info: {colors.get('info', '#3B82F6')};
        
        /* Typography */
        --font-family: '{typography.get('font_family', 'Inter')}', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        --font-size-base: {typography.get('font_size_base', 16)}px;
        --line-height-base: {typography.get('line_height_base', 1.5)};
        --heading-font-weight: {typography.get('heading_font_weight', 700)};
        --body-font-weight: {typography.get('body_font_weight', 400)};
        
        /* Spacing */
        --spacing-unit: {spacing.get('base_unit', 4)}px;
        --container-padding: {spacing.get('container_padding', '1rem')};
        --section-spacing: {spacing.get('section_spacing', '2rem')};
        
        /* Borders & Shadows */
        --border-radius: {borders.get('border_radius', '8px')};
        --border-width: {borders.get('border_width', '1px')};
        --box-shadow-sm: {borders.get('box_shadow_sm', '0 1px 2px 0 rgba(0, 0, 0, 0.05)')};
        --box-shadow-md: {borders.get('box_shadow_md', '0 4px 6px -1px rgba(0, 0, 0, 0.1)')};
        --box-shadow-lg: {borders.get('box_shadow_lg', '0 10px 15px -3px rgba(0, 0, 0, 0.1)')};
        
        /* Animations */
        --transition-duration: {animations.get('transition_duration', '200ms')};
        --transition-timing: {animations.get('transition_timing', 'ease-in-out')};
    }}
    
    * {{
        font-family: var(--font-family);
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
    }}
    
    body {{
        margin: 0;
        padding: 0;
        font-size: var(--font-size-base);
        line-height: var(--line-height-base);
        font-weight: var(--body-font-weight);
        color: var(--color-text);
        background-color: var(--color-background);
    }}
    
    h1, h2, h3, h4, h5, h6 {{
        font-weight: var(--heading-font-weight);
        line-height: 1.2;
        color: var(--color-text);
    }}
    
    a {{
        color: var(--color-primary);
        text-decoration: none;
        transition: color var(--transition-duration) var(--transition-timing);
    }}
    
    a:hover {{
        color: var(--color-secondary);
    }}
    
    .btn {{
        display: inline-block;
        padding: 0.75rem 1.5rem;
        font-size: 1rem;
        font-weight: 500;
        text-align: center;
        border-radius: var(--border-radius);
        transition: all var(--transition-duration) var(--transition-timing);
        cursor: pointer;
        border: none;
    }}
    
    .btn-primary {{
        background-color: var(--color-primary);
        color: white;
    }}
    
    .btn-primary:hover {{
        filter: brightness({animations.get('hover_brightness', 1.1)});
        transform: scale({animations.get('hover_scale', 1.02)});
    }}
    
    .card {{
        background-color: var(--color-surface);
        border-radius: var(--border-radius);
        box-shadow: var(--box-shadow-md);
        padding: var(--container-padding);
        transition: all var(--transition-duration) var(--transition-timing);
    }}
    
    .card:hover {{
        box-shadow: var(--box-shadow-lg);
        transform: translateY(-2px);
    }}
    """
    
    # Add custom CSS if provided
    if theme.get('custom_css'):
        css += f"\n/* Custom CSS */\n{theme['custom_css']}"
    
    return css

def get_available_presets() -> List[Dict]:
    """Get list of available theme presets"""
    return [
        {
            "name": "Ocean Blue",
            "description": "Clean and professional with ocean-inspired colors",
            "category": "modern",
            "colors": {
                "primary": "#0EA5E9",
                "secondary": "#06B6D4",
                "accent": "#F59E0B",
                "background": "#FFFFFF",
                "surface": "#F0F9FF",
                "text": "#0C4A6E"
            },
            "is_premium": False
        },
        {
            "name": "Forest Green",
            "description": "Natural and calming with forest tones",
            "category": "elegant",
            "colors": {
                "primary": "#10B981",
                "secondary": "#059669",
                "accent": "#FCD34D",
                "background": "#FAFDF8",
                "surface": "#ECFDF5",
                "text": "#064E3B"
            },
            "is_premium": False
        },
        {
            "name": "Sunset Orange",
            "description": "Warm and energetic with sunset hues",
            "category": "bold",
            "colors": {
                "primary": "#F97316",
                "secondary": "#EA580C",
                "accent": "#A855F7",
                "background": "#FFFBF0",
                "surface": "#FFF7ED",
                "text": "#7C2D12"
            },
            "is_premium": True
        },
        {
            "name": "Midnight Dark",
            "description": "Sleek dark mode theme",
            "category": "modern",
            "colors": {
                "primary": "#6366F1",
                "secondary": "#8B5CF6",
                "accent": "#F59E0B",
                "background": "#111827",
                "surface": "#1F2937",
                "text": "#F9FAFB"
            },
            "is_premium": True
        }
    ]

async def get_theme_by_id(theme_id: str, db: asyncpg.Connection) -> Optional[Dict]:
    """Get theme by ID"""
    row = await db.fetchrow("SELECT * FROM tenant_themes WHERE id = $1", theme_id)
    if row:
        return dict(row)
    return None

def generate_preview_id() -> str:
    """Generate unique preview ID"""
    import secrets
    return secrets.token_urlsafe(16)

def generate_preview_html(theme: Dict, css: str) -> str:
    """Generate preview HTML for theme"""
    # TODO: Generate full preview HTML
    return f"""
    <!DOCTYPE html>
    <html>
    <head>
        <style>{css}</style>
    </head>
    <body>
        <div class="preview-container">
            <!-- Preview content -->
        </div>
    </body>
    </html>
    """

def generate_sitemap(tenant_id: str) -> str:
    """Generate sitemap XML for tenant"""
    # TODO: Generate actual sitemap
    return """<?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
        <url>
            <loc>https://example.jazyl.tech/</loc>
            <lastmod>2024-01-01</lastmod>
            <changefreq>daily</changefreq>
            <priority>1.0</priority>
        </url>
    </urlset>"""

def generate_booking_widget_script(tenant_id: str, settings: WidgetSettings) -> str:
    """Generate booking widget JavaScript"""
    return f"""
    (function() {{
        const config = {{
            tenantId: '{tenant_id}',
            position: '{settings.booking_widget_position}',
            color: '{settings.booking_widget_color}',
            apiUrl: 'https://api.jazyl.tech'
        }};
        
        // Widget implementation
        const JazylBookingWidget = {{
            init: function() {{
                // Create widget button
                const button = document.createElement('div');
                button.id = 'jazyl-booking-widget';
                button.style.cssText = `
                    position: fixed;
                    ${{config.position.replace('-', ': 20px; ')}}: 20px;
                    background-color: ${{config.color}};
                    color: white;
                    padding: 15px 25px;
                    border-radius: 50px;
                    cursor: pointer;
                    z-index: 9999;
                    box-shadow: 0 4px 6px rgba(0,0,0,0.1);
                    transition: all 0.3s ease;
                `;
                button.innerHTML = 'Book Now';
                button.onclick = this.open;
                document.body.appendChild(button);
            }},
            
            open: function() {{
                // Open booking modal
                window.open(`https://${{config.tenantId}}.jazyl.tech/book`, 'booking', 'width=600,height=800');
            }}
        }};
        
        // Initialize when DOM is ready
        if (document.readyState === 'loading') {{
            document.addEventListener('DOMContentLoaded', JazylBookingWidget.init);
        }} else {{
            JazylBookingWidget.init();
        }}
    }})();
    """

def validate_color_contrast(fg_color: str, bg_color: str) -> bool:
    """Validate color contrast for accessibility"""
    # TODO: Implement WCAG contrast ratio calculation
    return True

def generate_color_variations(base_color: str) -> Dict[str, str]:
    """Generate color variations (lighter/darker) from base color"""
    # Convert hex to RGB
    r = int(base_color[1:3], 16) / 255
    g = int(base_color[3:5], 16) / 255
    b = int(base_color[5:7], 16) / 255
    
    # Convert to HSL
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    
    variations = {}
    
    # Generate lighter versions
    for i in range(1, 4):
        new_l = min(1.0, l + (i * 0.1))
        new_rgb = colorsys.hls_to_rgb(h, new_l, s)
        variations[f"light_{i}00"] = '#{:02x}{:02x}{:02x}'.format(
            int(new_rgb[0] * 255),
            int(new_rgb[1] * 255),
            int(new_rgb[2] * 255)
        )
    
    # Generate darker versions
    for i in range(1, 4):
        new_l = max(0.0, l - (i * 0.1))
        new_rgb = colorsys.hls_to_rgb(h, new_l, s)
        variations[f"dark_{i}00"] = '#{:02x}{:02x}{:02x}'.format(
            int(new_rgb[0] * 255),
            int(new_rgb[1] * 255),
            int(new_rgb[2] * 255)
        )
    
    return variations

# Main entry point
if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=PORT,
        reload=False,
        log_level="info"
    )