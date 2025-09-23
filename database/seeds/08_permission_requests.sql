-- Seed data for permission_requests table
INSERT INTO permission_requests (id, master_id, permission, request_reason, status, requested_at, reviewed_at, reviewed_by, review_notes) VALUES
-- Salon Beauty permission requests
('c50e8400-e29b-41d4-a716-446655440001', '750e8400-e29b-41d4-a716-446655440001', 'manage_bookings', 'I need to manage my own bookings and schedule to provide better service to clients', 'approved', '2024-01-10T10:30:00Z', '2024-01-12T09:15:00Z', '650e8400-e29b-41d4-a716-446655440002', 'Approved for better client service'),
('c50e8400-e29b-41d4-a716-446655440002', '750e8400-e29b-41d4-a716-446655440002', 'view_client_data', 'To provide personalized service and remember client preferences', 'pending', '2024-01-14T14:20:00Z', NULL, NULL, NULL),
('c50e8400-e29b-41d4-a716-446655440003', '750e8400-e29b-41d4-a716-446655440001', 'manage_discounts', 'To offer special discounts to loyal clients', 'approved', '2024-01-05T08:30:00Z', '2024-01-07T15:45:00Z', '650e8400-e29b-41d4-a716-446655440002', 'Approved with 10% discount limit'),

-- Barbershop permission requests
('c50e8400-e29b-41d4-a716-446655440004', '750e8400-e29b-41d4-a716-446655440003', 'view_analytics', 'To track my performance and improve service quality', 'pending', '2024-01-13T12:00:00Z', NULL, NULL, NULL),
('c50e8400-e29b-41d4-a716-446655440005', '750e8400-e29b-41d4-a716-446655440004', 'manage_bookings', 'I want to manage my own bookings for better client experience', 'rejected', '2024-01-08T16:45:00Z', '2024-01-09T11:30:00Z', '650e8400-e29b-41d4-a716-446655440005', 'Booking management is restricted to senior masters only'),
('c50e8400-e29b-41d4-a716-446655440006', '750e8400-e29b-41d4-a716-446655440003', 'manage_services', 'To update service descriptions and pricing based on demand', 'rejected', '2024-01-06T10:15:00Z', '2024-01-07T14:20:00Z', '650e8400-e29b-41d4-a716-446655440005', 'Service management is restricted to owners only'),

-- Dental Clinic permission requests
('c50e8400-e29b-41d4-a716-446655440007', '750e8400-e29b-41d4-a716-446655440005', 'view_client_data', 'To access patient history for better treatment planning', 'approved', '2024-01-09T11:00:00Z', '2024-01-10T16:30:00Z', '650e8400-e29b-41d4-a716-446655440008', 'Approved for medical purposes'),
('c50e8400-e29b-41d4-a716-446655440008', '750e8400-e29b-41d4-a716-446655440005', 'manage_bookings', 'To manage my appointment schedule efficiently', 'approved', '2024-01-11T13:45:00Z', '2024-01-12T10:15:00Z', '650e8400-e29b-41d4-a716-446655440008', 'Approved for schedule management'),
('c50e8400-e29b-41d4-a716-446655440009', '750e8400-e29b-41d4-a716-446655440005', 'view_analytics', 'To analyze patient flow and optimize scheduling', 'pending', '2024-01-15T09:30:00Z', NULL, NULL, NULL);
