import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import dashboardRouterFactory from '../../routes/dashboard.js';
import { limiters } from '../../utils/rate-limiter.js';

jest.spyOn(limiters, 'lenient').mockImplementation(() => (req, res, next) => next());

describe('Dashboard routes', () => {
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

        const router = dashboardRouterFactory(mockPool);
        app = express();
        app.use(express.json());
        app.use('/api/dashboard', router);

        jest.clearAllMocks();
    });

    it('should return dashboard stats successfully', async () => {
        // Mock responses for the 5 queries
        mockClient.query
            .mockResolvedValueOnce({ rows: [{ count: '10' }] }) // totalCustomers
            .mockResolvedValueOnce({ rows: [{ count: '20' }] }) // totalOrders
            .mockResolvedValueOnce({ rows: [{ count: '5' }] }) // totalManufacturers
            .mockResolvedValueOnce({ rows: [{ count: '15' }] }) // totalSavedRoutes
            .mockResolvedValueOnce({ rows: [{ count: '3' }] }) // pendingQuotations
            .mockResolvedValueOnce({ rows: [{ sum: '5000' }] }); // totalRevenue

        const response = await request(app).get('/api/dashboard/stats');

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.customers).toBe(10);
        expect(response.body.orders).toBe(20);
        expect(response.body.manufacturers).toBe(5);
        expect(response.body.savedRoutes).toBe(15);
        expect(response.body.pendingQuotations).toBe(3);
        expect(response.body.revenue).toBe(5000);
        expect(mockClient.query).toHaveBeenCalledTimes(6);
    });

    it('should handle missing tables gracefully for savedRoutes, pendingQuotations, revenue', async () => {
        mockClient.query
            .mockResolvedValueOnce({ rows: [{ count: '10' }] }) // totalCustomers
            .mockResolvedValueOnce({ rows: [{ count: '20' }] }) // totalOrders
            .mockResolvedValueOnce({ rows: [{ count: '5' }] }) // totalManufacturers
            .mockRejectedValueOnce(new Error('Table missing')) // totalSavedRoutes error
            .mockRejectedValueOnce(new Error('Table missing')) // pendingQuotations error
            .mockRejectedValueOnce(new Error('Syntax error')); // totalRevenue error

        const response = await request(app).get('/api/dashboard/stats');

        expect(response.status).toBe(200);
        expect(response.body.savedRoutes).toBe(0);
        expect(response.body.pendingQuotations).toBe(0);
        expect(response.body.revenue).toBe(0);
    });

    it('should return 500 on core query failure', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('DB Error on customers'));

        const response = await request(app).get('/api/dashboard/stats');

        expect(response.status).toBe(500);
        expect(response.body.error).toBe('Failed to fetch stats');
    });
});
