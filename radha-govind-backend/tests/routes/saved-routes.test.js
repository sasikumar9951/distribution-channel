import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import savedRoutesFactory from '../../routes/saved-routes.js';
import { limiters } from '../../utils/rate-limiter.js';

jest.spyOn(limiters, 'moderate').mockImplementation(() => (req, res, next) => next());
jest.spyOn(limiters, 'lenient').mockImplementation(() => (req, res, next) => next());

describe('Saved-Routes routes', () => {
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

        const router = savedRoutesFactory(mockPool);

        app = express();
        app.use(express.json());
        app.use('/api/saved-routes', router);

        jest.clearAllMocks();
    });

    it('should fail to save route without origin/destination', async () => {
        const response = await request(app).post('/api/saved-routes').send({ origin: 'A' });
        expect(response.status).toBe(400);
    });

    it('should save a public route', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1, origin: 'A', destination: 'B', is_public: true, share_token: 'uuid' }] });

        const response = await request(app).post('/api/saved-routes').send({ origin: 'A', destination: 'B', is_public: true });

        expect(response.status).toBe(201);
        expect(response.body.data.is_public).toBe(true);
        expect(response.body.data.share_token).toBe('uuid');
    });

    it('should return 500 if database fails on save', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('DB Error'));
        const response = await request(app).post('/api/saved-routes').send({ origin: 'A', destination: 'B' });
        expect(response.status).toBe(500);
        expect(response.body.message).toBe('Failed to save route');
    });

    it('should get paginated saved routes', async () => {
        mockClient.query
            .mockResolvedValueOnce({ rows: [{ id: 1 }] }) // data
            .mockResolvedValueOnce({ rows: [{ count: 1 }] }); // count

        const response = await request(app).get('/api/saved-routes');
        expect(response.status).toBe(200);
        expect(response.body.data).toHaveLength(1);
        expect(response.body.totalCount).toBe(1);
    });

    it('should return 500 if database fails on fetch all', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('DB Error'));
        const response = await request(app).get('/api/saved-routes');
        expect(response.status).toBe(500);
        expect(response.body.message).toBe('Failed to fetch routes');
    });

    it('should fetch single route by id', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1, origin: 'A' }] });
        const response = await request(app).get('/api/saved-routes/1');
        expect(response.status).toBe(200);
        expect(response.body.data.id).toBe(1);
    });

    it('should return 404 for non-existent route id', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [] });
        const response = await request(app).get('/api/saved-routes/999');
        expect(response.status).toBe(404);
    });

    it('should return 500 if database fails on fetch by id', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('DB Error'));
        const response = await request(app).get('/api/saved-routes/1');
        expect(response.status).toBe(500);
    });

    it('should fetch public share token', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1, is_public: true, share_token: '123' }] });

        const response = await request(app).get('/api/saved-routes/share/token/123');
        expect(response.status).toBe(200);
        expect(response.body.data.share_token).toBe('123');
    });

    it('should return 404 for invalid share token', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [] });

        const response = await request(app).get('/api/saved-routes/share/token/invalid');
        expect(response.status).toBe(404);
    });

    it('should return 500 if database fails on share token fetch', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('DB Error'));
        const response = await request(app).get('/api/saved-routes/share/token/123');
        expect(response.status).toBe(500);
    });

    it('should regenerate share token', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1, is_public: true, share_token: 'new-uuid' }] });
        const response = await request(app).put('/api/saved-routes/1/regenerate-token');
        expect(response.status).toBe(200);
        expect(response.body.data.share_token).toBe('new-uuid');
    });

    it('should return 404 when regenerating token for non-existent route', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [] });
        const response = await request(app).put('/api/saved-routes/999/regenerate-token');
        expect(response.status).toBe(404);
    });

    it('should return 500 if database fails on regenerate token', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('DB Error'));
        const response = await request(app).put('/api/saved-routes/1/regenerate-token');
        expect(response.status).toBe(500);
    });

    it('should revoke share token', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1, is_public: false, share_token: null }] });

        const response = await request(app).put('/api/saved-routes/1/revoke-token');
        expect(response.status).toBe(200);
        expect(response.body.data.share_token).toBe(null);
    });

    it('should return 404 when revoking token for non-existent route', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [] });
        const response = await request(app).put('/api/saved-routes/999/revoke-token');
        expect(response.status).toBe(404);
    });

    it('should return 500 if database fails on revoke token', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('DB Error'));
        const response = await request(app).put('/api/saved-routes/1/revoke-token');
        expect(response.status).toBe(500);
    });

    it('should safely delete a route', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });

        const response = await request(app).delete('/api/saved-routes/1');
        expect(response.status).toBe(200);
        expect(response.body.message).toBe('Route deleted');
    });

    it('should return 404 when deleting non-existent route', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [] });
        const response = await request(app).delete('/api/saved-routes/999');
        expect(response.status).toBe(404);
    });

    it('should return 500 if database fails on delete', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('DB Error'));
        const response = await request(app).delete('/api/saved-routes/1');
        expect(response.status).toBe(500);
    });
});
