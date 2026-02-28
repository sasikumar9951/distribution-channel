import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';

// Mock rate limiter
const mockMiddleware = jest.fn((req, res, next) => next());
const mockLimiter = jest.fn(() => mockMiddleware);

jest.unstable_mockModule('../../utils/rate-limiter.js', () => ({
    limiters: {
        lenient: mockLimiter,
        moderate: mockLimiter,
        strict: mockLimiter,
        bruteForce: mockLimiter
    }
}));

// Mock DB pool
const mockClient = {
    query: jest.fn(),
    release: jest.fn()
};
const mockPool = {
    query: jest.fn(),
    connect: jest.fn().mockResolvedValue(mockClient)
};

let app;

describe('Freight Management Routes', () => {
    beforeEach(async () => {
        jest.clearAllMocks();

        // Import router factory dynamically AFTER mocking
        const freightManagementRouterMod = await import('../../routes/freight-management.js');
        const freightManagementRouterFactory = freightManagementRouterMod.default;

        app = express();
        app.use(express.json());
        app.use('/api/freight-management', freightManagementRouterFactory(mockPool));
    });

    describe('GET /api/freight-management/orders', () => {
        it('should return paginated orders', async () => {
            const mockRows = [{ id: 1, order_date: '2023-01-01', status: 'ASSIGNED' }];
            mockPool.query
                .mockResolvedValueOnce({ rows: mockRows }) // For orders query
                .mockResolvedValueOnce({ rows: [{ count: '1' }] }); // For count query

            const response = await request(app).get('/api/freight-management/orders');

            expect(response.status).toBe(200);
            expect(response.body.data).toEqual(mockRows);
            expect(response.body.pagination.total).toBe(1);
        });

        it('should handle filters', async () => {
            mockPool.query
                .mockResolvedValueOnce({ rows: [] })
                .mockResolvedValueOnce({ rows: [{ count: '0' }] });

            const response = await request(app).get('/api/freight-management/orders?status=ASSIGNED&carrier_id=1&source_location=A&destination_location=B');

            expect(response.status).toBe(200);
            expect(mockPool.query).toHaveBeenCalledWith(
                expect.stringContaining('AND fs.status = $1'),
                expect.arrayContaining(['ASSIGNED', '1', '%A%', '%B%'])
            );
        });

        it('should handle errors', async () => {
            mockPool.query.mockRejectedValue(new Error('DB Error'));
            const response = await request(app).get('/api/freight-management/orders');
            expect(response.status).toBe(500);
            expect(response.body.error).toBe('DB Error');
        });
    });

    describe('GET /api/freight-management/orders/:id', () => {
        it('should return order details and timeline', async () => {
            const mockOrder = { id: 1, items: 'Product A' };
            const mockTimeline = [{ status: 'ASSIGNED', notes: 'First' }];

            mockPool.query
                .mockResolvedValueOnce({ rows: [mockOrder] })
                .mockResolvedValueOnce({ rows: mockTimeline });

            const response = await request(app).get('/api/freight-management/orders/1');

            expect(response.status).toBe(200);
            expect(response.body.order).toEqual(mockOrder);
            expect(response.body.timeline).toEqual(mockTimeline);
        });

        it('should return 404 if order not found', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [] });
            const response = await request(app).get('/api/freight-management/orders/999');
            expect(response.status).toBe(404);
        });

        it('should handle errors', async () => {
            mockPool.query.mockRejectedValue(new Error('DB Error'));
            const response = await request(app).get('/api/freight-management/orders/1');
            expect(response.status).toBe(500);
        });
    });

    describe('POST /api/freight-management/orders/:id/assign-carrier', () => {
        it('should assign a carrier to a new shipment', async () => {
            mockClient.query
                .mockResolvedValueOnce({ rows: [] }) // No existing shipment
                .mockResolvedValueOnce({ rows: [{ id: 100 }] }) // Create shipment
                .mockResolvedValueOnce({}); // Add timeline

            const response = await request(app)
                .post('/api/freight-management/orders/1/assign-carrier')
                .send({ carrier_id: 1, estimated_delivery: '2023-01-10' });

            expect(response.status).toBe(200);
            expect(response.body.shipment_id).toBe(100);
            expect(mockClient.release).toHaveBeenCalled();
        });

        it('should update an existing shipment', async () => {
            mockClient.query
                .mockResolvedValueOnce({ rows: [{ id: 100 }] }) // Existing shipment
                .mockResolvedValueOnce({}) // Update shipment
                .mockResolvedValueOnce({}); // Add timeline

            const response = await request(app)
                .post('/api/freight-management/orders/1/assign-carrier')
                .send({ carrier_id: 1 });

            expect(response.status).toBe(200);
            expect(response.body.shipment_id).toBe(100);
        });

        it('should return 400 if carrier_id is missing', async () => {
            const response = await request(app)
                .post('/api/freight-management/orders/1/assign-carrier')
                .send({});
            expect(response.status).toBe(400);
        });
    });

    describe('PUT /api/freight-management/orders/:id/track', () => {
        it('should update shipment tracking', async () => {
            mockClient.query
                .mockResolvedValueOnce({ rows: [{ id: 100 }] }) // Get shipment
                .mockResolvedValueOnce({ rows: [{ id: 100, status: 'IN_TRANSIT' }] }) // Update shipment
                .mockResolvedValueOnce({}); // Add timeline

            const response = await request(app)
                .put('/api/freight-management/orders/1/track')
                .send({ status: 'IN_TRANSIT', current_location: 'City A' });

            expect(response.status).toBe(200);
            expect(response.body.shipment.status).toBe('IN_TRANSIT');
        });

        it('should return 404 if shipment not found', async () => {
            mockClient.query.mockResolvedValueOnce({ rows: [] });
            const response = await request(app).put('/api/freight-management/orders/1/track').send({ status: 'IN_TRANSIT' });
            expect(response.status).toBe(404);
        });
    });

    describe('POST /api/freight-management/orders/:id/confirm-delivery', () => {
        it('should confirm delivery', async () => {
            mockClient.query
                .mockResolvedValueOnce({ rows: [{ id: 100 }] }) // Get shipment
                .mockResolvedValueOnce({ rows: [{ id: 100, status: 'DELIVERED' }] }) // Update shipment
                .mockResolvedValueOnce({}); // Add timeline

            const response = await request(app)
                .post('/api/freight-management/orders/1/confirm-delivery')
                .send({ actual_delivery: '2023-01-11' });

            expect(response.status).toBe(200);
            expect(response.body.shipment.status).toBe('DELIVERED');
        });
    });

    describe('GET /api/freight-management/stats', () => {
        it('should return stats', async () => {
            mockPool.query
                .mockResolvedValueOnce({ rows: [{ count: 5 }] }) // active
                .mockResolvedValueOnce({ rows: [{ count: 10 }] }) // delivered
                .mockResolvedValueOnce({ rows: [{ count: 2 }] }) // delayed
                .mockResolvedValueOnce({ rows: [{ avg_days: 3 }] }); // avg time

            const response = await request(app).get('/api/freight-management/stats');

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                active_shipments: 5,
                delivered: 10,
                delayed: 2,
                avg_delivery_time: 3
            });
        });
    });
});
