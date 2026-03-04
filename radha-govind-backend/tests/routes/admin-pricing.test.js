import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import adminPricingRouterFactory from '../../routes/admin-pricing.js';
import { limiters } from '../../utils/rate-limiter.js';

jest.spyOn(limiters, 'moderate').mockImplementation(() => (req, res, next) => next());
jest.spyOn(limiters, 'lenient').mockImplementation(() => (req, res, next) => next());

describe('Admin Pricing routes', () => {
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
        };

        const router = adminPricingRouterFactory(mockPool);
        app = express();
        app.use(express.json());
        app.use('/api/admin-pricing', router);

        jest.clearAllMocks();
    });

    it('should validate missing fields in POST /manufacturer-route-pricing', async () => {
        const response = await request(app)
            .post('/api/admin-pricing/manufacturer-route-pricing')
            .send({});

        expect(response.status).toBe(400);
        expect(response.body.error).toContain('required');
    });

    it('should upsert pricing in POST /manufacturer-route-pricing', async () => {
        mockClient.query.mockResolvedValueOnce({
            rows: [{ manufacturer_name: 'Test', avg_price: 100 }]
        });

        const response = await request(app)
            .post('/api/admin-pricing/manufacturer-route-pricing')
            .send({
                manufacturer_name: 'Test',
                manufacturer_location: 'Loc',
                source_location: 'Src',
                destination_location: 'Dest',
                avg_price: 100,
                min_price: 90,
                max_price: 110,
                total_orders: 5
            });

        expect(response.status).toBe(200);
        expect(response.body.message).toBe('Pricing updated');
        expect(response.body.data.avg_price).toBe(100);
        expect(mockClient.query).toHaveBeenCalledTimes(1);
    });

    it('should handle DB error in POST /manufacturer-route-pricing', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('DB Error'));

        const response = await request(app)
            .post('/api/admin-pricing/manufacturer-route-pricing')
            .send({
                manufacturer_name: 'Test',
                source_location: 'Src',
                destination_location: 'Dest'
            });

        expect(response.status).toBe(500);
        expect(response.body.error).toBe('DB Error');
    });

    it('should get all pricing in GET /manufacturer-route-pricing', async () => {
        mockClient.query.mockResolvedValueOnce({
            rows: [{ manufacturer_name: 'Test', avg_price: 100 }]
        });

        const response = await request(app).get('/api/admin-pricing/manufacturer-route-pricing');

        expect(response.status).toBe(200);
        expect(response.body.data).toHaveLength(1);
        expect(mockClient.query).toHaveBeenCalledTimes(1);
    });

    it('should handle DB error in GET /manufacturer-route-pricing', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('DB Error'));

        const response = await request(app).get('/api/admin-pricing/manufacturer-route-pricing');

        expect(response.status).toBe(500);
        expect(response.body.error).toBe('DB Error');
    });
});
