import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';

// Mock DB
const mockClient = {
    query: jest.fn(),
    release: jest.fn(),
};
const mockPool = {
    connect: jest.fn().mockResolvedValue(mockClient),
};

// Mock ExcelJS
const mockLoad = jest.fn();
const mockWriteBuffer = jest.fn();
const mockEachRow = jest.fn();
const mockGetRow = jest.fn();

jest.unstable_mockModule('exceljs', () => ({
    default: {
        Workbook: jest.fn().mockImplementation(() => ({
            xlsx: {
                load: mockLoad,
                writeBuffer: mockWriteBuffer
            },
            getWorksheet: jest.fn().mockReturnValue({
                eachRow: mockEachRow,
                getRow: mockGetRow
            }),
            addWorksheet: jest.fn().mockReturnValue({
                addRow: jest.fn(),
                columns: []
            })
        }))
    }
}));

// Mock Rate Limiter
jest.unstable_mockModule('../../utils/rate-limiter.js', () => ({
    limiters: {
        moderate: jest.fn(() => (req, res, next) => next()),
        lenient: jest.fn(() => (req, res, next) => next())
    }
}));

let app;

describe('Master-Data routes', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        mockClient.query.mockReset();
        mockClient.query.mockImplementation(() => Promise.resolve({ rows: [], rowCount: 0 }));

        // Dynamic import after mocks
        const { default: masterDataRouterFactory, downloadCsv } = await import('../../routes/master-data.js');

        app = express();
        app.use(express.json());
        app.use('/api/master-data', masterDataRouterFactory(mockPool));
        app.use('/api/master-data', downloadCsv(mockPool));
    });

    describe('POST /api/master-data/upload', () => {
        it('should fail uploading if no file is provided', async () => {
            const response = await request(app).post('/api/master-data/upload').send({ tableType: 'party' });
            expect(response.status).toBe(400);
            expect(response.body.error).toBe('No file uploaded');
        });

        it('should upload party data successfully', async () => {
            mockLoad.mockResolvedValue({});
            mockEachRow.mockImplementation((cb) => {
                cb({
                    eachCell: (cellCb) => {
                        cellCb({ value: 'Test Party' }, 1);
                        cellCb({ value: '123' }, 2);
                    }
                }, 2);
            });
            mockGetRow.mockReturnValue({
                getCell: jest.fn((col) => ({ value: col === 1 ? 'pname' : 'contactno' }))
            });

            mockClient.query
                .mockResolvedValueOnce({}) // BEGIN
                .mockResolvedValueOnce({}) // INSERT
                .mockResolvedValueOnce({}); // COMMIT

            const response = await request(app)
                .post('/api/master-data/upload')
                .field('tableType', 'party')
                .attach('file', Buffer.from('excel'), 'test.xlsx');

            expect(response.status).toBe(200);
            expect(response.body.count).toBe(1);
        });

        it('should upload freight data successfully', async () => {
            mockLoad.mockResolvedValue({});
            mockEachRow.mockImplementation((cb) => {
                cb({
                    eachCell: (cellCb) => {
                        cellCb({ value: '2023-01-01' }, 1);
                        cellCb({ value: 'Source' }, 2);
                    }
                }, 2);
            });
            mockGetRow.mockReturnValue({
                getCell: jest.fn((col) => ({ value: col === 1 ? 'fDate' : 'fromParty' }))
            });

            const response = await request(app)
                .post('/api/master-data/upload')
                .field('tableType', 'freight')
                .attach('file', Buffer.from('excel'), 'test.xlsx');

            expect(response.status).toBe(200);
        });

        it('should rollback on DB error during upload', async () => {
            mockLoad.mockResolvedValue({});
            mockEachRow.mockImplementation((cb) => {
                cb({ eachCell: (cellCb) => cellCb({ value: 'x' }, 1) }, 2);
            });
            mockGetRow.mockReturnValue({ getCell: jest.fn(() => ({ value: 'pname' })) });

            mockClient.query
                .mockResolvedValueOnce({}) // BEGIN
                .mockRejectedValueOnce(new Error('DB Fail'));

            const response = await request(app)
                .post('/api/master-data/upload')
                .field('tableType', 'party')
                .attach('file', Buffer.from('excel'), 'test.xlsx');

            expect(response.status).toBe(500);
            expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
        });

        it('should return 400 if file is empty', async () => {
            mockLoad.mockResolvedValue({});
            mockEachRow.mockImplementation(() => { });
            const response = await request(app)
                .post('/api/master-data/upload')
                .field('tableType', 'party')
                .attach('file', Buffer.from('excel'), 'test.xlsx');
            expect(response.status).toBe(400);
        });
    });

    describe('GET /api/master-data/download', () => {
        it('should download a CSV successfully', async () => {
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
        });

        it('should handle CSV download error', async () => {
            mockClient.query.mockRejectedValueOnce(new Error('Download Fail'));
            const response = await request(app).get('/api/master-data/download?table=party');
            expect(response.status).toBe(500);
        });
    });

    describe('GET /api/master-data/download-excel/:table', () => {
        it('should download an Excel XLSX buffer successfully', async () => {
            mockClient.query.mockResolvedValueOnce({
                rows: [{ id: 1, pname: 'Example' }]
            });
            mockWriteBuffer.mockResolvedValue(Buffer.from('excel data'));

            const response = await request(app).get('/api/master-data/download-excel/party');

            expect(response.status).toBe(200);
            expect(response.headers['content-type']).toContain('spreadsheetml');
        });

        it('should handle Excel download error', async () => {
            mockClient.query.mockRejectedValueOnce(new Error('Excel Fail'));
            const response = await request(app).get('/api/master-data/download-excel/party');
            expect(response.status).toBe(500);
        });
    });
});
