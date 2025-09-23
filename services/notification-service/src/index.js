// services/notification-service/src/index.js
const express = require('express');
const nodemailer = require('nodemailer');
const Redis = require('redis');
const i18next = require('i18next');
const Backend = require('i18next-fs-backend');
const Handlebars = require('handlebars');
const joi = require('joi');
const winston = require('winston');
const path = require('path');
const fs = require('fs').promises;
require('dotenv').config();

// Configure logger
const logger = winston.createLogger({
    level: 'info',
    format: winston.format.json(),
    defaultMeta: { service: 'notification-service' },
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
    port: process.env.PORT || 3001,
    redisUrl: process.env.REDIS_URL,
    smtp: {
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: false,
        auth: {
            user: process.env.SMTP_USERNAME,
            pass: process.env.SMTP_PASSWORD,
        },
    },
    fromEmail: process.env.SMTP_FROM_EMAIL || 'noreply@jazyl.tech',
    fromName: process.env.SMTP_FROM_NAME || 'Jazyl',
    defaultLanguage: process.env.DEFAULT_LANGUAGE || 'kk',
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

// Initialize i18next for translations
i18next
    .use(Backend)
    .init({
        lng: config.defaultLanguage,
        fallbackLng: 'en',
        backend: {
            loadPath: path.join(__dirname, '../locales/{{lng}}/{{ns}}.json'),
        },
        ns: ['email', 'sms', 'push'],
        defaultNS: 'email',
    });

// Initialize Nodemailer transporter
const transporter = nodemailer.createTransport(config.smtp);

// Verify SMTP connection
transporter.verify((error, success) => {
    if (error) {
        logger.error('SMTP connection error:', error);
    } else {
        logger.info('✅ SMTP server is ready to send emails');
    }
});

// Email template cache
const templateCache = new Map();

// Load email template
async function loadTemplate(templateName, language = 'kk') {
    const cacheKey = `${templateName}_${language}`;
    
    if (templateCache.has(cacheKey)) {
        return templateCache.get(cacheKey);
    }
    
    try {
        const templatePath = path.join(__dirname, '../templates', language, `${templateName}.hbs`);
        const templateContent = await fs.readFile(templatePath, 'utf-8');
        const compiledTemplate = Handlebars.compile(templateContent);
        
        templateCache.set(cacheKey, compiledTemplate);
        return compiledTemplate;
    } catch (error) {
        logger.error(`Failed to load template ${templateName} for language ${language}:`, error);
        
        // Fallback to English
        if (language !== 'en') {
            return loadTemplate(templateName, 'en');
        }
        
        throw error;
    }
}

// Handlebars helpers
Handlebars.registerHelper('formatDate', (date, format) => {
    // TODO: Implement date formatting based on locale
    return new Date(date).toLocaleDateString();
});

Handlebars.registerHelper('formatCurrency', (amount, currency = 'KZT') => {
    return `${amount} ${currency}`;
});

Handlebars.registerHelper('t', (key, options) => {
    const language = options.data.root.language || 'kk';
    return i18next.t(key, { lng: language });
});

// Validation schemas
const sendEmailSchema = joi.object({
    to: joi.alternatives().try(
        joi.string().email(),
        joi.array().items(joi.string().email())
    ).required(),
    cc: joi.array().items(joi.string().email()).optional(),
    bcc: joi.array().items(joi.string().email()).optional(),
    subject: joi.string().required(),
    template: joi.string().required(),
    data: joi.object().required(),
    language: joi.string().valid('kk', 'ru', 'en').default('kk'),
    attachments: joi.array().items(joi.object({
        filename: joi.string().required(),
        content: joi.string().required(),
        encoding: joi.string().default('base64'),
    })).optional(),
});

const bulkEmailSchema = joi.object({
    recipients: joi.array().items(joi.object({
        email: joi.string().email().required(),
        data: joi.object().required(),
        language: joi.string().valid('kk', 'ru', 'en').default('kk'),
    })).required(),
    template: joi.string().required(),
    subject: joi.string().required(),
});

// API Routes

// Health check
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        service: 'notification-service',
        timestamp: new Date().toISOString(),
    });
});

