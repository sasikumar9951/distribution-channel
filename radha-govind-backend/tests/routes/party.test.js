import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import axios from 'axios';
import partyRouterFactory from '../../routes/party.js';
import { limiters } from '../../utils/rate-limiter.js';

jest.spyOn(axios, 'get');
jest.spyOn(limiters, 'moderate').mockImplementation(() => (req, res, next) => next());
jest.spyOn(limiters, 'lenient').mockImplementation(() => (req, res, next) => next());

describe('Party routes', () => {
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

        const router = partyRouterFactory(mockPool);
        app = express();
        app.use(express.json());
        app.use('/api/party', router);

        jest.clearAllMocks();
        process.env.GOOGLE_MAPS_API_KEY = 'test_key';
    });

    it('should return paginated party list', async () => {
        mockClient.query
            .mockResolvedValueOnce({ rows: [{ id: 1, pname: 'Party A' }] }) // dataQuery
            .mockResolvedValueOnce({ rows: [{ count: '1' }] }); // countQuery

        const response = await request(app).get('/api/party?page=1');

        expect(response.status).toBe(200);
        expect(response.body.data).toHaveLength(1);
        expect(response.body.totalCount).toBe(1);
        expect(mockClient.query).toHaveBeenCalledTimes(2);
    });

    it('should suggest manufacturer from history', async () => {
        mockClient.query.mockResolvedValueOnce({
            rows: [{ fromParty: 'HistParty', fromAddress: 'HistAddr' }]
        });

        const response = await request(app).get('/api/party/suggest-manufacturer?destination=salem');

        expect(response.status).toBe(200);
        expect(response.body.source).toBe('history');
        expect(response.body.items[0].name).toBe('HistParty');
    });

    it('should suggest manufacturer from internal DB if history misses', async () => {
        mockClient.query
            .mockResolvedValueOnce({ rows: [] }) // history
            .mockResolvedValueOnce({ rows: [{ name: 'DBParty', address: 'DBAddr' }] }) // party DB
            .mockResolvedValueOnce({ rows: [{ count: '1' }] }); // count DB

        const response = await request(app).get('/api/party/suggest-manufacturer?destination=salem');

        expect(response.status).toBe(200);
        expect(response.body.source).toBe('database');
        expect(response.body.items[0].name).toBe('DBParty');
    });

    it('should suggest manufacturer from Google Places fallback', async () => {
        mockClient.query
            .mockResolvedValueOnce({ rows: [] }) // history
            .mockResolvedValueOnce({ rows: [] }) // party DB
            .mockResolvedValueOnce({ rows: [{ count: '0' }] }) // party DB count
            .mockResolvedValueOnce({ rows: [] }) // master_data
            .mockResolvedValueOnce({ rows: [{ count: '0' }] }); // master_data count

        axios.get.mockResolvedValueOnce({
            data: { results: [{ name: 'GoogleParty', formatted_address: 'GoogleAddr' }] }
        });

        const response = await request(app).get('/api/party/suggest-manufacturer?destination=salem');

        expect(response.status).toBe(200);
        expect(response.body.source).toBe('google');
        expect(response.body.items[0].name).toBe('GoogleParty');
    });

    it('should handle error when fetching paginated party list', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('DB Error'));
        const response = await request(app).get('/api/party?page=1');
        expect(response.status).toBe(500);
        expect(response.body.message).toBe('Failed to get party data!');
    });

    it('should return 400 if destination is missing for suggest-manufacturer', async () => {
        const response = await request(app).get('/api/party/suggest-manufacturer');
        expect(response.status).toBe(400);
        expect(response.body.error).toBe('destination is required');
    });

    it('should suggest from master_data if party DB misses', async () => {
        mockClient.query
            .mockResolvedValueOnce({ rows: [] }) // history
            .mockResolvedValueOnce({ rows: [] }) // party DB
            .mockResolvedValueOnce({ rows: [{ count: '0' }] }) // count party DB
            .mockResolvedValueOnce({ rows: [{ name: 'MDParty', address: 'MDAddr' }] }) // master_data
            .mockResolvedValueOnce({ rows: [{ count: '1' }] }); // count master_data

        const response = await request(app).get('/api/party/suggest-manufacturer?destination=salem&state=TN');

        expect(response.status).toBe(200);
        expect(response.body.source).toBe('database');
        expect(response.body.items[0].name).toBe('MDParty');
    });

    it('should return 404 if no suggestions found and no API key', async () => {
        delete process.env.GOOGLE_MAPS_API_KEY;
        mockClient.query
            .mockResolvedValueOnce({ rows: [] }) // history
            .mockResolvedValueOnce({ rows: [] }) // party DB
            .mockResolvedValueOnce({ rows: [{ count: '0' }] }) // count party DB
            .mockResolvedValueOnce({ rows: [] }) // master_data
            .mockResolvedValueOnce({ rows: [{ count: '0' }] }); // count master_data

        const response = await request(app).get('/api/party/suggest-manufacturer?destination=nowhere');

        expect(response.status).toBe(404);
        expect(response.body.error).toContain('GOOGLE_MAPS_API_KEY not configured');
    });

    it('should return empty items if Google Places finds nothing', async () => {
        mockClient.query
            // Mock empty results for all DB queries
            .mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ count: '0' }] })
            .mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ count: '0' }] });

        axios.get.mockResolvedValueOnce({ data: { results: [] } });

        const response = await request(app).get('/api/party/suggest-manufacturer?destination=nowhere');

        expect(response.status).toBe(200);
        expect(response.body.source).toBe('none');
        expect(response.body.items).toHaveLength(0);
    });

    it('should handle general error during suggest-manufacturer', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('Suggest DB Fatal'));
        const response = await request(app).get('/api/party/suggest-manufacturer?destination=fail');
        expect(response.status).toBe(500);
        expect(response.body.error).toBe('Suggestion search failed');
    });

    it('should update party successfully', async () => {
        mockClient.query.mockResolvedValueOnce({
            rows: [{ id: 1, pname: 'Updated Party' }]
        });

        const response = await request(app).put('/api/party/1').send({ pname: 'Updated Party' });

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.pname).toBe('Updated Party');
    });

    it('should return 404 when updating non-existent party', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [] });
        const response = await request(app).put('/api/party/999').send({ pname: 'Updated Party' });
        expect(response.status).toBe(404);
    });

    it('should handle error when updating party', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('Update failed'));
        const response = await request(app).put('/api/party/1').send({ pname: 'Updated Party' });
        expect(response.status).toBe(500);
    });

    it('should delete party successfully', async () => {
        mockClient.query.mockResolvedValueOnce({ rowCount: 1 });

        const response = await request(app).delete('/api/party/1');

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
    });

    it('should return 404 when deleting non-existent party', async () => {
        mockClient.query.mockResolvedValueOnce({ rowCount: 0 });
        const response = await request(app).delete('/api/party/999');
        expect(response.status).toBe(404);
    });

    it('should handle error when deleting party', async () => {
        mockClient.query.mockRejectedValueOnce(new Error('Delete failed'));
        const response = await request(app).delete('/api/party/1');
        expect(response.status).toBe(500);
    });
});
