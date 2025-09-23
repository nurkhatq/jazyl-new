"""
Theme models for the customization service
"""
from pydantic import BaseModel
from typing import Optional, Dict, Any
from datetime import datetime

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

class ColorPalette(BaseModel):
    name: str
    primary: str
    secondary: str
    accent: str

class LayoutTemplate(BaseModel):
    name: str
    description: str
    features: list[str]

class FontFamily(BaseModel):
    name: str
    display: str
    category: str
