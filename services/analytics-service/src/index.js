// services/analytics-service/src/index.js
const express = require('express');
const { Pool } = require('pg');
const Redis = require('redis');
const { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subDays, subMonths, addDays } = require('date-fns');
const joi = require('joi');
const winston = require('winston');
require('dotenv').config();

// Configure logger
const logger = winston.createLogger({
    level: 'info',
    format: winston.format.json(),
    defaultMeta: { service: 'analytics-service' },
    transports: [
        new winston.transports.Console({
            format: winston.format.simple(),
        }),
        new winston.transports.File({ filename: 'error.log', level: 'error' }),
        new winston.transports.File({ filename: 'combined.log' }),
    ],
});

// Configuration
const config = {
    port: process.env.PORT || 3002,
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: process.env.REDIS_URL,
    cacheTimeout: 300, // 5 minutes
};

// Initialize Express app
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS middleware
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, Content-Type, Accept, Authorization');
    if (req.method === 'OPTIONS') {
        res.sendStatus(200);
    } else {
        next();
    }
});

// Initialize PostgreSQL connection
const pgPool = new Pool({
    connectionString: config.databaseUrl,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

// Test database connection
pgPool.connect((err, client, release) => {
    if (err) {
        logger.error('Error connecting to PostgreSQL:', err.stack);
    } else {
        logger.info('✅ Connected to PostgreSQL');
        release();
    }
});

// Initialize Redis client
let redisClient;
if (config.redisUrl) {
    redisClient = Redis.createClient({
        url: config.redisUrl,
    });
    
    redisClient.on('error', (err) => {
        logger.error('Redis Client Error', err);
    });
    
    redisClient.connect().then(() => {
        logger.info('✅ Connected to Redis');
    }).catch((err) => {
        logger.error('Failed to connect to Redis:', err);
    });
}

// Cache middleware
const cacheMiddleware = (keyGenerator, ttl = config.cacheTimeout) => {
    return async (req, res, next) => {
        if (!redisClient) {
            return next();
        }
        
        const key = typeof keyGenerator === 'function' ? keyGenerator(req) : keyGenerator;
        
        try {
            const cached = await redisClient.get(key);
            if (cached) {
                logger.info(`Cache hit for ${key}`);
                return res.json(JSON.parse(cached));
            }
        } catch (error) {
            logger.error('Cache error:', error);
        }
        
        // Store original json method
        const originalJson = res.json.bind(res);
        
        // Override json method to cache the response
        res.json = (data) => {
            if (redisClient && res.statusCode === 200) {
                redisClient.setEx(key, ttl, JSON.stringify(data)).catch((err) => {
                    logger.error('Failed to cache response:', err);
                });
            }
            return originalJson(data);
        };
        
        next();
    };
};

// Validation schemas
const dateRangeSchema = joi.object({
    startDate: joi.date().iso().required(),
    endDate: joi.date().iso().min(joi.ref('startDate')).required(),
    tenantId: joi.string().uuid().required(),
    masterId: joi.string().uuid().optional(),
    serviceId: joi.string().uuid().optional(),
    granularity: joi.string().valid('hour', 'day', 'week', 'month').default('day'),
});

// API Routes

// Health check
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        service: 'analytics-service',
        timestamp: new Date().toISOString(),
    });
});

// Overview dashboard statistics
app.get('/analytics/overview', 
    cacheMiddleware((req) => `analytics:overview:${req.query.tenantId}:${req.query.period}`),
    async (req, res) => {
        try {
            const { tenantId, period = 'today' } = req.query;
            
            if (!tenantId) {
                return res.status(400).json({ error: 'tenantId is required' });
            }
            
            const { startDate, endDate } = getDateRange(period);
            
            // Get multiple statistics in parallel
            const [
                bookingStats,
                revenueStats,
                masterStats,
                clientStats,
                serviceStats,
                trends
            ] = await Promise.all([
                getBookingStatistics(tenantId, startDate, endDate),
                getRevenueStatistics(tenantId, startDate, endDate),
                getMasterStatistics(tenantId, startDate, endDate),
                getClientStatistics(tenantId, startDate, endDate),
                getServiceStatistics(tenantId, startDate, endDate),
                getTrends(tenantId, period)
            ]);
            
            res.json({
                period,
                startDate: startDate.toISOString(),
                endDate: endDate.toISOString(),
                bookings: bookingStats,
                revenue: revenueStats,
                masters: masterStats,
                clients: clientStats,
                services: serviceStats,
                trends,
                generatedAt: new Date().toISOString()
            });
            
        } catch (error) {
            logger.error('Failed to get overview analytics:', error);
            res.status(500).json({ error: 'Failed to get analytics' });
        }
    }
);

