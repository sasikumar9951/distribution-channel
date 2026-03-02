import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';

// Mock dependencies
const mockConnection = {
    openBox: jest.fn().mockResolvedValue({}),
    search: jest.fn().mockResolvedValue([]),
    end: jest.fn().mockResolvedValue({})
};

const mockImap = {
    connect: jest.fn().mockResolvedValue(mockConnection)
};

const mockSimpleParser = jest.fn().mockResolvedValue({
    from: { value: [{ address: 'sender@test.com', name: 'Sender' }] },
    subject: 'Test Subject',
    messageId: 'msg-1',
    text: 'Test Body'
});

const mockAxios = {
    post: jest.fn().mockResolvedValue({ data: { access_token: 'fake-token' } })
};

const mockMiddleware = jest.fn((req, res, next) => next());
const mockLimiter = jest.fn(() => mockMiddleware);

// Mocking modules
jest.unstable_mockModule('imap-simple', () => ({
    default: mockImap,
    connect: mockImap.connect
}));

jest.unstable_mockModule('mailparser', () => ({
    simpleParser: mockSimpleParser
}));

jest.unstable_mockModule('axios', () => ({
    default: mockAxios
}));

jest.unstable_mockModule('../../utils/rate-limiter.js', () => ({
    limiters: {
        lenient: mockLimiter,
        moderate: mockLimiter,
        strict: mockLimiter,
        bruteForce: mockLimiter
    }
}));

// Mock DB pool
const mockPool = {
    query: jest.fn().mockResolvedValue({ rows: [], rowCount: 0 })
};

let app, pollImap;

