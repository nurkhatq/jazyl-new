-- Seed data for tenant_themes table
INSERT INTO tenant_themes (id, tenant_id, primary_color, secondary_color, accent_color, background_color, text_color, font_family, border_radius, custom_css, layout_template, header_layout, booking_layout, show_master_ratings, show_service_duration, show_price_range, created_at, updated_at) VALUES
-- Salon Beauty theme
('d50e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', '#e91e63', '#f8bbd9', '#ff9800', '#ffffff', '#2c2c2c', 'Inter', '12px', 
'.custom-button { background: linear-gradient(45deg, #e91e63, #ff9800); }', 'modern', 'centered', 'grid', true, true, true, NOW(), NOW()),

-- Barbershop theme
('d50e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440002', '#2c3e50', '#95a5a6', '#e74c3c', '#ecf0f1', '#2c3e50', 'Roboto', '8px',
'.barbershop-header { background: linear-gradient(135deg, #2c3e50, #34495e); }', 'classic', 'left-aligned', 'list', true, false, true, NOW(), NOW()),

-- Dental Clinic theme
('d50e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440003', '#00bcd4', '#b2ebf2', '#4caf50', '#ffffff', '#212121', 'Open Sans', '6px',
'.clinic-card { border-left: 4px solid #00bcd4; }', 'minimal', 'centered', 'cards', true, true, true, NOW(), NOW()),

-- Wellness Spa theme
('d50e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440004', '#8e24aa', '#e1bee7', '#ff5722', '#fafafa', '#424242', 'Poppins', '16px',
'.spa-gradient { background: linear-gradient(135deg, #8e24aa, #ff5722); }', 'modern', 'centered', 'grid', true, true, false, NOW(), NOW()),

-- Nail Studio theme
('d50e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440005', '#ff4081', '#f8bbd9', '#ffc107', '#fff8e1', '#3e2723', 'Montserrat', '20px',
'.nail-art { box-shadow: 0 4px 8px rgba(255, 64, 129, 0.3); }', 'modern', 'right-aligned', 'cards', false, true, true, NOW(), NOW());