// Booking analytics
app.get('/analytics/bookings',
    cacheMiddleware((req) => `analytics:bookings:${req.query.tenantId}:${req.query.startDate}:${req.query.endDate}`),
    async (req, res) => {
        try {
            const { error, value } = dateRangeSchema.validate(req.query);
            if (error) {
                return res.status(400).json({ error: error.details[0].message });
            }
            
            const { tenantId, startDate, endDate, masterId, serviceId, granularity } = value;
            
            const bookingData = await getBookingAnalytics(
                tenantId,
                new Date(startDate),
                new Date(endDate),
                { masterId, serviceId, granularity }
            );
            
            res.json(bookingData);
            
        } catch (error) {
            logger.error('Failed to get booking analytics:', error);
            res.status(500).json({ error: 'Failed to get booking analytics' });
        }
    }
);

// Revenue analytics
app.get('/analytics/revenue',
    cacheMiddleware((req) => `analytics:revenue:${req.query.tenantId}:${req.query.startDate}:${req.query.endDate}`),
    async (req, res) => {
        try {
            const { error, value } = dateRangeSchema.validate(req.query);
            if (error) {
                return res.status(400).json({ error: error.details[0].message });
            }
            
            const { tenantId, startDate, endDate, masterId, serviceId, granularity } = value;
            
            const revenueData = await getRevenueAnalytics(
                tenantId,
                new Date(startDate),
                new Date(endDate),
                { masterId, serviceId, granularity }
            );
            
            res.json(revenueData);
            
        } catch (error) {
            logger.error('Failed to get revenue analytics:', error);
            res.status(500).json({ error: 'Failed to get revenue analytics' });
        }
    }
);

// Master performance analytics
app.get('/analytics/masters',
    async (req, res) => {
        try {
            const { tenantId, startDate, endDate, sortBy = 'revenue' } = req.query;
            
            if (!tenantId) {
                return res.status(400).json({ error: 'tenantId is required' });
            }
            
            const masterPerformance = await getMasterPerformance(
                tenantId,
                startDate ? new Date(startDate) : subDays(new Date(), 30),
                endDate ? new Date(endDate) : new Date(),
                sortBy
            );
            
            res.json(masterPerformance);
            
        } catch (error) {
            logger.error('Failed to get master analytics:', error);
            res.status(500).json({ error: 'Failed to get master analytics' });
        }
    }
);

// Service performance analytics
app.get('/analytics/services',
    async (req, res) => {
        try {
            const { tenantId, startDate, endDate, categoryId } = req.query;
            
            if (!tenantId) {
                return res.status(400).json({ error: 'tenantId is required' });
            }
            
            const servicePerformance = await getServicePerformance(
                tenantId,
                startDate ? new Date(startDate) : subDays(new Date(), 30),
                endDate ? new Date(endDate) : new Date(),
                categoryId
            );
            
            res.json(servicePerformance);
            
        } catch (error) {
            logger.error('Failed to get service analytics:', error);
            res.status(500).json({ error: 'Failed to get service analytics' });
        }
    }
);

// Client analytics
app.get('/analytics/clients',
    async (req, res) => {
        try {
            const { tenantId, startDate, endDate, segment } = req.query;
            
            if (!tenantId) {
                return res.status(400).json({ error: 'tenantId is required' });
            }
            
            const clientAnalytics = await getClientAnalytics(
                tenantId,
                startDate ? new Date(startDate) : subDays(new Date(), 30),
                endDate ? new Date(endDate) : new Date(),
                segment
            );
            
            res.json(clientAnalytics);
            
        } catch (error) {
            logger.error('Failed to get client analytics:', error);
            res.status(500).json({ error: 'Failed to get client analytics' });
        }
    }
);

