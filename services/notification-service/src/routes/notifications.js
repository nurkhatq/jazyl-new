/**
 * Notification routes for the notification service
 */

const express = require('express');
const router = express.Router();

// Mock notification data
const notifications = [
    {
        id: '1',
        tenantId: '550e8400-e29b-41d4-a716-446655440001',
        userId: '650e8400-e29b-41d4-a716-446655440010',
        type: 'booking_confirmed',
        title: 'Бронирование подтверждено',
        message: 'Ваше бронирование на 15 января в 10:00 подтверждено',
        data: {
            bookingId: 'a50e8400-e29b-41d4-a716-446655440001',
            masterName: 'Айдана Жумабаева',
            serviceName: 'Стрижка и укладка'
        },
        read: false,
        createdAt: new Date('2024-01-20T09:00:00Z'),
        sentAt: new Date('2024-01-20T09:00:00Z')
    },
    {
        id: '2',
        tenantId: '550e8400-e29b-41d4-a716-446655440001',
        userId: '650e8400-e29b-41d4-a716-446655440010',
        type: 'reminder',
        title: 'Напоминание о бронировании',
        message: 'У вас запланирован визит завтра в 14:00',
        data: {
            bookingId: 'a50e8400-e29b-41d4-a716-446655440002',
            masterName: 'Айгуль Нуртазина',
            serviceName: 'Маникюр'
        },
        read: false,
        createdAt: new Date('2024-01-19T18:00:00Z'),
        sentAt: new Date('2024-01-19T18:00:00Z')
    }
];

// Get notifications for a user
router.get('/user/:userId', (req, res) => {
    const { userId } = req.params;
    const { limit = 20, offset = 0, unreadOnly = false } = req.query;

    let userNotifications = notifications.filter(n => n.userId === userId);

    if (unreadOnly === 'true') {
        userNotifications = userNotifications.filter(n => !n.read);
    }

    // Sort by creation date (newest first)
    userNotifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Apply pagination
    const total = userNotifications.length;
    const paginatedNotifications = userNotifications.slice(parseInt(offset), parseInt(offset) + parseInt(limit));

    res.json({
        notifications: paginatedNotifications,
        pagination: {
            total,
            limit: parseInt(limit),
            offset: parseInt(offset),
            hasMore: parseInt(offset) + parseInt(limit) < total
        }
    });
});

// Get notification by ID
router.get('/:notificationId', (req, res) => {
    const { notificationId } = req.params;
    const notification = notifications.find(n => n.id === notificationId);

    if (!notification) {
        return res.status(404).json({
            error: 'Notification not found'
        });
    }

    res.json(notification);
});

// Mark notification as read
router.put('/:notificationId/read', (req, res) => {
    const { notificationId } = req.params;
    const notification = notifications.find(n => n.id === notificationId);

    if (!notification) {
        return res.status(404).json({
            error: 'Notification not found'
        });
    }

    notification.read = true;
    notification.readAt = new Date();

    res.json({
        message: 'Notification marked as read',
        notification
    });
});

// Mark all notifications as read for a user
router.put('/user/:userId/read-all', (req, res) => {
    const { userId } = req.params;
    const userNotifications = notifications.filter(n => n.userId === userId && !n.read);

    userNotifications.forEach(notification => {
        notification.read = true;
        notification.readAt = new Date();
    });

    res.json({
        message: `Marked ${userNotifications.length} notifications as read`,
        count: userNotifications.length
    });
});

// Delete notification
router.delete('/:notificationId', (req, res) => {
    const { notificationId } = req.params;
    const notificationIndex = notifications.findIndex(n => n.id === notificationId);

    if (notificationIndex === -1) {
        return res.status(404).json({
            error: 'Notification not found'
        });
    }

    notifications.splice(notificationIndex, 1);

    res.json({
        message: 'Notification deleted successfully'
    });
});

// Get notification statistics for a user
router.get('/user/:userId/stats', (req, res) => {
    const { userId } = req.params;
    const userNotifications = notifications.filter(n => n.userId === userId);

    const stats = {
        total: userNotifications.length,
        unread: userNotifications.filter(n => !n.read).length,
        byType: {}
    };

    // Count by type
    userNotifications.forEach(notification => {
        const type = notification.type;
        if (!stats.byType[type]) {
            stats.byType[type] = 0;
        }
        stats.byType[type]++;
    });

    res.json(stats);
});

module.exports = router;
