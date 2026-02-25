import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import transportRouterFactory from '../../routes/transport.js';
import { limiters } from '../../utils/rate-limiter.js';

jest.spyOn(limiters, 'moderate').mockImplementation(() => (req, res, next) => next());
jest.spyOn(limiters, 'lenient').mockImplementation(() => (req, res, next) => next());

describe('Transport routes', () => {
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

        const router = transportRouterFactory(mockPool);
        app = express();
        app.use(express.json());
        app.use('/api/transport', router);

        jest.clearAllMocks();
    });

    it('should GET all transporters successfully', async () => {
        mockClient.query
            .mockResolvedValueOnce({ rows: [{ id: 1, tname: 'Trans1' }] })
            .mockResolvedValueOnce({ rows: [{ count: '1' }] });

        const response = await request(app).get('/api/transport?page=1');

        expect(response.status).toBe(200);
        expect(response.body.data).toHaveLength(1);
        expect(response.body.totalCount).toBe(1);
    });

    it('should handle errors in GET /', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('DB Error'));

        const response = await request(app).get('/api/transport');

        expect(response.status).toBe(500);
        expect(response.body.error).toBe('DB Error');
    });

    it('should CREATE a transporter successfully', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1, tname: 'New Trans' }] });

        const response = await request(app)
            .post('/api/transport')
            .send({ tname: 'New Trans', city: 'City' });

        expect(response.status).toBe(201);
        expect(response.body.message).toBe('Added!');
        expect(response.body.data.tname).toBe('New Trans');
    });

    it('should handle errors in POST /', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('Insert Error'));

        const response = await request(app).post('/api/transport').send({ tname: 'Fail' });

        expect(response.status).toBe(500);
        expect(response.body.error).toBe('Failed to add');
    });

    it('should UPDATE a transporter successfully', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1, tname: 'Updated Trans' }] });

        const response = await request(app)
            .put('/api/transport/1')
            .send({ tname: 'Updated Trans' });

        expect(response.status).toBe(200);
        expect(response.body.message).toBe('Updated');
    });

    it('should return 404 on UPDATE if not found', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [] });

        const response = await request(app).put('/api/transport/999').send({});

        expect(response.status).toBe(404);
        expect(response.body.error).toBe('Not found');
    });

    it('should DELETE a transporter successfully', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });

        const response = await request(app).delete('/api/transport/1');

        expect(response.status).toBe(200);
        expect(response.body.message).toBe('Deleted');
    });

    it('should return 404 on DELETE if not found', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [] });

        const response = await request(app).delete('/api/transport/999');

        expect(response.status).toBe(404);
        expect(response.body.error).toBe('Not found');
    });
});
