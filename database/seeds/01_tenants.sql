-- Seed data for tenants table
INSERT INTO tenants (id, subdomain, name, description, logo_url, timezone, default_language, is_active, created_at, updated_at) VALUES
('550e8400-e29b-41d4-a716-446655440001', 'salon-beauty', 'Beauty Salon Almaty', 'Premium beauty salon offering comprehensive beauty services in Almaty', 'https://example.com/logos/salon-beauty.png', 'Asia/Almaty', 'kk', true, NOW(), NOW()),
('550e8400-e29b-41d4-a716-446655440002', 'barbershop-men', 'Men''s Barbershop', 'Traditional barbershop specializing in men''s grooming services', 'https://example.com/logos/barbershop-men.png', 'Asia/Almaty', 'ru', true, NOW(), NOW()),
('550e8400-e29b-41d4-a716-446655440003', 'clinic-dental', 'Dental Clinic', 'Modern dental clinic providing comprehensive oral care services', 'https://example.com/logos/clinic-dental.png', 'Asia/Almaty', 'en', true, NOW(), NOW()),
('550e8400-e29b-41d4-a716-446655440004', 'spa-wellness', 'Wellness Spa', 'Luxury spa offering relaxation and wellness treatments', 'https://example.com/logos/spa-wellness.png', 'Asia/Almaty', 'kk', true, NOW(), NOW()),
('550e8400-e29b-41d4-a716-446655440005', 'nail-studio', 'Nail Studio', 'Professional nail art and care studio', 'https://example.com/logos/nail-studio.png', 'Asia/Almaty', 'ru', true, NOW(), NOW());
