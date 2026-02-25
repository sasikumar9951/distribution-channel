import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import analyticsRouterFactory from '../../routes/analytics.js';

// Setup Express App
const app = express();
app.use(express.json());

// Mock Pool
const mockPool = {
    query: jest.fn()
};

app.use('/api/analytics', analyticsRouterFactory(mockPool));

describe('Analytics routes', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('GET /api/analytics/quotation', () => {
        it('should return 400 for invalid period', async () => {
            const response = await request(app).get('/api/analytics/quotation?period=century');
            expect(response.status).toBe(400);
            expect(response.body.error).toContain('Invalid period');
        });

        it('should fetch quotation summary and timeseries data', async () => {
            // Mock db results: first call summary, second call timeseries
            mockPool.query
                .mockResolvedValueOnce({ rows: [{ total_quotations: "10", total_sent: "5" }] })
                .mockResolvedValueOnce({ rows: [{ period: "2023-01-01", total_sent: "2" }] });

            const response = await request(app)
                .get('/api/analytics/quotation?period=month&start_date=2023-01-01&end_date=2023-12-31');

            expect(response.status).toBe(200);
            expect(response.body.summary.total_quotations).toBe("10");
            expect(response.body.timeseries[0].period).toBe("2023-01-01");

            // Check query filters
            expect(mockPool.query).toHaveBeenCalledTimes(2);
            expect(mockPool.query.mock.calls[0][1]).toEqual(['2023-01-01 00:00:00', '2023-12-31 23:59:59']);
            expect(mockPool.query.mock.calls[1][1]).toEqual(['2023-01-01 00:00:00', '2023-12-31 23:59:59']);
        });

        it('should return 500 on db error', async () => {
            mockPool.query.mockRejectedValue(new Error('DB Error'));
            const response = await request(app).get('/api/analytics/quotation');
            expect(response.status).toBe(500);
            expect(response.body.error).toBe('DB Error');
        });
    });

    describe('GET /api/analytics/mail-replies', () => {
        it('should fetch mail replies analytics', async () => {
            mockPool.query
                .mockResolvedValueOnce({ rows: [{ status: 'Opened', count: '5' }] }) // status
                .mockResolvedValueOnce({ rows: [{ avg_response_hours: '2' }] }) // responseTime
                .mockResolvedValueOnce({ rows: [{ total_replies: '10' }] }); // stats

            const response = await request(app).get('/api/analytics/mail-replies');

            expect(response.status).toBe(200);
            expect(response.body.status_breakdown[0].status).toBe('Opened');
            expect(response.body.response_time.avg_response_hours).toBe('2');
            expect(response.body.stats.total_replies).toBe('10');
            expect(mockPool.query).toHaveBeenCalledTimes(3);
        });
    });

    describe('GET /api/analytics/routes', () => {
        it('should fetch route analytics', async () => {
            mockPool.query
                .mockResolvedValueOnce({ rows: [{ origin: 'A', destination: 'B', times_used: '5' }] })
                .mockResolvedValueOnce({ rows: [{ accessibility: 'Public', count: '3' }] })
                .mockResolvedValueOnce({ rows: [{ total_routes: '15' }] });

            const response = await request(app).get('/api/analytics/routes?start_date=2024-01-01');

            expect(response.status).toBe(200);
            expect(response.body.top_routes[0].origin).toBe('A');
            expect(mockPool.query).toHaveBeenCalledTimes(3);
        });
    });

    describe('GET /api/analytics/freight', () => {
        it('should fetch freight analytics', async () => {
            mockPool.query
                .mockResolvedValueOnce({ rows: [{ status: 'DELIVERED', count: '20' }] })
                .mockResolvedValueOnce({ rows: [{ avg_delivery_days: '4' }] })
                .mockResolvedValueOnce({ rows: [{ carrier_name: 'FastCarrier', shipments: '10' }] });

            const response = await request(app).get('/api/analytics/freight');

            expect(response.status).toBe(200);
            expect(response.body.carrier_performance[0].carrier_name).toBe('FastCarrier');
            expect(mockPool.query).toHaveBeenCalledTimes(3);
        });
    });

    describe('GET /api/analytics/revenue', () => {
        it('should fetch revenue analytics', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [{ period: '2023-01-01', revenue: '5000' }] });

            const response = await request(app).get('/api/analytics/revenue?period=month');

            expect(response.status).toBe(200);
            expect(response.body.timeseries[0].revenue).toBe('5000');
        });

        it('should handle invalid period', async () => {
            const response = await request(app).get('/api/analytics/revenue?period=decade');
            expect(response.status).toBe(400);
        });
    });

    describe('GET /api/analytics/sample', () => {
        it('should return sample mock data', async () => {
            const response = await request(app).get('/api/analytics/sample');
            expect(response.status).toBe(200);
            expect(response.body.revenue).toBeDefined();
        });
    });

    describe('GET /api/analytics/dashboard-summary', () => {
        it('should fetch dashboard summary', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [{ quotations_created: '50' }] });

            const response = await request(app).get('/api/analytics/dashboard-summary?days=7');

            expect(response.status).toBe(200);
            expect(response.body.summary.quotations_created).toBe('50');
            expect(response.body.period_days).toBe(7);
            expect(mockPool.query).toHaveBeenCalledTimes(1);
        });

        it('should use default 30 days', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [{ quotations_created: '100' }] });

            const response = await request(app).get('/api/analytics/dashboard-summary');

            expect(response.status).toBe(200);
            expect(response.body.period_days).toBe(30);
        });
    });
});