// Occupancy rate analytics
app.get('/analytics/occupancy',
    async (req, res) => {
        try {
            const { tenantId, masterId, period = 'week' } = req.query;
            
            if (!tenantId) {
                return res.status(400).json({ error: 'tenantId is required' });
            }
            
            const occupancyData = await getOccupancyRate(tenantId, masterId, period);
            
            res.json(occupancyData);
            
        } catch (error) {
            logger.error('Failed to get occupancy analytics:', error);
            res.status(500).json({ error: 'Failed to get occupancy analytics' });
        }
    }
);

// Real-time statistics
app.get('/analytics/realtime',
    async (req, res) => {
        try {
            const { tenantId } = req.query;
            
            if (!tenantId) {
                return res.status(400).json({ error: 'tenantId is required' });
            }
            
            const realtimeStats = await getRealtimeStatistics(tenantId);
            
            res.json(realtimeStats);
            
        } catch (error) {
            logger.error('Failed to get realtime analytics:', error);
            res.status(500).json({ error: 'Failed to get realtime analytics' });
        }
    }
);

// Custom reports
app.post('/analytics/reports/generate',
    async (req, res) => {
        try {
            const { tenantId, reportType, parameters, format = 'json' } = req.body;
            
            if (!tenantId || !reportType) {
                return res.status(400).json({ error: 'tenantId and reportType are required' });
            }
            
            const reportId = await generateCustomReport(tenantId, reportType, parameters, format);
            
            res.json({
                reportId,
                status: 'generating',
                estimatedTime: 30, // seconds
            });
            
        } catch (error) {
            logger.error('Failed to generate report:', error);
            res.status(500).json({ error: 'Failed to generate report' });
        }
    }
);

// Get generated report
app.get('/analytics/reports/:reportId',
    async (req, res) => {
        try {
            const { reportId } = req.params;
            
            const report = await getGeneratedReport(reportId);
            
            if (!report) {
                return res.status(404).json({ error: 'Report not found' });
            }
            
            res.json(report);
            
        } catch (error) {
            logger.error('Failed to get report:', error);
            res.status(500).json({ error: 'Failed to get report' });
        }
    }
);

// Track event
app.post('/analytics/events',
    async (req, res) => {
        try {
            const { tenantId, userId, eventType, eventCategory, eventData } = req.body;
            
            if (!tenantId || !eventType) {
                return res.status(400).json({ error: 'tenantId and eventType are required' });
            }
            
            await trackEvent({
                tenantId,
                userId,
                eventType,
                eventCategory,
                eventData,
                ipAddress: req.ip,
                userAgent: req.get('user-agent'),
                referrer: req.get('referrer'),
            });
            
            res.json({ success: true });
            
        } catch (error) {
            logger.error('Failed to track event:', error);
            res.status(500).json({ error: 'Failed to track event' });
        }
    }
);

// Comparison analytics
app.get('/analytics/compare',
    async (req, res) => {
        try {
            const { tenantId, metric, period1Start, period1End, period2Start, period2End } = req.query;
            
            if (!tenantId || !metric) {
                return res.status(400).json({ error: 'tenantId and metric are required' });
            }
            
            const comparison = await compareMetrics(
                tenantId,
                metric,
                {
                    start: new Date(period1Start),
                    end: new Date(period1End)
                },
                {
                    start: new Date(period2Start),
                    end: new Date(period2End)
                }
            );
            
            res.json(comparison);
            
        } catch (error) {
            logger.error('Failed to get comparison analytics:', error);
            res.status(500).json({ error: 'Failed to get comparison' });
        }
    }
);

// Analytics functions

async function getBookingStatistics(tenantId, startDate, endDate) {
    const query = `
        SELECT 
            COUNT(*) as total_bookings,
            COUNT(CASE WHEN status = 'confirmed' THEN 1 END) as confirmed,
            COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed,
            COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled,
            COUNT(CASE WHEN status = 'no_show' THEN 1 END) as no_shows,
            AVG(EXTRACT(EPOCH FROM (end_time::time - start_time::time))/60)::INT as avg_duration,
            COUNT(DISTINCT client_id) as unique_clients,
            COUNT(DISTINCT master_id) as active_masters,
            COUNT(DISTINCT service_id) as services_used
        FROM bookings
        WHERE tenant_id = $1
        AND booking_date BETWEEN $2 AND $3
    `;
    
    const result = await pgPool.query(query, [tenantId, startDate, endDate]);
    
    return result.rows[0];
}

