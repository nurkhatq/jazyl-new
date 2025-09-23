-- Seed data for users table
INSERT INTO users (id, email, phone, password_hash, role, first_name, last_name, avatar_url, language, tenant_id, is_active, email_verified, phone_verified, created_at, updated_at) VALUES
-- Super Admin
('650e8400-e29b-41d4-a716-446655440001', 'admin@jazyl.com', '+7 701 000 0001', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'super_admin', 'System', 'Administrator', 'https://example.com/avatars/admin.jpg', 'en', NULL, true, true, true, NOW(), NOW()),

-- Salon Beauty tenants
('650e8400-e29b-41d4-a716-446655440002', 'owner@salon-beauty.kz', '+7 701 123 4567', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'owner', 'Айгуль', 'Нурсултанова', 'https://example.com/avatars/owner1.jpg', 'kk', '550e8400-e29b-41d4-a716-446655440001', true, true, true, NOW(), NOW()),
('650e8400-e29b-41d4-a716-446655440003', 'master1@salon-beauty.kz', '+7 701 123 4568', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'master', 'Айдана', 'Жумабаева', 'https://example.com/avatars/master1.jpg', 'kk', '550e8400-e29b-41d4-a716-446655440001', true, true, true, NOW(), NOW()),
('650e8400-e29b-41d4-a716-446655440004', 'master2@salon-beauty.kz', '+7 701 123 4569', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'master', 'Сауле', 'Кенжебаева', 'https://example.com/avatars/master2.jpg', 'kk', '550e8400-e29b-41d4-a716-446655440001', true, true, true, NOW(), NOW()),

-- Barbershop tenants
('650e8400-e29b-41d4-a716-446655440005', 'owner@barbershop-men.kz', '+7 701 234 5678', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'owner', 'Асқар', 'Нұрмағамбетов', 'https://example.com/avatars/owner2.jpg', 'ru', '550e8400-e29b-41d4-a716-446655440002', true, true, true, NOW(), NOW()),
('650e8400-e29b-41d4-a716-446655440006', 'master3@barbershop-men.kz', '+7 701 234 5679', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'master', 'Даулет', 'Сүлейменов', 'https://example.com/avatars/master3.jpg', 'ru', '550e8400-e29b-41d4-a716-446655440002', true, true, true, NOW(), NOW()),
('650e8400-e29b-41d4-a716-446655440007', 'master4@barbershop-men.kz', '+7 701 234 5680', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'master', 'Ерік', 'Қаримов', 'https://example.com/avatars/master4.jpg', 'ru', '550e8400-e29b-41d4-a716-446655440002', true, true, true, NOW(), NOW()),

-- Dental Clinic tenants
('650e8400-e29b-41d4-a716-446655440008', 'owner@clinic-dental.kz', '+7 701 345 6789', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'owner', 'Dr. Farid', 'Zhumabayev', 'https://example.com/avatars/owner3.jpg', 'en', '550e8400-e29b-41d4-a716-446655440003', true, true, true, NOW(), NOW()),
('650e8400-e29b-41d4-a716-446655440009', 'doctor1@clinic-dental.kz', '+7 701 345 6790', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'master', 'Dr. Gani', 'Nurmagambetov', 'https://example.com/avatars/doctor1.jpg', 'en', '550e8400-e29b-41d4-a716-446655440003', true, true, true, NOW(), NOW()),

-- Sample clients
('650e8400-e29b-41d4-a716-446655440010', 'client1@example.com', '+7 701 456 7890', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'client', 'Айдар', 'Кенжебаев', 'https://example.com/avatars/client1.jpg', 'kk', '550e8400-e29b-41d4-a716-446655440001', true, true, true, NOW(), NOW()),
('650e8400-e29b-41d4-a716-446655440011', 'client2@example.com', '+7 701 456 7891', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'client', 'Асқар', 'Нұрмағамбетов', 'https://example.com/avatars/client2.jpg', 'ru', '550e8400-e29b-41d4-a716-446655440002', true, true, true, NOW(), NOW()),
('650e8400-e29b-41d4-a716-446655440012', 'client3@example.com', '+7 701 456 7892', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'client', 'Daulet', 'Suleimenov', 'https://example.com/avatars/client3.jpg', 'en', '550e8400-e29b-41d4-a716-446655440003', true, true, true, NOW(), NOW());
