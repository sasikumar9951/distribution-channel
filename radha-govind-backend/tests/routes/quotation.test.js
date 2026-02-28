import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';

// Mock all utilities
const mockSendMail = jest.fn().mockResolvedValue({ messageId: 'msg-1' });
const mockGeneratePdf = jest.fn().mockResolvedValue(Buffer.from('pdf content'));
const mockSchedule = jest.fn().mockResolvedValue('job-1');
const mockCancelSchedule = jest.fn().mockResolvedValue(true);
const mockGetActiveJobs = jest.fn().mockReturnValue([]);
const mockCreateReminder = jest.fn().mockResolvedValue({ id: 1 });
const mockSendWhatsApp = jest.fn().mockResolvedValue({ sid: 'wa-1' });
const mockGeneratePresignedUrl = jest.fn().mockResolvedValue('http://s3.com/pdf');
const mockUploadToS3 = jest.fn().mockResolvedValue({});
const mockCreateToken = jest.fn().mockResolvedValue({ token: 'token-1' });
const mockVerifyToken = jest.fn().mockResolvedValue({ valid: true, quotationId: 1 });
const mockBuildUrl = jest.fn().mockReturnValue('http://feedback.com/1');
const mockGetTokenStatus = jest.fn().mockResolvedValue({ status: 'active' });

jest.unstable_mockModule('../../utils/mailer.js', () => ({ sendMail: mockSendMail }));
jest.unstable_mockModule('../../utils/quotation-pdf-generator.js', () => ({ generateQuotationPdf: mockGeneratePdf }));
jest.unstable_mockModule('../../utils/scheduler.js', () => ({
    scheduleQuotation: mockSchedule,
    cancelScheduledQuotation: mockCancelSchedule,
    getActiveJobs: mockGetActiveJobs
}));
jest.unstable_mockModule('../../utils/reminder-scheduler.js', () => ({ createReminder: mockCreateReminder }));
jest.unstable_mockModule('../../utils/twilio.js', () => ({ sendQuotationViaWhatsApp: mockSendWhatsApp }));
jest.unstable_mockModule('../../utils/media-upload.js', () => ({ generatePresignedUrl: mockGeneratePresignedUrl }));
jest.unstable_mockModule('../../utils/s3.js', () => ({ uploadToS3: mockUploadToS3 }));
jest.unstable_mockModule('../../utils/tokens.js', () => ({
    createFeedbackToken: mockCreateToken,
    verifyFeedbackToken: mockVerifyToken,
    buildFeedbackUrl: mockBuildUrl,
    getTokenStatus: mockGetTokenStatus
}));

const mockMiddleware = jest.fn((req, res, next) => next());
const mockLimiter = jest.fn(() => mockMiddleware);
jest.unstable_mockModule('../../utils/rate-limiter.js', () => ({
    limiters: { moderate: mockLimiter, lenient: mockLimiter }
}));

// Mock multer
jest.unstable_mockModule('multer', () => {
    const multer = () => ({
        array: (name) => (req, res, next) => {
            // For testing, if it's a multipart request, supertest might not have 
            // populated req.body yet because we're mocking the parser.
            // We'll trust the test to provide req.body if it's JSON, 
            // but for multipart we need to be careful.
            req.files = req.files || [];
            next();
        }
    });
    multer.diskStorage = () => ({});
    multer.memoryStorage = () => ({});
    return { default: multer };
});

