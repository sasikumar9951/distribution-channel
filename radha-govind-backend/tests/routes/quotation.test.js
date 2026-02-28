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
const mockDeleteFromS3 = jest.fn().mockResolvedValue({});

// Mock rate-limiter
const mockMiddleware = jest.fn((req, res, next) => next());
const mockLimiter = jest.fn(() => mockMiddleware);
jest.unstable_mockModule('../../utils/rate-limiter.js', () => ({
    limiters: { moderate: mockLimiter, lenient: mockLimiter }
}));

// Mock tokens
const mockCreateFeedbackToken = jest.fn().mockResolvedValue({ token: 'test-token' });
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
    createFeedbackToken: mockCreateFeedbackToken,
    verifyFeedbackToken: mockVerifyToken,
    buildFeedbackUrl: mockBuildUrl,
    getTokenStatus: mockGetTokenStatus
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
    const s = sql.toUpperCase();
    if (s.includes('BEGIN') || s.includes('COMMIT') || s.includes('ROLLBACK')) {
        return Promise.resolve({ rows: [], rowCount: 0 });
    }
    if (s.includes('INSERT INTO QUOTATIONS')) {
        return Promise.resolve({ rows: [{ id: 1, subject: 'Test', from_email: 'from@test.com' }], rowCount: 1 });
    }
    if (s.includes('SELECT ID, RECIPIENT_PHONE FROM QUOTATION_RECIPIENTS')) {
        return Promise.resolve({ rows: [], rowCount: 0 });
    }
    if (s.includes('INSERT INTO QUOTATION_RECIPIENTS')) {
        return Promise.resolve({ rows: [{ id: 10 }], rowCount: 1 });
    }
    if (s.includes('SELECT FEEDBACK_TOKEN FROM QUOTATION_RECIPIENTS')) {
        return Promise.resolve({ rows: [{ feedback_token: 'token-1' }], rowCount: 1 });
    }
    if (s.includes('FROM QUOTATIONS') && s.includes('WHERE ID =')) {
        if (params && params[0] == 999) return Promise.resolve({ rows: [], rowCount: 0 });
        return Promise.resolve({ rows: [{ id: 1, subject: 'Test', price: 100, origin: 'A', destination: 'B', pdf_s3_key: 'key.pdf' }], rowCount: 1 });
    }
    if (s.includes('SELECT * FROM QUOTATIONS WHERE ID')) {
        if (params && params[0] == 999) return Promise.resolve({ rows: [], rowCount: 0 });
        return Promise.resolve({ rows: [{ id: 1, subject: 'Test', price: 100, origin: 'A', destination: 'B', pdf_s3_key: 'key.pdf' }], rowCount: 1 });
    }
    if (s.includes('SELECT * FROM QUOTATIONS')) {
        return Promise.resolve({ rows: [{ id: 1, subject: 'Test' }], rowCount: 1 });
    }
    if (s.includes('SELECT * FROM QUOTATION_RECIPIENTS WHERE QUOTATION_ID')) {
        return Promise.resolve({ rows: [{ id: 10, recipient_email: 'test@test.com', recipient_name: 'Test User' }], rowCount: 1 });
    }
    if (s.includes('FROM QUOTATION_ATTACHMENTS WHERE QUOTATION_ID')) {
        return Promise.resolve({ rows: [{ id: 20, file_name: 'test.pdf' }], rowCount: 1 });
    }
    if (s.includes('FROM QUOTATION_FEEDBACK') && s.includes('WHERE')) {
        return Promise.resolve({ rows: [{ id: 100, feedback_type: 'Interested', recipient_id: 10, recipient_email: 'test@test.com' }], rowCount: 1 });
    }
    if (s.includes('SELECT * FROM MAIL_REPLIES')) {
        return Promise.resolve({ rows: [], rowCount: 0 });
    }
    if (s.includes('SELECT COUNT(*) AS TOTAL FROM QUOTATION_RECIPIENTS')) {
        return Promise.resolve({ rows: [{ total: 1 }], rowCount: 1 });
    }
    if (s.includes('SELECT * FROM QUOTATION_FEEDBACK FB')) {
        return Promise.resolve({ rows: [{ id: 100, feedback_type: 'Quote Accepted', recipient_id: 10, recipient_email: 'test@test.com' }], rowCount: 1 });
    }
    if (s.includes('FROM QUOTATION_REMINDERS WHERE QUOTATION_ID')) {
        return Promise.resolve({ rows: [{ id: 30, reminder_type: 'Followup' }], rowCount: 1 });
    }
    if (s.includes('FROM QUOTATION_WHATSAPP_SENDS WHERE QUOTATION_ID')) {
        return Promise.resolve({ rows: [{ id: 40, recipient_phone: '123' }], rowCount: 1 });
    }
    if (s.includes('FROM MANUFACTURER_PRICING_HISTORY MPH')) {
        return Promise.resolve({ rows: [{ id: 50, final_price: 500 }], rowCount: 1 });
    }
    if (s.includes('FROM MANUFACTURER_PRICING_HISTORY')) {
        return Promise.resolve({ rows: [{ total_orders: 1, avg_final_price: 500 }], rowCount: 1 });
    }
    if (s.includes('ID, SUBJECT, STATUS, CREATED_AT, UPDATED_AT') && s.includes('FROM QUOTATIONS Q')) {
        return Promise.resolve({ rows: [{ id: 1, subject: 'Test', status: 'Sent', created_at: new Date(), updated_at: new Date(), recipient_count: 1, sent_count: 1, failed_count: 0 }], rowCount: 1 });
    }
    if (s.includes('SELECT COUNT(*) AS TOTAL_FAILURES')) {
        return Promise.resolve({ rows: [{ total_failures: 0 }], rowCount: 1 });
    }
    if (s.includes('INSERT INTO QUOTATION_FEEDBACK')) {
        return Promise.resolve({ rows: [{ id: 1 }], rowCount: 1 });
    }
    if (s.includes('INSERT INTO MANUFACTURER_PRICING_HISTORY')) {
        return Promise.resolve({ rows: [{ id: 1 }], rowCount: 1 });
    }
    if (s.includes('INSERT INTO MANUFACTURER_ROUTE_PRICING')) {
        return Promise.resolve({ rows: [{ id: 1 }], rowCount: 1 });
    }
    if (s.includes('UPDATE QUOTATIONS SET STATUS')) {
        return Promise.resolve({ rows: [], rowCount: 1 });
    }
    if (s.includes('SELECT JOB_ID FROM QUOTATION_SCHEDULE_JOBS')) {
        return Promise.resolve({ rows: [{ job_id: 'job-1' }], rowCount: 1 });
    }
    if (s.includes('SELECT * FROM QUOTATIONS ORDER BY CREATED_AT DESC')) {
        return Promise.resolve({ rows: [{ id: 1 }], rowCount: 1 });
    }
    if (s.includes('SELECT COUNT(*) FROM QUOTATIONS')) {
        return Promise.resolve({ rows: [{ count: 10 }], rowCount: 1 });
    }
    if (s.includes("SELECT COUNT(*) FROM QUOTATION_REMINDERS WHERE STATUS='PENDING'")) {
        return Promise.resolve({ rows: [{ count: 2 }], rowCount: 1 });
    }
    if (s.includes('SELECT QSJ.*, Q.SUBJECT AS QUOTATION_SUBJECT')) {
        return Promise.resolve({ rows: [{ id: 1, job_id: 'job-1', quotation_subject: 'Test' }], rowCount: 1 });
    }
    if (s.includes('SELECT COUNT(*) AS TOTAL_SENDS')) {
        return Promise.resolve({ rows: [{ total_sends: 5, successful: 4, failed: 1 }], rowCount: 1 });
    }
    if (s.includes('INSERT INTO QUOTATION_ATTACHMENTS')) {
        return Promise.resolve({ rows: [{ id: 1 }], rowCount: 1 });
    }
    if (s.includes('UPDATE QUOTATION_RECIPIENTS SET IS_FINALIZED')) {
        return Promise.resolve({ rows: [], rowCount: 1 });
    }
    if (s.includes('UPDATE QUOTATION_PRODUCTS SET FINAL_PRICE')) {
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
            req.body = req.body || {};
            if (req.headers['content-type']?.includes('multipart/form-data')) {
                // If it's a known test case, populate the body
                if (req.headers['x-test-subject']) req.body.subject = req.headers['x-test-subject'];
                if (req.headers['x-test-body']) req.body.body = req.headers['x-test-body'];
                if (req.headers['x-test-recipients']) req.body.recipients = req.headers['x-test-recipients'];
            }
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

        it('should handle recipient update if phone added later', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }); // INSERT quotation
            // Mock existing recipient without phone
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 10, recipient_phone: null }], rowCount: 1 }); // SELECT existing
            mockClient.query.mockResolvedValueOnce({}); // UPDATE phone
            mockClient.query.mockResolvedValueOnce({ rows: [{ feedback_token: 't' }] }); // token check
            mockClient.query.mockResolvedValueOnce({}); // COMMIT

            const response = await request(app)
                .post('/api/quotation')
                .send({
                    subject: 'Update Test',
                    recipients: JSON.stringify([{ email: 'a@b.com', phone: '123' }])
                });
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
                .set('x-test-recipients', 'user@test.com, other@test.com')
                .field('body', 'Content')
                .field('recipients', 'user@test.com, other@test.com')
                .attach('attachments', Buffer.from('test'), 'doc.txt');

            // console.log('CSV Response:', response.body);
            expect(response.status).toBe(200);
        });

        it('should return 400 if no recipients found in send', async () => {
            const response = await request(app).post('/api/quotation/send').send({ subject: 'No Recipient' });
            expect(response.status).toBe(400);
        });

        it('should handle PDF generation failure gracefully', async () => {
            mockGeneratePdf.mockRejectedValueOnce(new Error('PDF Fail'));
            const response = await request(app)
                .post('/api/quotation/send')
                .send({ subject: 'PDF Fail', recipients: JSON.stringify([{ email: 'a@b.com' }]) });
            expect(response.status).toBe(200); // It logs error but sends what it can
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

        it('should fail on invalid feedback type', async () => {
            const response = await request(app)
                .post('/api/quotation/1/feedback')
                .send({ recipient_id: 10, feedback_type: 'Invalid' });
            expect(response.status).toBe(400);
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

        it('should return 403 if token invalid', async () => {
            mockVerifyToken.mockResolvedValueOnce({ valid: false, message: 'Expired' });
            const response = await request(app)
                .post('/api/quotation/1/feedback/validate-token')
                .send({ token: 'bad', recipient_id: 10 });
            expect(response.status).toBe(403);
        });

        it('should return 403 if quotation id mismatch', async () => {
            mockVerifyToken.mockResolvedValueOnce({ valid: true, quotationId: 999 });
            const response = await request(app)
                .post('/api/quotation/1/feedback/validate-token')
                .send({ token: 'wrong-q', recipient_id: 10 });
            expect(response.status).toBe(403);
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

        it('should return 400 if recipient_email missing in test-send', async () => {
            const response = await request(app).post('/api/quotation/health/test-send').send({});
            expect(response.status).toBe(400);
        });
    });

    describe('GET /api/quotation/health/scheduled-jobs-status', () => {
        it('should return jobs status', async () => {
            const response = await request(app).get('/api/quotation/health/scheduled-jobs-status');
            expect(response.status).toBe(200);
            expect(response.body.summary).toBeDefined();
        });
    });

    describe('GET /api/quotation with filters', () => {
        it('should return quotations with subject filter', async () => {
            const response = await request(app).get('/api/quotation?subject=Test');
            expect(response.status).toBe(200);
            expect(response.body.data).toBeDefined();
        });
        it('should return quotations with status filter', async () => {
            const response = await request(app).get('/api/quotation?status=Sent');
            expect(response.status).toBe(200);
        });
        it('should return quotations with email filter', async () => {
            const response = await request(app).get('/api/quotation?from_email=test@test.com');
            expect(response.status).toBe(200);
        });
    });

    describe('GET /api/quotation/:id/details 404', () => {
        it('should return 404 if quotation not found', async () => {
            const response = await request(app).get('/api/quotation/999/details');
            expect(response.status).toBe(404);
        });
    });

    describe('POST /api/quotation/:id/feedback/validate-token errors', () => {
        it('should return 400 if token or recipient_id missing', async () => {
            const response = await request(app).post('/api/quotation/1/feedback/validate-token').send({});
            expect(response.status).toBe(400);
        });
    });

    describe('GET /api/quotation/:id/feedback/list', () => {
        it('should return feedback list', async () => {
            const response = await request(app).get('/api/quotation/1/feedback/list');
            expect(response.status).toBe(200);
            expect(response.body.feedback).toBeDefined();
        });
    });

    describe('POST /api/quotation/:id/send-reminder', () => {
        it('should schedule/send a reminder', async () => {
            const response = await request(app)
                .post('/api/quotation/1/send-reminder')
                .send({ reminder_type: 'Email', recipient_email: 'test@test.com', scheduled_for: '2023-12-31' });
            expect(response.status).toBe(200);
        });
    });

    describe('GET /api/quotation/:id/reminders', () => {
        it('should return reminders list', async () => {
            const response = await request(app).get('/api/quotation/1/reminders');
            expect(response.status).toBe(200);
            expect(response.body.reminders).toBeDefined();
        });
    });

    describe('GET /api/quotation/:id/whatsapp-history', () => {
        it('should return whatsapp history', async () => {
            const response = await request(app).get('/api/quotation/1/whatsapp-history');
            expect(response.status).toBe(200);
            expect(response.body.whatsapp_sends).toBeDefined();
        });
    });

    describe('GET /api/quotation/download/:quotationId', () => {
        it('should redirect to presigned URL', async () => {
            const response = await request(app).get('/api/quotation/download/1');
            expect(response.status).toBe(302);
        });

        it('should return 404 if pdf_s3_key missing', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [] });
            const response = await request(app).get('/api/quotation/download/999');
            expect(response.status).toBe(404);
        });
    });

    describe('GET /api/quotation/manufacturer-learning/:manufacturer_id', () => {
        it('should return learning data', async () => {
            const response = await request(app).get('/api/quotation/manufacturer-learning/5');
            expect(response.status).toBe(200);
            expect(response.body.history).toBeDefined();
        });
    });

    describe('GET /api/quotation/:id/recipient/:rid/token-status', () => {
        it('should return token status', async () => {
            const response = await request(app).get('/api/quotation/1/recipient/10/token-status');
            expect(response.status).toBe(200);
            expect(response.body.token_status).toBeDefined();
        });
    });

    describe('POST /api/quotation/:id/finalize-order error', () => {
        it('should return 400 if missing fields', async () => {
            const response = await request(app).post('/api/quotation/1/finalize-order').send({});
            expect(response.status).toBe(400);
        });
    });

    describe('Extra Coverage Tests', () => {
        beforeEach(() => {
            mockClient.query.mockReset();
            mockPool.query.mockReset();
            // Default success for common queries
            mockClient.query.mockResolvedValue({ rows: [], rowCount: 0 });
            mockPool.query.mockResolvedValue({ rows: [], rowCount: 0 });
        });

        it('should handle DB error during quotation creation (ROLLBACK)', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockRejectedValueOnce(new Error('Insert Fail'));
            mockClient.query.mockResolvedValueOnce({}); // ROLLBACK

            const response = await request(app)
                .post('/api/quotation')
                .field('subject', 'Fail Test')
                .field('recipients', '[]');
            
            expect(response.status).toBe(500);
        });

        it('should update a quotation status', async () => {
            mockPool.query.mockResolvedValueOnce({ rowCount: 1 });
            const response = await request(app).put('/api/quotation/1').send({ status: 'Accepted' });
            expect(response.status).toBe(200);
        });

        it('should handle error in PUT /:id', async () => {
            mockPool.query.mockRejectedValueOnce(new Error('Update Fail'));
            const response = await request(app).put('/api/quotation/1').send({ status: 'Accepted' });
            expect(response.status).toBe(500);
        });

        it('should delete a quotation', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({ rowCount: 1 }); // DELETE attachments
            mockClient.query.mockResolvedValueOnce({ rowCount: 1 }); // DELETE recipients
            mockClient.query.mockResolvedValueOnce({ rowCount: 1 }); // DELETE quotation
            mockClient.query.mockResolvedValueOnce({}); // COMMIT

            const response = await request(app).delete('/api/quotation/1');
            expect(response.status).toBe(200);
        });

        it('should handle DB failure in delete (ROLLBACK)', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockRejectedValueOnce(new Error('Delete Fail'));
            mockClient.query.mockResolvedValueOnce({}); // ROLLBACK

            const response = await request(app).delete('/api/quotation/1');
            expect(response.status).toBe(500);
        });

        it('should handle PDF generation error in send-now flow', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }); // INSERT quotation
            mockClient.query.mockResolvedValueOnce({ rows: [] }); // processSendRecipients select
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 10 }] }); // processSendRecipients insert
            mockGeneratePdf.mockRejectedValueOnce(new Error('PDF Fail'));
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 10, recipient_email: 'a@b.com' }] }); // notify select recipients
            mockClient.query.mockResolvedValueOnce({ rows: [{ feedback_token: 'tk' }] }); // notify select token
            mockClient.query.mockResolvedValueOnce({}); // notify update status
            mockClient.query.mockResolvedValueOnce({}); // COMMIT

            const response = await request(app)
                .post('/api/quotation/send')
                .field('subject', 'PDF Fail Test')
                .field('recipients', 'test@test.com');
            
            expect(response.status).toBe(200);
        });

        it('should handle recipients as JSON string in send', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1, subject: 'S' }] }); // INSERT/SELECT quotation
            mockClient.query.mockResolvedValueOnce({ rows: [] }); // processSendRecipients select
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 10 }] }); // processSendRecipients insert
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 10, recipient_email: 'a@b.com' }] }); // notify select recipients
            mockClient.query.mockResolvedValueOnce({ rows: [{ feedback_token: 'tk' }] }); // notify select token
            mockClient.query.mockResolvedValueOnce({}); // notify update status
            mockClient.query.mockResolvedValueOnce({}); // COMMIT

            const response = await request(app)
                .post('/api/quotation/send')
                .field('subject', 'JSON Test')
                .field('recipients', JSON.stringify([{ email: 'user@test.com' }]));
            
            expect(response.status).toBe(200);
        });

        it('should handle WhatsApp send failure in notifications', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [{ id: 10, recipient_phone: '123' }] }); // GET recipient
            mockPool.query.mockResolvedValueOnce({ rows: [{ id: 1, subject: 'S' }] }); // GET quotation

            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 10, recipient_phone: '123' }] }); // notify select recipients
            mockClient.query.mockResolvedValueOnce({ rows: [{ feedback_token: 'tk' }] }); // notify select token
            mockSendWhatsApp.mockRejectedValueOnce(new Error('WA Fail'));
            mockClient.query.mockResolvedValueOnce({}); // notify update status to Failed

            const response = await request(app).post('/api/quotation/1/send-whatsapp');
            expect(response.status).toBe(200);
        });

        it('should return 404 for missing quotation in cancel-schedule', async () => {
            mockClient.query.mockResolvedValueOnce({ rows: [], rowCount: 0 }); // Fetch job
            const response = await request(app).post('/api/quotation/999/cancel-schedule');
            expect(response.status).toBe(404);
        });

        it('should handle DB failure in schedule cancellation', async () => {
            mockClient.query.mockResolvedValueOnce({ rows: [{ job_id: 'j1' }] }); // Fetch job
            mockClient.query.mockRejectedValueOnce(new Error('Cancel Fail')); // cancelScheduledQuotation or next update?
            // Wait, cancelScheduledQuotation uses POOL.
            mockPool.query.mockRejectedValueOnce(new Error('Pool Cancel Fail'));
            const response = await request(app).post('/api/quotation/1/cancel-schedule');
            expect(response.status).toBe(500);
        });

        it('should handle feedback recording DB error', async () => {
            mockPool.query.mockRejectedValueOnce(new Error('Feedback DB Fail'));
            const response = await request(app).post('/api/quotation/1/feedback').send({ feedback_type: 'Interested', comment: 'C' });
            expect(response.status).toBe(500);
        });

        it('should handle DB failure in order finalization', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockRejectedValueOnce(new Error('Finalize Fail'));
            mockClient.query.mockResolvedValueOnce({}); // ROLLBACK
            const response = await request(app).post('/api/quotation/1/finalize-order').send({ manufacturer_id: 1, purchase_order_no: 'PO1' });
            expect(response.status).toBe(500);
        });

        it('should return recent health activity', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });
            const response = await request(app).get('/api/quotation/health/recent');
            expect(response.status).toBe(200);
        });

        it('should return scheduled jobs status', async () => {
            const response = await request(app).get('/api/quotation/health/scheduled-jobs-status');
            expect(response.status).toBe(200);
        });

        it('should handle job health error', async () => {
            mockPool.query.mockRejectedValueOnce(new Error('Health Fail'));
            const response = await request(app).get('/api/quotation/health/jobs');
            expect(response.status).toBe(500);
        });
    });
    describe('GET /:id Errors', () => {
        it('should return 404 for missing quotation in GET /:id', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            const response = await request(app).get('/api/quotation/999');
            expect(response.status).toBe(404);
        });

        it('should handle DB error in GET /:id', async () => {
            mockPool.query.mockRejectedValueOnce(new Error('DB Fail'));
            const response = await request(app).get('/api/quotation/1');
            expect(response.status).toBe(500);
        });
    });

    describe('GET /:id/details error', () => {
        it('should handle 404 in details', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            const response = await request(app).get('/api/quotation/999/details');
            expect(response.status).toBe(404);
        });
    });
});
