/**
 * Message routes for the notification service
 */

const express = require('express');
const router = express.Router();

// Mock message templates
const messageTemplates = {
    booking_confirmed: {
        kk: {
            title: 'Бронирование подтверждено',
            body: 'Сіздің {{date}} күні {{time}} уақытта {{service}} қызметіне бронированиеңыз расталды. Мастер: {{master}}'
        },
        ru: {
            title: 'Бронирование подтверждено',
            body: 'Ваше бронирование на {{date}} в {{time}} на услугу {{service}} подтверждено. Мастер: {{master}}'
        },
        en: {
            title: 'Booking Confirmed',
            body: 'Your booking for {{service}} on {{date}} at {{time}} has been confirmed. Master: {{master}}'
        }
    },
    booking_reminder: {
        kk: {
            title: 'Бронирование еске салту',
            body: 'Ертең {{time}} уақытта {{service}} қызметіне жақындауыңызды еске саламыз. Мастер: {{master}}'
        },
        ru: {
            title: 'Напоминание о бронировании',
            body: 'Напоминаем о вашем визите завтра в {{time}} на услугу {{service}}. Мастер: {{master}}'
        },
        en: {
            title: 'Booking Reminder',
            body: 'Reminder: you have an appointment tomorrow at {{time}} for {{service}}. Master: {{master}}'
        }
    },
    booking_cancelled: {
        kk: {
            title: 'Бронирование жойылды',
            body: 'Сіздің {{date}} күні {{time}} уақыттағы бронированиеңыз жойылды.'
        },
        ru: {
            title: 'Бронирование отменено',
            body: 'Ваше бронирование на {{date}} в {{time}} было отменено.'
        },
        en: {
            title: 'Booking Cancelled',
            body: 'Your booking on {{date}} at {{time}} has been cancelled.'
        }
    }
};

// Send notification
router.post('/send', (req, res) => {
    const { userId, tenantId, type, data, language = 'kk' } = req.body;

    if (!userId || !tenantId || !type) {
        return res.status(400).json({
            error: 'Missing required fields: userId, tenantId, type'
        });
    }

    // Get template for the notification type
    const template = messageTemplates[type];
    if (!template) {
        return res.status(400).json({
            error: `Unknown notification type: ${type}`
        });
    }

    const langTemplate = template[language] || template.kk;
    
    // Replace placeholders in template
    let title = langTemplate.title;
    let body = langTemplate.body;
    
    if (data) {
        Object.keys(data).forEach(key => {
            const placeholder = `{{${key}}}`;
            title = title.replace(new RegExp(placeholder, 'g'), data[key]);
            body = body.replace(new RegExp(placeholder, 'g'), data[key]);
        });
    }

    // Create notification
    const notification = {
        id: Date.now().toString(),
        userId,
        tenantId,
        type,
        title,
        message: body,
        data,
        read: false,
        createdAt: new Date(),
        sentAt: new Date()
    };

    res.json({
        message: 'Notification sent successfully',
        notification
    });
});

// Send bulk notifications
router.post('/send-bulk', (req, res) => {
    const { notifications } = req.body;

    if (!Array.isArray(notifications)) {
        return res.status(400).json({
            error: 'notifications must be an array'
        });
    }

    const results = notifications.map(notificationData => {
        const { userId, tenantId, type, data, language = 'kk' } = notificationData;

        if (!userId || !tenantId || !type) {
            return {
                success: false,
                error: 'Missing required fields: userId, tenantId, type'
            };
        }

        const template = messageTemplates[type];
        if (!template) {
            return {
                success: false,
                error: `Unknown notification type: ${type}`
            };
        }

        const langTemplate = template[language] || template.kk;
        
        let title = langTemplate.title;
        let body = langTemplate.body;
        
        if (data) {
            Object.keys(data).forEach(key => {
                const placeholder = `{{${key}}}`;
                title = title.replace(new RegExp(placeholder, 'g'), data[key]);
                body = body.replace(new RegExp(placeholder, 'g'), data[key]);
            });
        }

        return {
            success: true,
            notification: {
                id: Date.now().toString() + Math.random(),
                userId,
                tenantId,
                type,
                title,
                message: body,
                data,
                read: false,
                createdAt: new Date(),
                sentAt: new Date()
            }
        };
    });

    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;

    res.json({
        message: `Sent ${successful} notifications, ${failed} failed`,
        results,
        summary: {
            successful,
            failed,
            total: notifications.length
        }
    });
});

// Get available notification types
router.get('/templates', (req, res) => {
    const templates = Object.keys(messageTemplates).map(type => ({
        type,
        languages: Object.keys(messageTemplates[type]),
        sample: messageTemplates[type].kk
    }));

    res.json({
        templates,
        availableLanguages: ['kk', 'ru', 'en']
    });
});

// Test notification template
router.post('/test-template', (req, res) => {
    const { type, language = 'kk', data = {} } = req.body;

    const template = messageTemplates[type];
    if (!template) {
        return res.status(400).json({
            error: `Unknown notification type: ${type}`
        });
    }

    const langTemplate = template[language] || template.kk;
    
    let title = langTemplate.title;
    let body = langTemplate.body;
    
    // Replace placeholders with sample data
    const sampleData = {
        date: '2024-01-21',
        time: '10:00',
        service: 'Стрижка и укладка',
        master: 'Айдана Жумабаева',
        ...data
    };

    Object.keys(sampleData).forEach(key => {
        const placeholder = `{{${key}}}`;
        title = title.replace(new RegExp(placeholder, 'g'), sampleData[key]);
        body = body.replace(new RegExp(placeholder, 'g'), sampleData[key]);
    });

    res.json({
        type,
        language,
        rendered: {
            title,
            body
        },
        template: langTemplate,
        sampleData
    });
});

module.exports = router;