// Mock DB pool
const commonQueryMock = (sql, params) => {
    console.log('SQL:', sql, params); // Uncomment for deep debugging
    if (sql.includes('BEGIN') || sql.includes('COMMIT') || sql.includes('ROLLBACK')) {
        return Promise.resolve({ rows: [], rowCount: 0 });
    }
    if (sql.includes('INSERT INTO quotations')) {
        return Promise.resolve({ rows: [{ id: 1, subject: 'Test', from_email: 'from@test.com' }], rowCount: 1 });
    }
    if (sql.includes('SELECT id, recipient_phone FROM quotation_recipients')) {
        return Promise.resolve({ rows: [], rowCount: 0 });
    }
    if (sql.includes('INSERT INTO quotation_recipients')) {
        return Promise.resolve({ rows: [{ id: 10 }], rowCount: 1 });
    }
    if (sql.includes('SELECT feedback_token FROM quotation_recipients')) {
        return Promise.resolve({ rows: [{ feedback_token: 'token-1' }], rowCount: 1 });
    }
    if (sql.includes('SELECT * FROM quotations WHERE id')) {
        return Promise.resolve({ rows: [{ id: 1, subject: 'Test', price: 100, origin: 'A', destination: 'B', pdf_s3_key: 'key.pdf' }], rowCount: 1 });
    }
    if (sql.includes('SELECT * FROM quotation_recipients WHERE quotation_id')) {
        return Promise.resolve({ rows: [{ id: 10, recipient_email: 'test@test.com', recipient_name: 'Test User' }], rowCount: 1 });
    }
    if (sql.includes('SELECT * FROM quotation_attachments WHERE quotation_id=$1')) {
        return Promise.resolve({ rows: [{ id: 20, file_name: 'test.pdf' }], rowCount: 1 });
    }
    if (sql.includes('SELECT * FROM quotation_feedback WHERE quotation_id=$1')) {
        return Promise.resolve({ rows: [{ id: 100, feedback_type: 'Interested', recipient_id: 10 }], rowCount: 1 });
    }
    if (sql.includes('SELECT * FROM mail_replies WHERE quotation_id=$1')) {
        return Promise.resolve({ rows: [], rowCount: 0 });
    }
    if (sql.includes('SELECT COUNT(*) as total FROM quotation_recipients')) {
        return Promise.resolve({ rows: [{ total: 1 }], rowCount: 1 });
    }
    if (sql.includes('SELECT * FROM quotation_feedback fb')) {
        return Promise.resolve({ rows: [{ id: 100, feedback_type: 'Quote Accepted', recipient_id: 10, recipient_email: 'test@test.com' }], rowCount: 1 });
    }
    if (sql.includes('SELECT * FROM quotation_reminders WHERE quotation_id=$1')) {
        return Promise.resolve({ rows: [{ id: 30, reminder_type: 'Followup' }], rowCount: 1 });
    }
    if (sql.includes('SELECT * FROM quotation_whatsapp_sends WHERE quotation_id=$1')) {
        return Promise.resolve({ rows: [{ id: 40, recipient_phone: '123' }], rowCount: 1 });
    }
    if (sql.includes('FROM manufacturer_pricing_history mph')) {
        return Promise.resolve({ rows: [{ id: 50, final_price: 500 }], rowCount: 1 });
    }
    if (sql.includes('FROM manufacturer_pricing_history')) {
        return Promise.resolve({ rows: [{ total_orders: 1, avg_final_price: 500 }], rowCount: 1 });
    }
    if (sql.includes('SELECT id, subject, status, created_at, updated_at')) {
        return Promise.resolve({ rows: [{ id: 1, subject: 'Test' }], rowCount: 1 });
    }
    if (sql.includes('SELECT COUNT(*) as total_failures')) {
        return Promise.resolve({ rows: [{ total_failures: 0 }], rowCount: 1 });
    }
    if (sql.includes('INSERT INTO quotation_feedback')) {
        return Promise.resolve({ rows: [{ id: 1 }], rowCount: 1 });
    }
    if (sql.includes('INSERT INTO manufacturer_pricing_history')) {
        return Promise.resolve({ rows: [{ id: 1 }], rowCount: 1 });
    }
    if (sql.includes('INSERT INTO manufacturer_route_pricing')) {
        return Promise.resolve({ rows: [{ id: 1 }], rowCount: 1 });
    }
    if (sql.includes('UPDATE quotations SET status')) {
        return Promise.resolve({ rows: [], rowCount: 1 });
    }
    if (sql.includes('SELECT job_id FROM quotation_schedule_jobs')) {
        return Promise.resolve({ rows: [{ job_id: 'job-1' }], rowCount: 1 });
    }
    if (sql.includes('SELECT * FROM quotations ORDER BY created_at DESC')) {
        return Promise.resolve({ rows: [{ id: 1 }], rowCount: 1 });
    }
    if (sql.includes('SELECT COUNT(*) FROM quotations')) {
        return Promise.resolve({ rows: [{ count: 10 }], rowCount: 1 });
    }
    if (sql.includes("SELECT COUNT(*) FROM quotation_reminders WHERE status='Pending'")) {
        return Promise.resolve({ rows: [{ count: 2 }], rowCount: 1 });
    }
    if (sql.includes('SELECT qsj.*, q.subject as quotation_subject')) {
        return Promise.resolve({ rows: [], rowCount: 0 });
    }
    if (sql.includes('SELECT COUNT(*) as total_sends')) {
        return Promise.resolve({ rows: [{ total_sends: 5, successful: 4, failed: 1 }], rowCount: 1 });
    }
    if (sql.includes('INSERT INTO quotation_attachments')) {
        return Promise.resolve({ rows: [{ id: 1 }], rowCount: 1 });
    }
    // Finalize order specific queries
    if (sql.includes('UPDATE quotation_recipients SET is_finalized=true')) {
        return Promise.resolve({ rows: [], rowCount: 1 });
    }
    if (sql.includes('UPDATE quotation_products SET final_price=')) {
        return Promise.resolve({ rows: [], rowCount: 1 });
    }
    return Promise.resolve({ rows: [], rowCount: 0 });
};