// Send single email
app.post('/notifications/email/send', async (req, res) => {
    try {
        const { error, value } = sendEmailSchema.validate(req.body);
        if (error) {
            return res.status(400).json({ error: error.details[0].message });
        }
        
        const { to, cc, bcc, subject, template, data, language, attachments } = value;
        
        // Load and compile template
        const compiledTemplate = await loadTemplate(template, language);
        const html = compiledTemplate({ ...data, language });
        
        // Get translated subject
        const translatedSubject = i18next.t(`email:subjects.${template}`, { 
            lng: language,
            defaultValue: subject,
            ...data 
        });
        
        // Prepare email options
        const mailOptions = {
            from: `${config.fromName} <${config.fromEmail}>`,
            to: Array.isArray(to) ? to.join(', ') : to,
            cc: cc ? cc.join(', ') : undefined,
            bcc: bcc ? bcc.join(', ') : undefined,
            subject: translatedSubject,
            html,
            attachments: attachments || [],
        };
        
        // Send email
        const info = await transporter.sendMail(mailOptions);
        
        // Log to database/analytics
        await logNotification('email', to, template, 'sent', info.messageId);
        
        res.json({
            success: true,
            messageId: info.messageId,
        });
        
    } catch (error) {
        logger.error('Failed to send email:', error);
        res.status(500).json({ error: 'Failed to send email' });
    }
});

// Send bulk emails
app.post('/notifications/email/bulk', async (req, res) => {
    try {
        const { error, value } = bulkEmailSchema.validate(req.body);
        if (error) {
            return res.status(400).json({ error: error.details[0].message });
        }
        
        const { recipients, template, subject } = value;
        const results = [];
        
        // Send emails in batches
        const batchSize = 10;
        for (let i = 0; i < recipients.length; i += batchSize) {
            const batch = recipients.slice(i, i + batchSize);
            
            const batchPromises = batch.map(async (recipient) => {
                try {
                    const compiledTemplate = await loadTemplate(template, recipient.language);
                    const html = compiledTemplate({ ...recipient.data, language: recipient.language });
                    
                    const translatedSubject = i18next.t(`email:subjects.${template}`, { 
                        lng: recipient.language,
                        defaultValue: subject,
                        ...recipient.data 
                    });
                    
                    const info = await transporter.sendMail({
                        from: `${config.fromName} <${config.fromEmail}>`,
                        to: recipient.email,
                        subject: translatedSubject,
                        html,
                    });
                    
                    results.push({
                        email: recipient.email,
                        success: true,
                        messageId: info.messageId,
                    });
                    
                } catch (error) {
                    logger.error(`Failed to send email to ${recipient.email}:`, error);
                    results.push({
                        email: recipient.email,
                        success: false,
                        error: error.message,
                    });
                }
            });
            
            await Promise.all(batchPromises);
        }
        
        res.json({
            total: recipients.length,
            sent: results.filter(r => r.success).length,
            failed: results.filter(r => !r.success).length,
            results,
        });
        
    } catch (error) {
        logger.error('Failed to send bulk emails:', error);
        res.status(500).json({ error: 'Failed to send bulk emails' });
    }
});

