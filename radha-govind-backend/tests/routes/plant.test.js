import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import axios from 'axios';
import plantRouterFactory from '../../routes/plant.js';
import { limiters } from '../../utils/rate-limiter.js';

jest.spyOn(axios, 'get');
jest.spyOn(limiters, 'moderate').mockImplementation(() => (req, res, next) => next());
jest.spyOn(limiters, 'lenient').mockImplementation(() => (req, res, next) => next());

describe('Plant routes', () => {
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

        const router = plantRouterFactory(mockPool);
        app = express();
        app.use(express.json());
        app.use('/api/plant', router);

        jest.clearAllMocks();
        process.env.GOOGLE_MAPS_API_KEY = 'test_key';
    });

    it('should fetch paginated plant list', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1, name: 'Plant A' }], rowCount: 1 });

        const response = await request(app).get('/api/plant');

        expect(response.status).toBe(200);
        expect(response.body.data).toHaveLength(1);
    });

    it('should fetch nearby plants from history and DB', async () => {
        // history
        mockClient.query.mockResolvedValueOnce({ rows: [{ fromParty: 'HistPlant', pmt: 100 }] });
        // internal DB (one distant, one close, one name match)
        mockClient.query.mockResolvedValueOnce({
            rows: [
                { name: 'DBPlant', coords: '10,10' }, // Very distant
                { name: 'ClosePlant', coords: '13.0827,80.2707', location: 'Chennai' }, // Close (Chennai)
                { name: 'NamePlant', location: 'salem' } // Name match
            ]
        });

        // Mock google API response for fallback
        axios.get.mockResolvedValueOnce({
            data: { results: [{ name: 'GooglePlant', formatted_address: 'GoogleAddr' }] }
        });

        // 13.0827, 80.2707 is Chennai lat/lng
        const response = await request(app).get('/api/plant/nearby?lat=13.0827&lng=80.2707&destination=salem');

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.suggestions).toBeDefined();

        const sources = response.body.suggestions.map(s => s.source);
        expect(sources).toContain('HISTORY');
        expect(sources).toContain('INTERNAL_DB');
        expect(sources).toContain('GOOGLE_API');
    });

    it('should return 400 for nearby plants if params missing', async () => {
        const response = await request(app).get('/api/plant/nearby?lat=10');
        expect(response.status).toBe(400);
    });

    it('should return 404 when updating non-existent plant', async () => {
        mockClient.query.mockResolvedValueOnce({ rowCount: 0 });

        const response = await request(app).put('/api/plant/999').send({ name: 'Update' });

        expect(response.status).toBe(404);
    });

    it('should delete a plant successfully', async () => {
        mockClient.query.mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 1 }] });

        const response = await request(app).delete('/api/plant/1');

        expect(response.status).toBe(200);
        expect(response.body.message).toBe('Deleted successfully');
    });
});
