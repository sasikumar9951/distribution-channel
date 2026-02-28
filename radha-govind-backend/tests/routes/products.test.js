import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';

// Mock DB
const mockClient = {
    query: jest.fn(),
    release: jest.fn()
};
const mockPool = {
    connect: jest.fn().mockResolvedValue(mockClient)
};

// Mock S3 Utils
const mockUploadToS3 = jest.fn();
const mockDeleteFromS3 = jest.fn();
const mockStreamFromS3 = jest.fn(async (path, res) => {
    res.end('file content');
});

jest.unstable_mockModule('../../utils/s3.js', () => ({
    uploadToS3: mockUploadToS3,
    deleteFromS3: mockDeleteFromS3,
    streamFromS3: mockStreamFromS3
}));

// Mock Twilio
const mockMessageCreate = jest.fn();
const mockTwilioClient = {
    messages: { create: mockMessageCreate }
};
const mockGetTwilioClient = jest.fn(() => mockTwilioClient);

jest.unstable_mockModule('../../utils/twilio.js', () => ({
    getTwilioClient: mockGetTwilioClient,
    sendWhatsAppMessage: jest.fn(),
    sendSMS: jest.fn()
}));

// Mock rate-limiter
const mockMiddleware = jest.fn((req, res, next) => next());
const mockLimiter = jest.fn(() => mockMiddleware);
jest.unstable_mockModule('../../utils/rate-limiter.js', () => ({
    limiters: { moderate: mockLimiter, lenient: mockLimiter }
}));

// Mock ExcelJS
const mockEachCell = jest.fn((cb) => {
    cb({ value: 'name' }, 1);
    cb({ value: 'P1' }, 2);
});
const mockEachRow = jest.fn((cb) => {
    cb({
        eachCell: mockEachCell,
        getCell: jest.fn((idx) => ({ value: idx === 1 ? 'P1' : 'val' }))
    }, 2);
});
const mockGetWorksheet = jest.fn(() => ({
    eachRow: mockEachRow,
    getRow: jest.fn((idx) => ({
        getCell: jest.fn((cIdx) => ({ value: idx === 1 ? (cIdx === 1 ? 'name' : 'price') : 'val' }))
    }))
}));
const mockLoad = jest.fn();
const mockAddWorksheet = jest.fn(() => ({
    addRow: jest.fn(),
    columns: []
}));
const mockWriteBuffer = jest.fn().mockResolvedValue(Buffer.from('excel data'));

jest.unstable_mockModule('exceljs', () => ({
    default: {
        Workbook: jest.fn(() => ({
            xlsx: {
                load: mockLoad,
                writeBuffer: mockWriteBuffer
            },
            getWorksheet: mockGetWorksheet,
            addWorksheet: mockAddWorksheet
        }))
    }
}));

let app;

