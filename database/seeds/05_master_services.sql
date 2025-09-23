-- Seed data for master_services table
INSERT INTO master_services (id, master_id, service_id, is_active, custom_price, custom_duration, experience_level, portfolio_images, created_at, updated_at) VALUES
-- Salon Beauty master services
('950e8400-e29b-41d4-a716-446655440001', '750e8400-e29b-41d4-a716-446655440001', '850e8400-e29b-41d4-a716-446655440001', true, 8000, 60, 'expert', ARRAY['https://example.com/portfolio/aidana_hair1.jpg', 'https://example.com/portfolio/aidana_hair2.jpg'], NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440002', '750e8400-e29b-41d4-a716-446655440001', '850e8400-e29b-41d4-a716-446655440002', true, 15000, 120, 'expert', ARRAY['https://example.com/portfolio/aidana_color1.jpg', 'https://example.com/portfolio/aidana_color2.jpg'], NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440003', '750e8400-e29b-41d4-a716-446655440002', '850e8400-e29b-41d4-a716-446655440003', true, 6000, 90, 'advanced', ARRAY['https://example.com/portfolio/saule_nails1.jpg', 'https://example.com/portfolio/saule_nails2.jpg'], NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440004', '750e8400-e29b-41d4-a716-446655440002', '850e8400-e29b-41d4-a716-446655440004', true, 8000, 90, 'advanced', ARRAY['https://example.com/portfolio/saule_pedi1.jpg', 'https://example.com/portfolio/saule_pedi2.jpg'], NOW(), NOW()),

-- Barbershop master services
('950e8400-e29b-41d4-a716-446655440005', '750e8400-e29b-41d4-a716-446655440003', '850e8400-e29b-41d4-a716-446655440005', true, 5000, 45, 'expert', ARRAY['https://example.com/portfolio/daulet_cut1.jpg', 'https://example.com/portfolio/daulet_cut2.jpg'], NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440006', '750e8400-e29b-41d4-a716-446655440003', '850e8400-e29b-41d4-a716-446655440006', true, 4000, 30, 'expert', ARRAY['https://example.com/portfolio/daulet_beard1.jpg', 'https://example.com/portfolio/daulet_beard2.jpg'], NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440007', '750e8400-e29b-41d4-a716-446655440003', '850e8400-e29b-41d4-a716-446655440007', true, 6000, 45, 'advanced', ARRAY['https://example.com/portfolio/daulet_shave1.jpg', 'https://example.com/portfolio/daulet_shave2.jpg'], NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440008', '750e8400-e29b-41d4-a716-446655440003', '850e8400-e29b-41d4-a716-446655440008', true, 12000, 90, 'expert', ARRAY['https://example.com/portfolio/daulet_full1.jpg', 'https://example.com/portfolio/daulet_full2.jpg'], NOW(), NOW()),

('950e8400-e29b-41d4-a716-446655440009', '750e8400-e29b-41d4-a716-446655440004', '850e8400-e29b-41d4-a716-446655440005', true, 5000, 45, 'intermediate', ARRAY['https://example.com/portfolio/erik_cut1.jpg', 'https://example.com/portfolio/erik_cut2.jpg'], NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440010', '750e8400-e29b-41d4-a716-446655440004', '850e8400-e29b-41d4-a716-446655440006', true, 4000, 30, 'intermediate', ARRAY['https://example.com/portfolio/erik_beard1.jpg', 'https://example.com/portfolio/erik_beard2.jpg'], NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440011', '750e8400-e29b-41d4-a716-446655440004', '850e8400-e29b-41d4-a716-446655440007', true, 6000, 45, 'intermediate', ARRAY['https://example.com/portfolio/erik_shave1.jpg', 'https://example.com/portfolio/erik_shave2.jpg'], NOW(), NOW()),

-- Dental Clinic doctor services
('950e8400-e29b-41d4-a716-446655440012', '750e8400-e29b-41d4-a716-446655440005', '850e8400-e29b-41d4-a716-446655440009', true, 5000, 30, 'expert', ARRAY['https://example.com/portfolio/gani_consult1.jpg', 'https://example.com/portfolio/gani_consult2.jpg'], NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440013', '750e8400-e29b-41d4-a716-446655440005', '850e8400-e29b-41d4-a716-446655440010', true, 8000, 60, 'expert', ARRAY['https://example.com/portfolio/gani_clean1.jpg', 'https://example.com/portfolio/gani_clean2.jpg'], NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440014', '750e8400-e29b-41d4-a716-446655440005', '850e8400-e29b-41d4-a716-446655440011', true, 15000, 60, 'expert', ARRAY['https://example.com/portfolio/gani_fill1.jpg', 'https://example.com/portfolio/gani_fill2.jpg'], NOW(), NOW()),
('950e8400-e29b-41d4-a716-446655440015', '750e8400-e29b-41d4-a716-446655440005', '850e8400-e29b-41d4-a716-446655440012', true, 25000, 90, 'expert', ARRAY['https://example.com/portfolio/gani_white1.jpg', 'https://example.com/portfolio/gani_white2.jpg'], NOW(), NOW());
