import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';

// Mock DB pool
const mockClient = {
    query: jest.fn(),
    release: jest.fn()
};
const mockPool = {
    query: jest.fn(),
    connect: jest.fn().mockResolvedValue(mockClient)
};

// Mock child_process for python spawn
const mockOn = jest.fn();
const mockStdoutOn = jest.fn();
const mockStderrOn = jest.fn();
const mockSpawn = jest.fn(() => ({
    stdout: { on: mockStdoutOn },
    stderr: { on: mockStderrOn },
    on: mockOn
}));

// Mock fs for existsSync
const mockExistsSync = jest.fn().mockReturnValue(false);

jest.unstable_mockModule('node:child_process', () => ({
    spawn: mockSpawn
}));

jest.unstable_mockModule('node:fs', () => ({
    default: {
        existsSync: mockExistsSync
    },
    existsSync: mockExistsSync
}));

let app;

describe('Freight routes', () => {
    beforeEach(async () => {
        jest.clearAllMocks();

        // Import router factory dynamically AFTER mocking
        const freightRouterMod = await import('../../routes/freight.js');
        const freightRouterFactory = freightRouterMod.default;

        app = express();
        app.use(express.json());
        app.use('/api/freight', freightRouterFactory(mockPool));
    });

    describe('GET /api/freight', () => {
        it('should return paginated freight list', async () => {
            mockClient.query
                .mockResolvedValueOnce({ rows: [{ id: 1, toParty: 'A' }] }) // the query
                .mockResolvedValueOnce({ rows: [{ count: '10' }] }); // the count

            const response = await request(app).get('/api/freight?page=1');
            expect(response.status).toBe(200);
            expect(response.body.data[0].toParty).toBe('A');
            expect(response.body.pagination.total).toBe(10);
            expect(mockClient.release).toHaveBeenCalled();
        });

        it('should handle db error', async () => {
            mockClient.query.mockRejectedValue(new Error('DB Error'));
            const response = await request(app).get('/api/freight');
            expect(response.status).toBe(500);
            expect(response.body.error).toBe('Database error');
        });
    });

    describe('GET /api/freight/history', () => {
        it('should return history if direct match found', async () => {
            mockClient.query.mockResolvedValueOnce({
                rows: [{ fromParty: 'B', pmt: 100, fDate: '2023-01-01', distance: 10 }]
            });
            const response = await request(app).get('/api/freight/history?destination=City');
            expect(response.status).toBe(200);
            expect(response.body.found).toBe(true);
            expect(response.body.data.price).toBe(100);
        });

        it('should return history with smart fallback match', async () => {
            mockClient.query
                .mockResolvedValueOnce({ rows: [] }) // no direct match
                .mockResolvedValueOnce({
                    rows: [{ fromParty: 'C', pmt: 200, fDate: '2023-01-01', distance: 20 }]
                }); // smart fallback match

            const response = await request(app).get('/api/freight/history?destination=Suguna Foods');
            expect(response.status).toBe(200);
            expect(response.body.found).toBe(true);
            expect(response.body.data.price).toBe(200);
        });

        it('should return found:false if no destination', async () => {
            const response = await request(app).get('/api/freight/history');
            expect(response.status).toBe(200);
            expect(response.body.found).toBe(false);
        });
    });

    describe('POST /api/freight', () => {
        it('should add new freight', async () => {
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 100 }] });
            const response = await request(app)
                .post('/api/freight')
                .send({ fDate: '2023-01-01', fromParty: 'A', toParty: 'B', pmt: 100 });
            expect(response.status).toBe(201);
            expect(response.body.success).toBe(true);
            expect(response.body.data.id).toBe(100);
        });
    });

    describe('POST /api/freight/calculate', () => {
        it('should return 400 if validation fails', async () => {
            const response = await request(app).post('/api/freight/calculate').send({});
            expect(response.status).toBe(400);
        });

        it('should return calculated cost from python script', async () => {
            mockOn.mockImplementation((event, cb) => {
                if (event === 'close') cb(0); // Exit code 0
            });
            mockStdoutOn.mockImplementation((event, cb) => {
                if (event === 'data') cb(JSON.stringify({ estimated_cost: 500, base_rate: 400 }));
            });

            const response = await request(app)
                .post('/api/freight/calculate')
                .send({ distance_km: 100, fuel_price: 90 });

            expect(response.status).toBe(200);
            expect(response.body.estimatedCost).toBe(500);
            expect(response.body.source).toBe('PYTHON_MODEL');
        });

        it('should handle python script error', async () => {
            mockOn.mockImplementation((event, cb) => {
                if (event === 'close') cb(1); // Exit code 1
            });
            const response = await request(app)
                .post('/api/freight/calculate')
                .send({ distance_km: 100, fuel_price: 90 });
            expect(response.status).toBe(500);
        });
    });

    describe('POST /api/freight/train-model', () => {
        it('should return trained status', async () => {
            mockOn.mockImplementation((event, cb) => {
                if (event === 'close') cb(0);
            });
            mockStdoutOn.mockImplementation((event, cb) => {
                if (event === 'data') cb(JSON.stringify({ accuracy: 0.9 }));
            });

            const response = await request(app).post('/api/freight/train-model');
            expect(response.status).toBe(200);
            expect(response.body.status).toBe('trained');
        });
    });

    describe('POST /api/freight/predict', () => {
        it('should fallback to rule-based if model does not exist', async () => {
            mockExistsSync.mockReturnValueOnce(false);
            const response = await request(app)
                .post('/api/freight/predict')
                .send({ distance_km: 100, vehicle_type: 'Mini Truck' });

            expect(response.status).toBe(200);
            expect(response.body.source).toBe('rule-based');
            expect(response.body.estimatedCost).toBeDefined();
        });

        it('should use ML predictor if model exists', async () => {
            mockExistsSync.mockReturnValueOnce(true);
            mockOn.mockImplementation((event, cb) => {
                if (event === 'close') cb(0);
            });
            mockStdoutOn.mockImplementation((event, cb) => {
                if (event === 'data') cb(JSON.stringify({ predicted_cost: 1500 }));
            });

            const response = await request(app)
                .post('/api/freight/predict')
                .send({ distance_km: 100, vehicle_type: 'Truck' });

            expect(response.status).toBe(200);
            expect(response.body.source).toBe('ml');
            expect(response.body.estimatedCost).toBe(1500);
        });
    });

    describe('DELETE /api/freight/:id', () => {
        it('should delete existing freight', async () => {
            mockClient.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] });
            const response = await request(app).delete('/api/freight/1');
            expect(response.status).toBe(200);
            expect(response.body.message).toBe('Deleted successfully');
        });

        it('should return 404 for non-existent freight', async () => {
            mockClient.query.mockResolvedValueOnce({ rowCount: 0 });
            const response = await request(app).delete('/api/freight/999');
            expect(response.status).toBe(404);
        });
    });

    describe('PUT /api/freight/:id', () => {
        it('should update existing freight', async () => {
            mockClient.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1, pmt: 200 }] });
            const response = await request(app).put('/api/freight/1').send({ pmt: 200 });
            expect(response.status).toBe(200);
            expect(response.body.data.pmt).toBe(200);
        });

        it('should return 404 if freight not found', async () => {
            mockClient.query.mockResolvedValueOnce({ rowCount: 0 });
            const response = await request(app).put('/api/freight/999').send({ pmt: 200 });
            expect(response.status).toBe(404);
        });
    });
});