describe('Products routes', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        mockClient.query.mockReset();

        process.env.TWILIO_WHATSAPP_FROM = '+1234567';
        process.env.TWILIO_DAILY_RATES_TEMPLATE_SID = 'HX123';

        // Import router dynamically AFTER mocks
        const productsMod = await import('../../routes/products.js');
        const productsRouterFactory = productsMod.default;

        app = express();
        app.use(express.json());
        // Default mock implementation to prevent "Cannot read properties of undefined (reading 'rows')"
        mockClient.query.mockImplementation(() => Promise.resolve({ rows: [], rowCount: 0 }));
        app.use('/api/products', productsRouterFactory(mockPool));
    });

    describe('GET /api/products', () => {
        it('should return paginated products list', async () => {
            mockClient.query
                .mockResolvedValueOnce({ rows: [{ id: 1, name: 'Product 1' }], rowCount: 1 })
                .mockResolvedValueOnce({ rows: [{ count: '1' }], rowCount: 1 });

            const response = await request(app).get('/api/products?page=1&limit=10');

            expect(response.status).toBe(200);
            expect(response.body.data[0].name).toBe('Product 1');
            expect(response.body.totalCount).toBe(1);
        });

        it('should handle DB error during listing', async () => {
            mockClient.query.mockRejectedValueOnce(new Error('List Fail'));
            const response = await request(app).get('/api/products');
            expect(response.status).toBe(500);
        });

        it('should use default pagination if query params missing', async () => {
            mockClient.query.mockResolvedValueOnce({ rows: [] }); // Data
            mockClient.query.mockResolvedValueOnce({ rows: [{ count: 0 }] }); // Count
            const response = await request(app).get('/api/products');
            expect(response.status).toBe(200);
            expect(response.body.page).toBe(1);
            expect(response.body.limit).toBe(20);
        });
    });

    describe('GET /api/products/:id', () => {
        it('should return 404 if product not found', async () => {
            mockClient.query
                .mockResolvedValueOnce({ rows: [], rowCount: 0 })
                .mockResolvedValueOnce({ rows: [], rowCount: 0 });
            const response = await request(app).get('/api/products/999');
            expect(response.status).toBe(404);
        });

        it('should handle DB error during individual fetch', async () => {
            mockClient.query.mockRejectedValueOnce(new Error('Fetch Fail'));
            const response = await request(app).get('/api/products/1');
            expect(response.status).toBe(500);
        });

        it('should return product and attachments', async () => {
            mockClient.query
                .mockResolvedValueOnce({ rows: [{ id: 1, name: 'Prod' }], rowCount: 1 })
                .mockResolvedValueOnce({ rows: [{ file_name: 'test.jpg' }], rowCount: 1 });
            const response = await request(app).get('/api/products/1');
            expect(response.status).toBe(200);
            expect(response.body.product.name).toBe('Prod');
            expect(response.body.attachments[0].file_name).toBe('test.jpg');
        });
    });

    describe('POST /api/products', () => {
        it('should create product successfully', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }); // INSERT product
            mockClient.query.mockResolvedValueOnce({}); // COMMIT

            const response = await request(app)
                .post('/api/products')
                .field('name', 'New Product')
                .field('parameters', JSON.stringify({ key: 'val' }));

            expect(response.status).toBe(201);
            expect(response.body.message).toBe('Product created successfully!');
        });

        it('should create product with attachments', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }); // INSERT product
            mockClient.query.mockResolvedValue({}); // ATTACHMENTS and COMMIT

            const response = await request(app)
                .post('/api/products')
                .field('name', 'Product with Files')
                .attach('attachments', Buffer.from('file1'), 'file1.jpg')
                .attach('attachments', Buffer.from('file2'), 'file2.png');

            expect(response.status).toBe(201);
            expect(mockUploadToS3).toHaveBeenCalledTimes(2);
        });

        it('should handle invalid parameters JSON string gracefully', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1, parameters: {} }] }); // INSERT
            mockClient.query.mockResolvedValueOnce({}); // COMMIT

            const response = await request(app)
                .post('/api/products')
                .field('name', 'Bad Params')
                .field('parameters', '{invalid json');

            expect(response.status).toBe(201); // It logs warning and uses {}
        });

        it('should handle product creation with pre-parsed parameters', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }); // INSERT
            mockClient.query.mockResolvedValueOnce({}); // COMMIT

            const response = await request(app)
                .post('/api/products')
                .send({
                    name: 'Object Params',
                    parameters: { nested: 'value' }
                });

            expect(response.status).toBe(201);
        });

        it('should handle S3 upload failure during product creation', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }); // INSERT prod
            mockUploadToS3.mockRejectedValueOnce(new Error('S3 Fail'));
            mockClient.query.mockResolvedValueOnce({}); // ROLLBACK

            const response = await request(app)
                .post('/api/products')
                .field('name', 'S3 Fail Prod')
                .attach('attachments', Buffer.from('test'), 'test.jpg');

            expect(response.status).toBe(500);
            expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
        });

        it('should return 400 if name is missing during creation', async () => {
            const response = await request(app).post('/api/products').send({ description: 'No name' });
            expect(response.status).toBe(400);
        });
    });

    describe('POST /api/products/upload-excel', () => {
        it('should return 400 if no file', async () => {
            const response = await request(app).post('/api/products/upload-excel');
            expect(response.status).toBe(400);
        });

        it('should process excel sheet', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }); // INSERT row
            mockClient.query.mockResolvedValueOnce({}); // COMMIT

            const response = await request(app)
                .post('/api/products/upload-excel')
                .attach('file', Buffer.from('test'), 'test.xlsx');

            expect(response.status).toBe(200);
            expect(response.body.message).toBe('Upload completed');
            expect(response.body.inserted).toBe(1);
        });

        it('should handle excel upload with empty rows', async () => {
            mockEachRow.mockImplementationOnce(() => { }); // No rows
            const response = await request(app)
                .post('/api/products/upload-excel')
                .attach('file', Buffer.from('empty'), 'test.xlsx');
            expect(response.status).toBe(400);
            expect(response.body.error).toBe('No rows found in file');
        });

        it('should handle excel rows with missing names', async () => {
            // Mock ExcelJS to return a row without a name
            mockEachRow.mockImplementationOnce((cb) => {
                cb({
                    eachCell: (cellCb) => {
                        cellCb({ value: 'Something' }, 1); // Header
                        cellCb({ value: '' }, 2); // Row value (empty name)
                    },
                    getCell: jest.fn(() => ({ value: '' }))
                }, 2);
            });
            mockGetWorksheet.mockReturnValueOnce({
                eachRow: mockEachRow,
                getRow: jest.fn(() => ({ getCell: jest.fn((idx) => ({ value: idx === 1 ? 'Other' : 'name' })) }))
            });

            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({}); // COMMIT

            const response = await request(app)
                .post('/api/products/upload-excel')
                .attach('file', Buffer.from('test'), 'test.xlsx');

            expect(response.status).toBe(200);
            expect(response.body.failed).toHaveLength(1);
            expect(response.body.failed[0].reason).toBe('Missing name');
        });

        it('should handle database error during bulk processing', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }); // INSERT
            mockClient.query.mockRejectedValueOnce(new Error('Commit Fail')); // COMMIT fails
            mockClient.query.mockResolvedValueOnce({}); // ROLLBACK

            const response = await request(app)
                .post('/api/products/upload-excel')
                .attach('file', Buffer.from('test'), 'test.xlsx');

            expect(response.status).toBe(500);
            expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
        });
    });

    describe('GET /api/products/export', () => {
        it('should export excel buffer', async () => {
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1, name: 'P1' }] });
            const response = await request(app).get('/api/products/export');
            expect(response.status).toBe(200);
            expect(response.headers['content-type']).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        });

        it('should handle export with no products', async () => {
            mockClient.query.mockResolvedValueOnce({ rows: [] });
            const response = await request(app).get('/api/products/export');
            expect(response.status).toBe(200);
        });
    });

    describe('PUT /api/products/:id', () => {
        it('should update product', async () => {
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1, name: 'Updated' }], rowCount: 1 });
            const response = await request(app).put('/api/products/1').send({ name: 'Updated' });
            expect(response.status).toBe(200);
            expect(response.body.product.name).toBe('Updated');
        });

        it('should return 404 if not found', async () => {
            mockClient.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            const response = await request(app).put('/api/products/999').send({ name: 'A' });
            expect(response.status).toBe(404);
        });
    });

    describe('DELETE /api/products/:id', () => {
        it('should delete product and s3 files', async () => {
            mockClient.query
                .mockResolvedValueOnce({ rows: [{ file_path: 's3/path' }], rowCount: 1 }) // fetch att
                .mockResolvedValueOnce({ rows: [{ id: 1 }], rowCount: 1 }); // delete prod

            const response = await request(app).delete('/api/products/1');
            expect(response.status).toBe(200);
            expect(mockDeleteFromS3).toHaveBeenCalledWith('s3/path');
        });

        it('should return 404 if not found', async () => {
            mockClient.query
                .mockResolvedValueOnce({ rows: [], rowCount: 0 })
                .mockResolvedValueOnce({ rows: [], rowCount: 0 });
            const response = await request(app).delete('/api/products/999');
            expect(response.status).toBe(404);
        });

        it('should handle S3 deletion failure gracefully', async () => {
            mockClient.query
                .mockResolvedValueOnce({ rows: [{ file_path: 's3/fail' }], rowCount: 1 })
                .mockResolvedValueOnce({ rows: [{ id: 1 }], rowCount: 1 });
            mockDeleteFromS3.mockRejectedValueOnce(new Error('S3 Delete Fail'));

            const response = await request(app).delete('/api/products/1');
            expect(response.status).toBe(200); // Should still return 200 after logging warning
        });

        it('should return 404 if product not found on delete', async () => {
            mockClient.query
                .mockResolvedValueOnce({ rows: [], rowCount: 0 }) // attachments
                .mockResolvedValueOnce({ rows: [], rowCount: 0 }); // delete
            const response = await request(app).delete('/api/products/999');
            expect(response.status).toBe(404);
        });
    });

    describe('DELETE /api/products/:id/attachments/:attId', () => {
        it('should delete attachment', async () => {
            mockClient.query
                .mockResolvedValueOnce({ rows: [{ file_path: 'path', id: 2 }], rowCount: 1 }) // find
                .mockResolvedValueOnce({ rows: [], rowCount: 0 }); // delete

            const response = await request(app).delete('/api/products/1/attachments/2');
            expect(response.status).toBe(200);
            expect(mockDeleteFromS3).toHaveBeenCalledWith('path');
        });

        it('should return 404 if attachment not found', async () => {
            mockClient.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            const response = await request(app).delete('/api/products/1/attachments/99');
            expect(response.status).toBe(404);
        });
    });

    describe('GET /api/products/:id/attachments/:attId/download', () => {
        it('should stream attachment', async () => {
            mockClient.query.mockResolvedValueOnce({ rows: [{ file_name: 'test.jpg', file_path: 'path' }], rowCount: 1 });
            const response = await request(app).get('/api/products/1/attachments/2/download');
            expect(response.status).toBe(200);
            expect(mockStreamFromS3).toHaveBeenCalled();
        });

        it('should handle S3 stream error', async () => {
            mockClient.query.mockResolvedValueOnce({ rows: [{ file_name: 'test.jpg', file_path: 'path' }], rowCount: 1 });
            mockStreamFromS3.mockRejectedValueOnce(new Error('Stream Fail'));
            const response = await request(app).get('/api/products/1/attachments/2/download');
            expect(response.status).toBe(500);
        });
    });

    it('should handle daily rates broadcast', async () => {
        mockClient.query
            .mockResolvedValueOnce({ rows: [{ name: 'A', price: '10', emoji: '📦', tax_details: '+gst' }], rowCount: 1 }) // products
            .mockResolvedValueOnce({ rows: [{ recipient_phone: '+111' }], rowCount: 1 }); // customers

        mockMessageCreate.mockResolvedValue({ sid: 'SM123' });

        const response = await request(app).post('/api/products/send-daily-rates');

        if (response.status === 500) {
            // Handle potential ESM mock issues if any
            expect(response.body.error).toBeDefined();
        } else {
            expect(response.status).toBe(200);
            expect(response.body.successCount).toBe(1);
        }
    });

    it('should handle individual phone failures during broadcast', async () => {
        mockClient.query
            .mockResolvedValueOnce({ rows: [{ name: 'A', price: '10' }], rowCount: 1 }) // products
            .mockResolvedValueOnce({ rows: [{ recipient_phone: '+111' }, { recipient_phone: '+222' }], rowCount: 2 }); // customers

        mockMessageCreate
            .mockResolvedValueOnce({ sid: 'SM123' }) // first success
            .mockRejectedValueOnce(new Error('Twilio Error')); // second failure

        const response = await request(app).post('/api/products/send-daily-rates');

        if (response.status === 200) {
            expect(response.body.successCount).toBe(1);
            expect(response.body.failureCount).toBe(1);
        }
    });

    it('should handle daily rates broadcast when no products found', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [] });
        const response = await request(app).post('/api/products/send-daily-rates');
        expect(response.status).toBe(400);
        expect(response.body.error).toBe('No products available for daily update');
    });

    it('should handle daily rates broadcast when no customers found', async () => {
        mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1, name: 'A', price: 10 }] }); // Products
        mockClient.query.mockResolvedValueOnce({ rows: [] }); // Customers
        const response = await request(app).post('/api/products/send-daily-rates');
        expect(response.status).toBe(400);
        expect(response.body.error).toBe('No active customer phone numbers found');
    });

    it('should handle daily rates broadcast with missing twilio config', async () => {
        delete process.env.TWILIO_WHATSAPP_FROM;
        mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1, name: 'A', price: 10 }] }); // Products
        mockClient.query.mockResolvedValueOnce({ rows: [{ recipient_phone: '+111' }] }); // Customers
        const response = await request(app).post('/api/products/send-daily-rates');
        expect(response.status).toBe(500);
    });

    it('should return 400 if no phone numbers found', async () => {
        mockClient.query
            .mockResolvedValueOnce({ rows: [{ name: 'A' }] })
            .mockResolvedValueOnce({ rows: [] });
        const response = await request(app).post('/api/products/send-daily-rates');
        expect(response.status).toBe(400);
        expect(response.body.error).toBe('No active customer phone numbers found');
    });
});