// Schedule email
app.post('/notifications/email/schedule', async (req, res) => {
    try {
        const { scheduledAt, ...emailData } = req.body;
        
        // Validate email data
        const { error } = sendEmailSchema.validate(emailData);
        if (error) {
            return res.status(400).json({ error: error.details[0].message });
        }
        
        // Store in Redis for scheduled sending
        if (redisClient) {
            const jobId = `email_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            const jobData = {
                ...emailData,
                scheduledAt,
                status: 'scheduled',
            };
            
            await redisClient.setEx(
                `scheduled:${jobId}`,
                86400 * 7, // Expire after 7 days
                JSON.stringify(jobData)
            );
            
            res.json({
                success: true,
                jobId,
                scheduledAt,
            });
        } else {
            res.status(503).json({ error: 'Scheduling service unavailable' });
        }
        
    } catch (error) {
        logger.error('Failed to schedule email:', error);
        res.status(500).json({ error: 'Failed to schedule email' });
    }
});

// Get email templates
app.get('/notifications/templates', async (req, res) => {
    try {
        const language = req.query.language || 'kk';
        const templatesDir = path.join(__dirname, '../templates', language);
        
        const files = await fs.readdir(templatesDir);
        const templates = files
            .filter(file => file.endsWith('.hbs'))
            .map(file => file.replace('.hbs', ''));
        
        res.json({
            language,
            templates,
        });
        
    } catch (error) {
        logger.error('Failed to get templates:', error);
        res.status(500).json({ error: 'Failed to get templates' });
    }
});

// Get notification history
app.get('/notifications/history', async (req, res) => {
    try {
        const { userId, tenantId, type, status, limit = 20, offset = 0 } = req.query;
        
        // TODO: Implement notification history retrieval from database
        // This would require database connection
        
        res.json({
            notifications: [],
            total: 0,
            limit: parseInt(limit),
            offset: parseInt(offset),
        });
        
    } catch (error) {
        logger.error('Failed to get notification history:', error);
        res.status(500).json({ error: 'Failed to get notification history' });
    }
});

// Notification templates for different events

// Booking confirmation template
app.post('/notifications/booking/confirmed', async (req, res) => {
    try {
        const { booking, client, master, service, tenant } = req.body;
        
        // Send to client
        await sendNotification({
            to: client.email,
            template: 'booking_confirmed',
            language: client.language || tenant.default_language || 'kk',
            data: {
                clientName: `${client.firstName} ${client.lastName}`,
                masterName: master.displayName,
                serviceName: service.name,
                bookingDate: booking.bookingDate,
                bookingTime: booking.startTime,
                duration: booking.duration,
                price: booking.finalPrice,
                tenantName: tenant.name,
                bookingId: booking.id,
            },
        });
        
        // Send to master
        await sendNotification({
            to: master.email,
            template: 'booking_confirmed_master',
            language: master.language || tenant.default_language || 'kk',
            data: {
                masterName: master.displayName,
                clientName: `${client.firstName} ${client.lastName}`,
                clientPhone: client.phone,
                serviceName: service.name,
                bookingDate: booking.bookingDate,
                bookingTime: booking.startTime,
                duration: booking.duration,
                price: booking.finalPrice,
            },
        });
        
        res.json({ success: true });
        
    } catch (error) {
        logger.error('Failed to send booking confirmation:', error);
        res.status(500).json({ error: 'Failed to send notifications' });
    }
});

// Booking reminder
app.post('/notifications/booking/reminder', async (req, res) => {
    try {
        const { booking, client, master, service, tenant } = req.body;
        
        await sendNotification({
            to: client.email,
            template: 'booking_reminder',
            language: client.language || tenant.default_language || 'kk',
            data: {
                clientName: `${client.firstName} ${client.lastName}`,
                masterName: master.displayName,
                serviceName: service.name,
                bookingDate: booking.bookingDate,
                bookingTime: booking.startTime,
                tenantName: tenant.name,
                tenantPhone: tenant.phone,
                tenantAddress: tenant.address,
            },
        });
        
        res.json({ success: true });
        
    } catch (error) {
        logger.error('Failed to send booking reminder:', error);
        res.status(500).json({ error: 'Failed to send reminder' });
    }
});

// Booking cancellation
app.post('/notifications/booking/cancelled', async (req, res) => {
    try {
        const { booking, client, master, service, tenant, reason } = req.body;
        
        // Send to client
        await sendNotification({
            to: client.email,
            template: 'booking_cancelled',
            language: client.language || tenant.default_language || 'kk',
            data: {
                clientName: `${client.firstName} ${client.lastName}`,
                masterName: master.displayName,
                serviceName: service.name,
                bookingDate: booking.bookingDate,
                bookingTime: booking.startTime,
                reason: reason || '',
                tenantName: tenant.name,
            },
        });
        
        // Send to master
        await sendNotification({
            to: master.email,
            template: 'booking_cancelled_master',
            language: master.language || tenant.default_language || 'kk',
            data: {
                masterName: master.displayName,
                clientName: `${client.firstName} ${client.lastName}`,
                serviceName: service.name,
                bookingDate: booking.bookingDate,
                bookingTime: booking.startTime,
                reason: reason || '',
            },
        });
        
        res.json({ success: true });
        
    } catch (error) {
        logger.error('Failed to send booking cancellation:', error);
        res.status(500).json({ error: 'Failed to send notifications' });
    }
});

// Permission request notification
app.post('/notifications/permission/requested', async (req, res) => {
    try {
        const { master, owner, permission, reason, tenant } = req.body;
        
        await sendNotification({
            to: owner.email,
            template: 'permission_requested',
            language: owner.language || tenant.default_language || 'kk',
            data: {
                ownerName: `${owner.firstName} ${owner.lastName}`,
                masterName: master.displayName,
                permissionName: permission,
                reason: reason || '',
                tenantName: tenant.name,
            },
        });
        
        res.json({ success: true });
        
    } catch (error) {
        logger.error('Failed to send permission request notification:', error);
        res.status(500).json({ error: 'Failed to send notification' });
    }
});

// Helper functions

async function sendNotification({ to, template, language, data }) {
    try {
        const compiledTemplate = await loadTemplate(template, language);
        const html = compiledTemplate({ ...data, language });
        
        const subject = i18next.t(`email:subjects.${template}`, { 
            lng: language,
            ...data 
        });
        
        const info = await transporter.sendMail({
            from: `${config.fromName} <${config.fromEmail}>`,
            to,
            subject,
            html,
        });
        
        await logNotification('email', to, template, 'sent', info.messageId);
        
        return info;
        
    } catch (error) {
        logger.error(`Failed to send notification to ${to}:`, error);
        await logNotification('email', to, template, 'failed', null, error.message);
        throw error;
    }
}

async function logNotification(type, recipient, template, status, messageId, error = null) {
    try {
        // TODO: Log to database
        logger.info('Notification sent:', {
            type,
            recipient,
            template,
            status,
            messageId,
            error,
            timestamp: new Date().toISOString(),
        });
        
        // Store in Redis for quick stats
        if (redisClient) {
            const key = `notification:${type}:${status}:${new Date().toISOString().split('T')[0]}`;
            await redisClient.incr(key);
            await redisClient.expire(key, 86400 * 30); // Keep for 30 days
        }
        
    } catch (error) {
        logger.error('Failed to log notification:', error);
    }
}

// Scheduled job processor (runs every minute)
setInterval(async () => {
    if (!redisClient) return;
    
    try {
        const keys = await redisClient.keys('scheduled:*');
        
        for (const key of keys) {
            const jobData = await redisClient.get(key);
            if (!jobData) continue;
            
            const job = JSON.parse(jobData);
            const scheduledTime = new Date(job.scheduledAt);
            
            if (scheduledTime <= new Date()) {
                // Send the email
                await sendNotification(job);
                
                // Delete the job
                await redisClient.del(key);
                
                logger.info(`Processed scheduled email job: ${key}`);
            }
        }
    } catch (error) {
        logger.error('Error processing scheduled jobs:', error);
    }
}, 60000); // Run every minute

// Error handling middleware
app.use((err, req, res, next) => {
    logger.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

// Start server
const server = app.listen(config.port, () => {
    logger.info(`🚀 Notification Service running on port ${config.port}`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    logger.info('SIGTERM signal received: closing HTTP server');
    server.close(() => {
        logger.info('HTTP server closed');
    });
    
    if (redisClient) {
        await redisClient.quit();
        logger.info('Redis connection closed');
    }
    
    process.exit(0);
});

module.exports = app;