const mockClient = {
    query: jest.fn(commonQueryMock),
    release: jest.fn()
};
const mockPool = {
    query: jest.fn(commonQueryMock),
    connect: jest.fn().mockResolvedValue(mockClient)
};

let app;

describe('Quotation Routes', () => {
    beforeEach(async () => {
        jest.clearAllMocks();

        const quotationRouterMod = await import('../../routes/quotation.js');
        const quotationRouterFactory = quotationRouterMod.default;

        app = express();
        app.use(express.json());
        app.use(express.urlencoded({ extended: true }));
        // Mock middleware to populate body for multipart tests where multer mock fails
        app.use((req, res, next) => {
            if (req.headers['content-type']?.includes('multipart/form-data')) {
                // If it's a known test case, populate the body
                if (req.headers['x-test-subject']) req.body.subject = req.headers['x-test-subject'];
                if (req.headers['x-test-body']) req.body.body = req.headers['x-test-body'];
                if (req.headers['x-test-recipients']) req.body.recipients = req.headers['x-test-recipients'];
            }
            console.log('DEBUG BODY:', req.url, req.body); // Uncomment for deep debugging
            next();
        });
        app.use('/api/quotation', quotationRouterFactory(mockPool));
    });

    describe('POST /api/quotation', () => {
        it('should create a draft quotation', async () => {
            const mockQuotation = { id: 1, subject: 'Test', from_email: 'from@test.com' };

            const response = await request(app)
                .post('/api/quotation')
                .send({
                    subject: 'Test',
                    body: 'Content',
                    recipients: JSON.stringify([{ email: 'test@test.com' }])
                });

            expect(response.status).toBe(200);
            expect(response.body.quotation).toEqual(mockQuotation);
            expect(mockClient.query).toHaveBeenCalledWith(expect.stringContaining('BEGIN'));
            expect(mockClient.query).toHaveBeenCalledWith(expect.stringContaining('COMMIT'));
        });

        it('should return 400 if subject is missing', async () => {
            const response = await request(app).post('/api/quotation').send({ body: 'Content' });
            expect(response.status).toBe(400);
        });

        it('should handle recipients as array and multiple files', async () => {
            const response = await request(app)
                .post('/api/quotation')
                .set('x-test-subject', 'Complex Test')
                .set('x-test-body', 'Content')
                .set('x-test-recipients', JSON.stringify([{ email: 'a@b.com' }]))
                .field('subject', 'Complex Test')
                .field('body', 'Content')
                .field('recipients', JSON.stringify([{ email: 'a@b.com' }]))
                .attach('attachments', Buffer.from('test content'), 'test.pdf');

            expect(response.status).toBe(200);
        });
    });

    describe('GET /api/quotation', () => {
        it('should list all quotations', async () => {
            const response = await request(app).get('/api/quotation');
            expect(response.status).toBe(200);
            expect(response.body.data).toHaveLength(1);
        });
    });

    describe('POST /api/quotation/send', () => {
        it('should send a quotation immediately', async () => {
            const mockQuotation = { id: 1, subject: 'Test', from_email: 'from@test.com' };

            const response = await request(app)
                .post('/api/quotation/send')
                .send({
                    subject: 'Test',
                    body: 'Content',
                    recipients: JSON.stringify([{ email: 'test@test.com' }])
                });

            expect(response.status).toBe(200);
            expect(mockSendMail).toHaveBeenCalled();
            expect(mockGeneratePdf).toHaveBeenCalled();
        });

        it('should handle CSV recipients and auto-subject', async () => {
            const response = await request(app)
                .post('/api/quotation/send')
                .set('x-test-body', 'Content')
                .set('x-test-recipients', 'name,email\nUser,user@test.com')
                .field('body', 'Content')
                .field('recipients', 'name,email\nUser,user@test.com')
                .attach('attachments', Buffer.from('test'), 'doc.txt');

            expect(response.status).toBe(200);
        });
    });

    describe('POST /api/quotation/:id/feedback', () => {
        it('should record feedback', async () => {

            const response = await request(app)
                .post('/api/quotation/1/feedback')
                .send({
                    recipient_id: 10,
                    feedback_type: 'Interested',
                    feedback_rating: 5
                });

            expect(response.status).toBe(200);
            expect(response.body.message).toBe('Feedback recorded successfully');
        });

        it('should normalize feedback types', async () => {
            await request(app)
                .post('/api/quotation/1/feedback')
                .send({ recipient_id: 10, feedback_type: 'Approve' });

            expect(mockClient.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO quotation_feedback'),
                expect.arrayContaining(['Quote Accepted'])
            );
        });
    });

    describe('POST /api/quotation/:id/schedule', () => {
        it('should schedule a quotation', async () => {

            const response = await request(app)
                .post('/api/quotation/1/schedule')
                .send({ schedule_type: 'once', next_run: '2023-12-31' });

            expect(response.status).toBe(200);
            expect(mockSchedule).toHaveBeenCalled();
        });
    });

    describe('GET /api/quotation/health/test', () => {
        it('should return system health', async () => {
            const response = await request(app).get('/api/quotation/health/test');
            expect(response.status).toBe(200);
            expect(response.body.status).toBe('ok');
        });
    });

    describe('GET /api/quotation/:id/details', () => {
        it('should return full details', async () => {
            const response = await request(app).get('/api/quotation/1/details');
            expect(response.status).toBe(200);
            expect(response.body.quotation).toBeDefined();
            expect(response.body.recipients).toBeDefined();
        });
    });

    describe('POST /api/quotation/:id/send-whatsapp', () => {
        it('should send whatsapp', async () => {
            process.env.TWILIO_ACCOUNT_SID = 'AC123';
            process.env.TWILIO_AUTH_TOKEN = 'secret';
            process.env.TWILIO_WHATSAPP_FROM = 'whatsapp:+123';
            process.env.TWILIO_WHATSAPP_TEMPLATE_SID = 'TS123';

            const response = await request(app)
                .post('/api/quotation/1/send-whatsapp')
                .send({ recipient_phone: '+911234567890' });

            expect(response.status).toBe(200);
            expect(mockSendWhatsApp).toHaveBeenCalled();
        });
    });

    describe('POST /api/quotation/:id/finalize-order', () => {
        it('should finalize order', async () => {
            const response = await request(app)
                .post('/api/quotation/1/finalize-order')
                .send({
                    final_price: 1000,
                    manufacturer_id: 5
                });

            expect(response.status).toBe(200);
            expect(response.body.message).toContain('finalized');
        });
    });

    describe('GET /api/quotation/health/jobs', () => {
        it('should return job health', async () => {
            const response = await request(app).get('/api/quotation/health/jobs');
            expect(response.status).toBe(200);
            expect(response.body.status).toBe('healthy');
        });
    });

    describe('POST /api/quotation/:id/cancel-schedule', () => {
        it('should cancel schedule', async () => {
            const response = await request(app).post('/api/quotation/1/cancel-schedule');
            expect(response.status).toBe(200);
            expect(mockCancelSchedule).toHaveBeenCalled();
        });
    });

    describe('GET /api/quotation/download/:id', () => {
        it('should redirect to presigned url', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [{ pdf_s3_key: 'key.pdf' }] });
            const response = await request(app).get('/api/quotation/download/1');
            expect(response.status).toBe(302);
            expect(response.header.location).toBe('http://s3.com/pdf');
        });
    });

    describe('GET /api/quotation/:id/recipient/:rid/token-status', () => {
        it('should return token status', async () => {
            const response = await request(app).get('/api/quotation/1/recipient/10/token-status');
            expect(response.status).toBe(200);
            expect(response.body.token_status).toBeDefined();
        });
    });

    describe('POST /api/quotation/:id/feedback/validate-token', () => {
        it('should validate token and record feedback', async () => {
            const response = await request(app)
                .post('/api/quotation/1/feedback/validate-token')
                .send({
                    token: 'token-1',
                    recipient_id: 10,
                    feedback_type: 'Interested',
                    feedback_rating: 5
                });
            expect(response.status).toBe(200);
            expect(mockVerifyToken).toHaveBeenCalled();
        });

        it('should return 400 if token missing', async () => {
            const response = await request(app)
                .post('/api/quotation/1/feedback/validate-token')
                .send({ recipient_id: 10 });
            expect(response.status).toBe(400);
        });
    });

    describe('GET /api/quotation/:id/feedback/list', () => {
        it('should return formatted feedback list', async () => {
            const response = await request(app).get('/api/quotation/1/feedback/list');
            expect(response.status).toBe(200);
            expect(response.body.total_feedback).toBe(1);
        });
    });

    describe('POST /api/quotation/:id/send-reminder', () => {
        it('should schedule a reminder', async () => {
            const response = await request(app)
                .post('/api/quotation/1/send-reminder')
                .send({
                    reminder_type: 'Email',
                    recipient_email: 'test@test.com',
                    scheduled_for: '2023-12-31'
                });
            expect(response.status).toBe(200);
            expect(mockCreateReminder).toHaveBeenCalled();
        });
    });

    describe('GET /api/quotation/:id/reminders', () => {
        it('should list reminders', async () => {
            const response = await request(app).get('/api/quotation/1/reminders');
            expect(response.status).toBe(200);
            expect(response.body.reminders).toHaveLength(1);
        });
    });

    describe('GET /api/quotation/:id/whatsapp-history', () => {
        it('should list whatsapp send history', async () => {
            const response = await request(app).get('/api/quotation/1/whatsapp-history');
            expect(response.status).toBe(200);
            expect(response.body.whatsapp_sends).toHaveLength(1);
        });
    });

    describe('GET /api/quotation/manufacturer-learning/:id', () => {
        it('should return learning data', async () => {
            const response = await request(app).get('/api/quotation/manufacturer-learning/5');
            expect(response.status).toBe(200);
            expect(response.body.history).toHaveLength(1);
        });
    });

    describe('GET /api/quotation/health/recent', () => {
        it('should return recent activity', async () => {
            const response = await request(app).get('/api/quotation/health/recent');
            expect(response.status).toBe(200);
            expect(response.body.recent_quotations).toHaveLength(1);
        });
    });

    describe('POST /api/quotation/health/test-send', () => {
        it('should send a test email', async () => {
            const response = await request(app)
                .post('/api/quotation/health/test-send')
                .send({ recipient_email: 'admin@test.com' });
            expect(response.status).toBe(200);
            expect(mockSendMail).toHaveBeenCalled();
        });
    });

    describe('GET /api/quotation/health/scheduled-jobs-status', () => {
        it('should return jobs status', async () => {
            const response = await request(app).get('/api/quotation/health/scheduled-jobs-status');
            expect(response.status).toBe(200);
            expect(response.body.summary).toBeDefined();
        });
    });

    describe('PUT /api/quotation/:id', () => {
        it('should update status', async () => {
            const response = await request(app).put('/api/quotation/1').send({ status: 'Accepted' });
            expect(response.status).toBe(200);
        });
    });
});
