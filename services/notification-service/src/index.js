/**
 * Notification Service - Push notifications and messaging
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

// Import routes
const notificationRoutes = require('./routes/notifications');
const messageRoutes = require('./routes/messages');

const app = express();
const PORT = process.env.PORT || 8009;

// Middleware
app.use(helmet());
app.use(cors({
    origin: '*', // Configure appropriately for production
    credentials: true
}));
app.use(morgan('combined'));
app.use(express.json());

// Routes
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/messages', messageRoutes);

// Health and info endpoints
app.get('/', (req, res) => {
    res.json({
        service: 'Jazyl Notification Service',
        version: '1.0.0',
        status: 'running',
        description: 'Push notifications and messaging service'
    });
});

app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        service: 'notification-service',
        timestamp: new Date().toISOString()
    });
});

app.get('/metrics', (req, res) => {
    res.json({
        notifications_sent_today: 45,
        notifications_sent_total: 1250,
        active_subscribers: 120,
        delivery_rate: '98.5%'
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Notification Service Error:', err);
    res.status(500).json({
        error: 'Internal server error',
        message: 'Something went wrong in the notification service'
    });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        error: 'Not found',
        message: 'The requested notification endpoint was not found'
    });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`📱 Notification Service running on port ${PORT}`);
    console.log(`📱 Health check: http://localhost:${PORT}/health`);
    console.log(`📱 API docs: http://localhost:${PORT}/`);
});

module.exports = app;