async function getRevenueStatistics(tenantId, startDate, endDate) {
    const query = `
        SELECT 
            SUM(final_price) as total_revenue,
            AVG(final_price) as avg_booking_value,
            MAX(final_price) as max_booking_value,
            MIN(final_price) as min_booking_value,
            SUM(discount_amount) as total_discounts,
            COUNT(CASE WHEN payment_status = 'paid' THEN 1 END) as paid_bookings,
            SUM(CASE WHEN payment_status = 'paid' THEN final_price ELSE 0 END) as collected_revenue
        FROM bookings
        WHERE tenant_id = $1
        AND booking_date BETWEEN $2 AND $3
        AND status IN ('completed', 'confirmed')
    `;
    
    const result = await pgPool.query(query, [tenantId, startDate, endDate]);
    
    return {
        ...result.rows[0],
        currency: 'KZT'
    };
}

async function getMasterStatistics(tenantId, startDate, endDate) {
    const query = `
        SELECT 
            m.id,
            m.display_name,
            COUNT(b.id) as total_bookings,
            SUM(b.final_price) as total_revenue,
            AVG(r.rating) as avg_rating,
            COUNT(DISTINCT b.client_id) as unique_clients
        FROM masters m
        LEFT JOIN bookings b ON m.id = b.master_id 
            AND b.booking_date BETWEEN $2 AND $3
            AND b.status IN ('completed', 'confirmed')
        LEFT JOIN reviews r ON b.id = r.booking_id
        WHERE m.tenant_id = $1 AND m.is_active = true
        GROUP BY m.id, m.display_name
        ORDER BY total_revenue DESC
        LIMIT 10
    `;
    
    const result = await pgPool.query(query, [tenantId, startDate, endDate]);
    
    return result.rows;
}

async function getClientStatistics(tenantId, startDate, endDate) {
    const query = `
        SELECT 
            COUNT(DISTINCT c.id) as total_clients,
            COUNT(DISTINCT CASE 
                WHEN c.created_at BETWEEN $2 AND $3 THEN c.id 
            END) as new_clients,
            COUNT(DISTINCT CASE 
                WHEN EXISTS (
                    SELECT 1 FROM bookings b2 
                    WHERE b2.client_id = c.id 
                    AND b2.booking_date < $2
                ) THEN c.id 
            END) as returning_clients,
            AVG(c.total_bookings) as avg_bookings_per_client,
            AVG(c.total_spent) as avg_spent_per_client,
            SUM(c.loyalty_points) as total_loyalty_points
        FROM clients c
        WHERE c.tenant_id = $1
    `;
    
    const result = await pgPool.query(query, [tenantId, startDate, endDate]);
    
    return result.rows[0];
}

async function getServiceStatistics(tenantId, startDate, endDate) {
    const query = `
        SELECT 
            s.id,
            s.name,
            COUNT(b.id) as booking_count,
            SUM(b.final_price) as total_revenue,
            AVG(b.final_price) as avg_price,
            COUNT(DISTINCT b.client_id) as unique_clients
        FROM services s
        LEFT JOIN bookings b ON s.id = b.service_id 
            AND b.booking_date BETWEEN $2 AND $3
            AND b.status IN ('completed', 'confirmed')
        WHERE s.tenant_id = $1 AND s.is_active = true
        GROUP BY s.id, s.name
        ORDER BY booking_count DESC
        LIMIT 10
    `;
    
    const result = await pgPool.query(query, [tenantId, startDate, endDate]);
    
    return result.rows;
}

