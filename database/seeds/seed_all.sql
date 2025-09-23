-- Complete database seeding script
-- Run this script to populate the database with all seed data

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Set timezone
SET timezone = 'Asia/Almaty';

-- Start transaction
BEGIN;

-- Execute all seed files in order
\i 01_tenants.sql
\i 02_users.sql
\i 03_masters.sql
\i 04_services.sql
\i 05_master_services.sql
\i 06_bookings.sql
\i 07_discounts.sql
\i 08_permission_requests.sql
\i 09_tenant_themes.sql

-- Commit transaction
COMMIT;

-- Display summary
SELECT 
    'Tenants' as table_name, COUNT(*) as record_count FROM tenants
UNION ALL
SELECT 
    'Users' as table_name, COUNT(*) as record_count FROM users
UNION ALL
SELECT 
    'Masters' as table_name, COUNT(*) as record_count FROM masters
UNION ALL
SELECT 
    'Services' as table_name, COUNT(*) as record_count FROM services
UNION ALL
SELECT 
    'Master Services' as table_name, COUNT(*) as record_count FROM master_services
UNION ALL
SELECT 
    'Bookings' as table_name, COUNT(*) as record_count FROM bookings
UNION ALL
SELECT 
    'Discounts' as table_name, COUNT(*) as record_count FROM discounts
UNION ALL
SELECT 
    'Permission Requests' as table_name, COUNT(*) as record_count FROM permission_requests
UNION ALL
SELECT 
    'Tenant Themes' as table_name, COUNT(*) as record_count FROM tenant_themes;

-- Display success message
SELECT 'Database seeding completed successfully!' as message;