describe('Mail Monitor Routes', () => {
    const originalEnv = process.env;

    beforeEach(async () => {
        jest.clearAllMocks();
        process.env = {
            ...originalEnv,
            IMAP_USER: 'user@test.com',
            IMAP_PASS: 'pass',
            IMAP_HOST: 'imap.test.com'
        };

        const mailMonitorModule = await import('../../routes/mail-monitor.js');
        const mailMonitorRouterFactory = mailMonitorModule.default;
        pollImap = mailMonitorModule.pollImap;

        app = express();
        app.use(express.json());
        app.use('/api/mail-monitor', mailMonitorRouterFactory(mockPool));
    });

    afterAll(() => {
        process.env = originalEnv;
    });

    describe('GET /api/mail-monitor/replies', () => {
        it('should return recent replies', async () => {
            const mockRows = [{ id: 1, subject: 'Re: Quote' }];
            mockPool.query.mockResolvedValueOnce({ rows: mockRows });

            const response = await request(app).get('/api/mail-monitor/replies');

            expect(response.status).toBe(200);
            expect(response.body.data).toEqual(mockRows);
            expect(mockPool.query).toHaveBeenCalledWith(expect.stringContaining('SELECT * FROM mail_replies'));
        });

        it('should handle db errors', async () => {
            mockPool.query.mockRejectedValue(new Error('DB Error'));
            const response = await request(app).get('/api/mail-monitor/replies');
            expect(response.status).toBe(500);
        });
    });

    describe('GET /api/mail-monitor/replies/filter', () => {
        it('should filter replies', async () => {
            await request(app).get('/api/mail-monitor/replies/filter?status=new&quotation_id=10');
            expect(mockPool.query).toHaveBeenCalledWith(
                expect.stringContaining('AND status=$1 AND quotation_id=$2'),
                ['new', '10']
            );
        });
    });

    describe('GET /api/mail-monitor/replies/:id', () => {
        it('should return a specific reply', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [{ id: 1 }], rowCount: 1 });
            const response = await request(app).get('/api/mail-monitor/replies/1');
            expect(response.status).toBe(200);
            expect(response.body.data.id).toBe(1);
        });

        it('should return 404 if not found', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
            const response = await request(app).get('/api/mail-monitor/replies/999');
            expect(response.status).toBe(404);
        });
    });

    describe('PUT /api/mail-monitor/replies/:id', () => {
        it('should update a reply', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [{ id: 1, status: 'linked' }], rowCount: 1 });
            const response = await request(app)
                .put('/api/mail-monitor/replies/1')
                .send({ status: 'linked', quotation_id: 5 });

            expect(response.status).toBe(200);
            expect(response.body.data.status).toBe('linked');
        });
    });

    describe('POST /api/mail-monitor/poll', () => {
        it('should trigger IMAP polling', async () => {
            mockConnection.search.mockResolvedValueOnce([
                {
                    parts: [{ which: 'TEXT', body: 'raw body' }],
                    attributes: { 'BODY[]': 'full body' }
                }
            ]);

            const response = await request(app).post('/api/mail-monitor/poll');

            expect(response.status).toBe(200);
            expect(mockImap.connect).toHaveBeenCalled();
            expect(mockConnection.openBox).toHaveBeenCalledWith('INBOX');
        });
    });

    describe('GET /api/mail-monitor/inbox', () => {
        it('should return inbox preview', async () => {
            mockConnection.search.mockResolvedValueOnce([
                {
                    parts: [{ which: 'HEADER', body: { subject: ['Sub'], from: ['From'], date: ['Date'] } }],
                    attributes: { uid: 123 }
                }
            ]);

            const response = await request(app).get('/api/mail-monitor/inbox');

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data[0].id).toBe(123);
        });

        it('should handle IMAP connection failure', async () => {
            mockImap.connect.mockRejectedValueOnce(new Error('IMAP Failed'));
            const response = await request(app).get('/api/mail-monitor/inbox');
            expect(response.status).toBe(500);
            expect(response.body.success).toBe(false);
        });
    });

    describe('pollImap logic with OAuth2', () => {
        it('should use OAuth2 if config is present', async () => {
            process.env.IMAP_PASS = '';
            process.env.GMAIL_CLIENT_ID = 'id';
            process.env.GMAIL_CLIENT_SECRET = 'secret';
            process.env.GMAIL_REFRESH_TOKEN = 'token';

            await pollImap(mockPool);

            expect(mockAxios.post).toHaveBeenCalled();
            expect(mockImap.connect).toHaveBeenCalledWith(expect.objectContaining({
                imap: expect.objectContaining({
                    xoauth2: expect.any(String)
                })
            }));
        });
    });

    describe('IMAP Connection Edge Cases', () => {
        it('should handle self-signed certificate if allowed', async () => {
            process.env.IMAP_ALLOW_SELF_SIGNED = 'true';
            const selfSignedError = new Error('self-signed certificate');
            selfSignedError.code = 'DEPTH_ZERO_SELF_SIGNED_CERT';

            mockImap.connect
                .mockRejectedValueOnce(selfSignedError)
                .mockResolvedValueOnce(mockConnection);

            await pollImap(mockPool);

            expect(mockImap.connect).toHaveBeenCalledTimes(2);
            expect(mockImap.connect).toHaveBeenLastCalledWith(expect.objectContaining({
                imap: expect.objectContaining({
                    tlsOptions: expect.objectContaining({ rejectUnauthorized: false })
                })
            }));
        });

        it('should skip polling if IMAP is not configured', async () => {
            process.env.IMAP_HOST = '';
            process.env.IMAP_USER = '';
            process.env.IMAP_PASS = '';
            process.env.GMAIL_CLIENT_ID = '';

            await pollImap(mockPool);

            expect(mockImap.connect).not.toHaveBeenCalled();
        });
    });

    describe('Message Processing Edge Cases', () => {
        it('should handle message parsing failure gracefully', async () => {
            mockSimpleParser.mockRejectedValueOnce(new Error('Parse fail'));

            mockConnection.search.mockResolvedValueOnce([{
                parts: [{ which: 'TEXT', body: 'raw' }],
                attributes: {}
            }]);

            const response = await request(app).post('/api/mail-monitor/poll');
            expect(response.status).toBe(200);
            expect(mockPool.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO mail_replies'),
                expect.arrayContaining(['raw'])
            );
        });
    });
});