async function getTrends(tenantId, period) {
    const { startDate: currentStart, endDate: currentEnd } = getDateRange(period);
    const { startDate: previousStart, endDate: previousEnd } = getPreviousPeriod(period);
    
    const [currentStats, previousStats] = await Promise.all([
        getBookingStatistics(tenantId, currentStart, currentEnd),
        getBookingStatistics(tenantId, previousStart, previousEnd)
    ]);
    
    return {
        bookings: {
            current: parseInt(currentStats.total_bookings),
            previous: parseInt(previousStats.total_bookings),
            change: calculatePercentageChange(currentStats.total_bookings, previousStats.total_bookings)
        },
        clients: {
            current: parseInt(currentStats.unique_clients),
            previous: parseInt(previousStats.unique_clients),
            change: calculatePercentageChange(currentStats.unique_clients, previousStats.unique_clients)
        }
    };
}

async function getBookingAnalytics(tenantId, startDate, endDate, options = {}) {
    const { masterId, serviceId, granularity } = options;
    
    let timeGrouping;
    switch (granularity) {
        case 'hour':
            timeGrouping = "DATE_TRUNC('hour', booking_date + start_time::interval)";
            break;
        case 'week':
            timeGrouping = "DATE_TRUNC('week', booking_date)";
            break;
        case 'month':
            timeGrouping = "DATE_TRUNC('month', booking_date)";
            break;
        default:
            timeGrouping = "booking_date";
    }
    
    let query = `
        SELECT 
            ${timeGrouping} as period,
            COUNT(*) as bookings,
            COUNT(DISTINCT client_id) as unique_clients,
            SUM(final_price) as revenue,
            AVG(final_price) as avg_booking_value,
            COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed,
            COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled
        FROM bookings
        WHERE tenant_id = $1
        AND booking_date BETWEEN $2 AND $3
    `;
    
    const params = [tenantId, startDate, endDate];
    let paramIndex = 3;
    
    if (masterId) {
        paramIndex++;
        query += ` AND master_id = $${paramIndex}`;
        params.push(masterId);
    }
    
    if (serviceId) {
        paramIndex++;
        query += ` AND service_id = $${paramIndex}`;
        params.push(serviceId);
    }
    
    query += ` GROUP BY period ORDER BY period`;
    
    const result = await pgPool.query(query, params);
    
    return {
        data: result.rows,
        summary: {
            totalBookings: result.rows.reduce((sum, row) => sum + parseInt(row.bookings), 0),
            totalRevenue: result.rows.reduce((sum, row) => sum + parseFloat(row.revenue || 0), 0),
            averageValue: result.rows.reduce((sum, row) => sum + parseFloat(row.avg_booking_value || 0), 0) / result.rows.length
        }
    };
}

async function getOccupancyRate(tenantId, masterId, period) {
    const { startDate, endDate } = getDateRange(period);
    
    let query = `
        WITH working_hours AS (
            SELECT 
                m.id as master_id,
                ms.day_of_week,
                EXTRACT(EPOCH FROM (ms.end_time - ms.start_time))/3600 as daily_hours
            FROM masters m
            JOIN master_schedules ms ON m.id = ms.master_id
            WHERE m.tenant_id = $1 AND ms.is_working = true
        ),
        booked_hours AS (
            SELECT 
                master_id,
                SUM(EXTRACT(EPOCH FROM (end_time::time - start_time::time))/3600) as booked_hours
            FROM bookings
            WHERE tenant_id = $1
            AND booking_date BETWEEN $2 AND $3
            AND status IN ('confirmed', 'completed')
            GROUP BY master_id
        )
        SELECT 
            wh.master_id,
            m.display_name,
            SUM(wh.daily_hours) as total_available_hours,
            COALESCE(bh.booked_hours, 0) as booked_hours,
            CASE 
                WHEN SUM(wh.daily_hours) > 0 
                THEN (COALESCE(bh.booked_hours, 0) / SUM(wh.daily_hours)) * 100
                ELSE 0
            END as occupancy_rate
        FROM working_hours wh
        JOIN masters m ON wh.master_id = m.id
        LEFT JOIN booked_hours bh ON wh.master_id = bh.master_id
    `;
    
    const params = [tenantId, startDate, endDate];
    
    if (masterId) {
        query += ` WHERE wh.master_id = $4`;
        params.push(masterId);
    }
    
    query += ` GROUP BY wh.master_id, m.display_name, bh.booked_hours ORDER BY occupancy_rate DESC`;
    
    const result = await pgPool.query(query, params);
    
    return {
        period,
        masters: result.rows,
        averageOccupancy: result.rows.reduce((sum, row) => sum + parseFloat(row.occupancy_rate), 0) / result.rows.length
    };
}

