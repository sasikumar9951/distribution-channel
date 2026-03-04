import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import { limiters } from '../../utils/rate-limiter.js';

jest.spyOn(limiters, 'moderate').mockImplementation(() => (req, res, next) => next());
jest.spyOn(limiters, 'lenient').mockImplementation(() => (req, res, next) => next());

// For ESM in Jest, use unstable_mockModule before dynamic import
jest.unstable_mockModule('../../utils/twilio.js', () => ({
    updateWhatsAppDeliveryStatus: jest.fn().mockResolvedValue()
}));

// Dynamically import the router factory so it uses the mocked module
const { default: twilioWebhookRouterFactory } = await import('../../routes/twilio-webhook.js');
const twilioUtils = await import('../../utils/twilio.js');

describe('Twilio Webhook routes', () => {
    let app;
    let mockClient;
    let mockPool;

    beforeEach(() => {
        mockClient = {
            query: jest.fn(),
            release: jest.fn(),
        };
        mockPool = {
            connect: jest.fn().mockResolvedValue(mockClient),
            query: jest.fn()
        };

        const router = twilioWebhookRouterFactory(mockPool);
        app = express();
        app.use(express.json());
        app.use('/api/twilio', router);

        jest.clearAllMocks();
    });

    it('should process webhook successfully without errors', async () => {
        twilioUtils.updateWhatsAppDeliveryStatus.mockResolvedValueOnce();

        const response = await request(app)
            .post('/api/twilio/webhook')
            .send({ MessageSid: 'mock_sid', MessageStatus: 'delivered' });

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(twilioUtils.updateWhatsAppDeliveryStatus).toHaveBeenCalledWith('mock_sid', 'delivered', mockPool);
    });

    it('should return 400 if MessageSid is missing', async () => {
        const response = await request(app)
            .post('/api/twilio/webhook')
            .send({});

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('MessageSid is required');
    });

    it('should log and update DB if message failed with errorCode', async () => {
        twilioUtils.updateWhatsAppDeliveryStatus.mockResolvedValueOnce();
        mockClient.query.mockResolvedValueOnce({});

        const response = await request(app)
            .post('/api/twilio/webhook')
            .send({
                MessageSid: 'mock_sid',
                MessageStatus: 'failed',
                ErrorCode: '123',
                ErrorMessage: 'Failed to deliver'
            });

        expect(response.status).toBe(200);
        expect(mockClient.query).toHaveBeenCalledWith(expect.any(String), ['failed', '[123] Failed to deliver', 'mock_sid']);
    });

    it('should return 500 on webhook processing error', async () => {
        twilioUtils.updateWhatsAppDeliveryStatus.mockRejectedValueOnce(new Error('Process error'));

        const response = await request(app)
            .post('/api/twilio/webhook')
            .send({ MessageSid: 'mock_sid', MessageStatus: 'delivered' });

        expect(response.status).toBe(500);
        expect(response.body.error).toBe('Process error');
    });

    it('should return webhook status in GET /webhook/status', async () => {
        mockPool.query.mockResolvedValueOnce({
            rows: [{ total_sends: 10, delivered: 8, failed: 2, sent: 0, last_update: 'now' }]
        });

        process.env.TWILIO_ACCOUNT_SID = 'test';
        process.env.TWILIO_AUTH_TOKEN = 'test';
        process.env.TWILIO_WHATSAPP_FROM = 'test';

        const response = await request(app).get('/api/twilio/webhook/status');

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('ok');
        expect(response.body.twilio_configured).toBe('test');
        expect(response.body.recent_activity_24h.total_sends).toBe(10);
    });

    it('should return 500 on status check error', async () => {
        mockPool.query.mockRejectedValueOnce(new Error('Query error'));

        const response = await request(app).get('/api/twilio/webhook/status');

        expect(response.status).toBe(500);
        expect(response.body.error).toBe('Query error');
    });
});
