import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import masterDataRouterFactory, { downloadCsv } from '../../routes/master-data.js';
import ExcelJS from 'exceljs';
import fs from 'node:fs';

import { limiters } from '../../utils/rate-limiter.js';

jest.spyOn(limiters, 'moderate').mockImplementation(() => (req, res, next) => next());
jest.spyOn(limiters, 'lenient').mockImplementation(() => (req, res, next) => next());

describe('Master-Data routes', () => {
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

        const router = masterDataRouterFactory(mockPool);
        const downloadRouter = downloadCsv(mockPool);

        app = express();
        app.use(express.json());
        app.use('/api/master-data', router);
        app.use('/api/master-data', downloadRouter); // the download exports separately

        jest.clearAllMocks();
    });

    it('should fail uploading if no file is provided', async () => {
        const response = await request(app).post('/api/master-data/upload').send({ tableType: 'party' });
        expect(response.status).toBe(400);
        expect(response.body.error).toBe('No file uploaded');
    });

    it('should download a CSV of allowed tables successfully', async () => {
        mockClient.query.mockResolvedValueOnce({
            rows: [{ id: 1, pname: 'Example' }]
        });

        const response = await request(app).get('/api/master-data/download?table=party');

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('text/csv');
        expect(response.text).toContain('Example');
    });

    it('should fail download CSV on invalid table', async () => {
        const response = await request(app).get('/api/master-data/download?table=invalid');
        expect(response.status).toBe(400);
        expect(response.body.error).toBe('table not allowed');
    });

    it('should download an Excel XLSX buffer successfully', async () => {
        mockClient.query.mockResolvedValueOnce({
            rows: [{ id: 1, pname: 'Example' }]
        });

        const response = await request(app).get('/api/master-data/download-excel/party');

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    });

    it('should fail download Excel on invalid table', async () => {
        const response = await request(app).get('/api/master-data/download-excel/invalid');
        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Invalid table');
    });
});