async function getRealtimeStatistics(tenantId) {
    const today = new Date();
    const query = `
        SELECT 
            COUNT(CASE WHEN status = 'confirmed' AND booking_date = CURRENT_DATE THEN 1 END) as today_bookings,
            COUNT(CASE WHEN status = 'confirmed' AND booking_date = CURRENT_DATE AND start_time > CURRENT_TIME THEN 1 END) as upcoming_today,
            COUNT(CASE WHEN created_at >= NOW() - INTERVAL '1 hour' THEN 1 END) as bookings_last_hour,
            COUNT(DISTINCT CASE WHEN created_at >= NOW() - INTERVAL '24 hours' THEN client_id END) as new_clients_24h,
            (SELECT COUNT(*) FROM masters WHERE tenant_id = $1 AND is_active = true) as active_masters,
            (SELECT COUNT(*) FROM services WHERE tenant_id = $1 AND is_active = true) as active_services
        FROM bookings
        WHERE tenant_id = $1
    `;
    
    const result = await pgPool.query(query, [tenantId]);
    
    return {
        ...result.rows[0],
        timestamp: new Date().toISOString()
    };
}

async function trackEvent(eventData) {
    const query = `
        INSERT INTO analytics_events 
        (id, tenant_id, user_id, event_type, event_category, event_data, session_id, ip_address, user_agent, referrer)
        VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9)
    `;
    
    await pgPool.query(query, [
        eventData.tenantId,
        eventData.userId || null,
        eventData.eventType,
        eventData.eventCategory || null,
        JSON.stringify(eventData.eventData || {}),
        eventData.sessionId || null,
        eventData.ipAddress || null,
        eventData.userAgent || null,
        eventData.referrer || null
    ]);
}

// Helper functions

function getDateRange(period) {
    const now = new Date();
    let startDate, endDate;
    
    switch (period) {
        case 'today':
            startDate = startOfDay(now);
            endDate = endOfDay(now);
            break;
        case 'yesterday':
            startDate = startOfDay(subDays(now, 1));
            endDate = endOfDay(subDays(now, 1));
            break;
        case 'week':
            startDate = startOfWeek(now, { weekStartsOn: 1 });
            endDate = endOfWeek(now, { weekStartsOn: 1 });
            break;
        case 'month':
            startDate = startOfMonth(now);
            endDate = endOfMonth(now);
            break;
        case 'last30days':
            startDate = subDays(now, 30);
            endDate = now;
            break;
        case 'last90days':
            startDate = subDays(now, 90);
            endDate = now;
            break;
        case 'year':
            startDate = new Date(now.getFullYear(), 0, 1);
            endDate = new Date(now.getFullYear(), 11, 31);
            break;
        default:
            startDate = startOfDay(now);
            endDate = endOfDay(now);
    }
    
    return { startDate, endDate };
}

function getPreviousPeriod(period) {
    const { startDate, endDate } = getDateRange(period);
    const diff = endDate - startDate;
    
    return {
        startDate: new Date(startDate - diff),
        endDate: new Date(endDate - diff)
    };
}

function calculatePercentageChange(current, previous) {
    if (previous === 0) return current > 0 ? 100 : 0;
    return ((current - previous) / previous * 100).toFixed(1);
}

async function generateCustomReport(tenantId, reportType, parameters, format) {
    // TODO: Implement custom report generation
    // 1. Validate report type
    // 2. Generate report based on parameters
    // 3. Store report in database or file system
    // 4. Return report ID
    
    const reportId = `report_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Simulate report generation (would be async in production)
    setTimeout(async () => {
        // Generate report logic here
        logger.info(`Generated report ${reportId} for tenant ${tenantId}`);
    }, 0);
    
    return reportId;
}

async function getGeneratedReport(reportId) {
    // TODO: Retrieve generated report from storage
    // This would fetch from database or file system
    
    return {
        reportId,
        status: 'completed',
        generatedAt: new Date().toISOString(),
        data: {
            // Report data would go here
        }
    };
}

async function compareMetrics(tenantId, metric, period1, period2) {
    let data1, data2;
    
    switch (metric) {
        case 'bookings':
            [data1, data2] = await Promise.all([
                getBookingStatistics(tenantId, period1.start, period1.end),
                getBookingStatistics(tenantId, period2.start, period2.end)
            ]);
            break;
        case 'revenue':
            [data1, data2] = await Promise.all([
                getRevenueStatistics(tenantId, period1.start, period1.end),
                getRevenueStatistics(tenantId, period2.start, period2.end)
            ]);
            break;
        default:
            throw new Error(`Unknown metric: ${metric}`);
    }
    
    return {
        metric,
        period1: {
            start: period1.start,
            end: period1.end,
            data: data1
        },
        period2: {
            start: period2.start,
            end: period2.end,
            data: data2
        },
        comparison: calculateComparison(data1, data2)
    };
}

function calculateComparison(data1, data2) {
    const comparison = {};
    
    for (const key in data1) {
        if (typeof data1[key] === 'number' && typeof data2[key] === 'number') {
            comparison[key] = {
                period1: data1[key],
                period2: data2[key],
                change: data2[key] - data1[key],
                changePercent: calculatePercentageChange(data2[key], data1[key])
            };
        }
    }
    
    return comparison;
}

async function getMasterPerformance(tenantId, startDate, endDate, sortBy) {
    const query = `
        SELECT 
            m.id,
            m.display_name,
            m.rating,
            COUNT(b.id) as total_bookings,
            COUNT(CASE WHEN b.status = 'completed' THEN 1 END) as completed_bookings,
            COUNT(CASE WHEN b.status = 'cancelled' THEN 1 END) as cancelled_bookings,
            COUNT(CASE WHEN b.status = 'no_show' THEN 1 END) as no_shows,
            SUM(b.final_price) as total_revenue,
            AVG(b.final_price) as avg_booking_value,
            COUNT(DISTINCT b.client_id) as unique_clients,
            COUNT(DISTINCT b.service_id) as services_provided,
            AVG(EXTRACT(EPOCH FROM (b.end_time::time - b.start_time::time))/60)::INT as avg_duration,
            COUNT(r.id) as total_reviews,
            AVG(r.rating) as avg_review_rating
        FROM masters m
        LEFT JOIN bookings b ON m.id = b.master_id 
            AND b.booking_date BETWEEN $2 AND $3
        LEFT JOIN reviews r ON b.id = r.booking_id
        WHERE m.tenant_id = $1
        GROUP BY m.id, m.display_name, m.rating
        ORDER BY ${sortBy === 'bookings' ? 'total_bookings' : 'total_revenue'} DESC
    `;
    
    const result = await pgPool.query(query, [tenantId, startDate, endDate]);
    
    return result.rows;
}

async function getServicePerformance(tenantId, startDate, endDate, categoryId) {
    let query = `
        SELECT 
            s.id,
            s.name,
            s.base_price,
            c.name as category_name,
            COUNT(b.id) as total_bookings,
            SUM(b.final_price) as total_revenue,
            AVG(b.final_price) as avg_price,
            COUNT(DISTINCT b.client_id) as unique_clients,
            COUNT(DISTINCT b.master_id) as masters_providing,
            AVG(r.rating) as avg_rating
        FROM services s
        LEFT JOIN service_categories c ON s.category_id = c.id
        LEFT JOIN bookings b ON s.id = b.service_id 
            AND b.booking_date BETWEEN $2 AND $3
            AND b.status IN ('completed', 'confirmed')
        LEFT JOIN reviews r ON b.id = r.booking_id
        WHERE s.tenant_id = $1
    `;
    
    const params = [tenantId, startDate, endDate];
    
    if (categoryId) {
        query += ` AND s.category_id = $4`;
        params.push(categoryId);
    }
    
    query += ` GROUP BY s.id, s.name, s.base_price, c.name ORDER BY total_bookings DESC`;
    
    const result = await pgPool.query(query, params);
    
    return result.rows;
}

async function getClientAnalytics(tenantId, startDate, endDate, segment) {
    let query = `
        WITH client_metrics AS (
            SELECT 
                c.id,
                c.created_at,
                COUNT(b.id) as booking_count,
                SUM(b.final_price) as total_spent,
                MAX(b.booking_date) as last_visit,
                MIN(b.booking_date) as first_visit,
                COUNT(DISTINCT b.master_id) as masters_visited,
                COUNT(DISTINCT b.service_id) as services_used
            FROM clients c
            LEFT JOIN bookings b ON c.id = b.client_id
                AND b.booking_date BETWEEN $2 AND $3
                AND b.status IN ('completed', 'confirmed')
            WHERE c.tenant_id = $1
            GROUP BY c.id, c.created_at
        )
        SELECT 
            COUNT(*) as total_clients,
            COUNT(CASE WHEN booking_count > 0 THEN 1 END) as active_clients,
            COUNT(CASE WHEN booking_count = 0 THEN 1 END) as inactive_clients,
            COUNT(CASE WHEN created_at BETWEEN $2 AND $3 THEN 1 END) as new_clients,
            COUNT(CASE WHEN booking_count > 1 THEN 1 END) as returning_clients,
            AVG(booking_count) as avg_bookings,
            AVG(total_spent) as avg_spent,
            MAX(total_spent) as max_spent,
            PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY total_spent) as median_spent
        FROM client_metrics
    `;
    
    const result = await pgPool.query(query, [tenantId, startDate, endDate]);
    
    const segmentAnalysis = await getClientSegments(tenantId, startDate, endDate);
    
    return {
        overview: result.rows[0],
        segments: segmentAnalysis,
        retentionRate: calculateRetentionRate(result.rows[0]),
        lifetimeValue: await calculateLifetimeValue(tenantId)
    };
}

async function getClientSegments(tenantId, startDate, endDate) {
    const query = `
        WITH client_segments AS (
            SELECT 
                CASE 
                    WHEN COUNT(b.id) = 0 THEN 'inactive'
                    WHEN COUNT(b.id) = 1 THEN 'new'
                    WHEN COUNT(b.id) BETWEEN 2 AND 5 THEN 'regular'
                    WHEN COUNT(b.id) > 5 THEN 'loyal'
                END as segment,
                c.id
            FROM clients c
            LEFT JOIN bookings b ON c.id = b.client_id
                AND b.booking_date BETWEEN $2 AND $3
                AND b.status IN ('completed', 'confirmed')
            WHERE c.tenant_id = $1
            GROUP BY c.id
        )
        SELECT 
            segment,
            COUNT(*) as count,
            ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER(), 2) as percentage
        FROM client_segments
        GROUP BY segment
    `;
    
    const result = await pgPool.query(query, [tenantId, startDate, endDate]);
    
    return result.rows;
}

function calculateRetentionRate(clientMetrics) {
    if (clientMetrics.total_clients === 0) return 0;
    return ((clientMetrics.returning_clients / clientMetrics.active_clients) * 100).toFixed(1);
}

async function calculateLifetimeValue(tenantId) {
    const query = `
        SELECT 
            AVG(total_spent) as avg_lifetime_value,
            AVG(total_bookings) as avg_lifetime_bookings,
            AVG(EXTRACT(days FROM (NOW() - created_at))) as avg_customer_age_days
        FROM clients
        WHERE tenant_id = $1 AND total_spent > 0
    `;
    
    const result = await pgPool.query(query, [tenantId]);
    
    return result.rows[0];
}

// Error handling middleware
app.use((err, req, res, next) => {
    logger.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

// Start server
const server = app.listen(config.port, () => {
    logger.info(`🚀 Analytics Service running on port ${config.port}`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    logger.info('SIGTERM signal received: closing HTTP server');
    server.close(() => {
        logger.info('HTTP server closed');
    });
    
    if (pgPool) {
        await pgPool.end();
        logger.info('PostgreSQL connection pool closed');
    }
    
    if (redisClient) {
        await redisClient.quit();
        logger.info('Redis connection closed');
    }
    
    process.exit(0);
});

module.exports = app;