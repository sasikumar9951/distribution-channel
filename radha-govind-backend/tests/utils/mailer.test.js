import { jest } from '@jest/globals';

const mockSendMail = jest.fn();
const mockCreateTransport = jest.fn(() => ({ sendMail: mockSendMail }));

jest.unstable_mockModule('nodemailer', () => {
    return {
        default: {
            createTransport: mockCreateTransport
        }
    };
});

let sendMail;
let getTransporter;

describe('mailer.js', () => {
    const originalEnv = process.env;

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.resetModules();
        process.env = { ...originalEnv };

        const mailerModule = await import('../../utils/mailer.js');
        sendMail = mailerModule.sendMail;
        getTransporter = mailerModule.getTransporter;
    });

    afterAll(() => {
        process.env = originalEnv;
    });

    it('should use SKIP_EMAIL_SEND test mode', async () => {
        process.env.SKIP_EMAIL_SEND = 'true';

        // reset module to re-evaluate env variables for transporter
        jest.resetModules();
        const mailerModule = await import('../../utils/mailer.js');
        const sendMailFn = mailerModule.sendMail;

        const result = await sendMailFn({ from: 'a@a.com', to: 'b@b.com', subject: 'Test' });
        expect(result.messageId).toMatch(/^test-\d+$/);
    });

    it('should create Gmail OAuth2 transporter if env vars are present', async () => {
        process.env.GMAIL_CLIENT_ID = 'id';
        process.env.GMAIL_CLIENT_SECRET = 'secret';
        process.env.GMAIL_REFRESH_TOKEN = 'token';
        process.env.GMAIL_USER = 'user@gmail.com';
        delete process.env.SKIP_EMAIL_SEND;

        jest.resetModules();
        const mailerModule = await import('../../utils/mailer.js');
        mailerModule.getTransporter();

        expect(mockCreateTransport).toHaveBeenCalledWith(expect.objectContaining({
            service: 'gmail',
            auth: expect.objectContaining({
                type: 'OAuth2',
                user: 'user@gmail.com'
            })
        }));
    });

    it('should fallback to SMTP if standard env vars are present', async () => {
        process.env.SMTP_HOST = 'smtp.test.com';
        process.env.SMTP_USER = 'user';
        process.env.SMTP_PASS = 'pass';
        process.env.SMTP_PORT = '587';
        process.env.SMTP_SECURE = 'false';
        delete process.env.SKIP_EMAIL_SEND;
        delete process.env.GMAIL_CLIENT_ID;

        jest.resetModules();
        const mailerModule = await import('../../utils/mailer.js');
        mailerModule.getTransporter();

        expect(mockCreateTransport).toHaveBeenCalledWith(expect.objectContaining({
            host: 'smtp.test.com',
            port: 587,
            auth: { user: 'user', pass: 'pass' }
        }));
    });

    describe('sendMail function', () => {
        beforeEach(() => {
            process.env.SMTP_HOST = 'smtp.test.com';
            process.env.SMTP_USER = 'user';
            process.env.SMTP_PASS = 'pass';
            delete process.env.SKIP_EMAIL_SEND;
        });

        it('should send an email and format feedbackUrl', async () => {
            mockSendMail.mockResolvedValue({ messageId: '12345' });

            const mailerModule = await import('../../utils/mailer.js');
            const result = await mailerModule.sendMail({
                from: 'a@a.com',
                to: 'b@b.com',
                subject: 'Test Subject',
                html: '<p>Hi</p>',
                feedbackUrl: 'http://feedback.com?id=1'
            });

            expect(result.messageId).toBe('12345');
            expect(mockSendMail).toHaveBeenCalled();

            const callArgs = mockSendMail.mock.calls[0][0];
            expect(callArgs.to).toBe('b@b.com');
            expect(callArgs.html).toContain('http://feedback.com?id=1&action=approve');
        });

        it('should track send in DB if pool is provided', async () => {
            mockSendMail.mockResolvedValue({ messageId: 'msg-123' });
            const mockPool = { query: jest.fn().mockResolvedValue({}) };

            const mailerModule = await import('../../utils/mailer.js');
            await mailerModule.sendMail({ from: 'a@a.com', to: 'b@b.com', subject: 'Test Subject' }, mockPool, 10);

            expect(mockPool.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO mail_sends'),
                [10, 'b@b.com', 'msg-123', 'a@a.com', 'Test Subject', 'Sent']
            );
        });

        it('should log failure in DB if sending fails', async () => {
            mockSendMail.mockRejectedValue(new Error('SMTP Error'));
            const mockPool = { query: jest.fn().mockResolvedValue({}) };

            const mailerModule = await import('../../utils/mailer.js');

            await expect(
                mailerModule.sendMail({ from: 'a@a.com', to: 'b@b.com', subject: 'Failure' }, mockPool, 10)
            ).rejects.toThrow('SMTP Error');

            expect(mockPool.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO mail_sends'),
                [10, 'b@b.com', 'a@a.com', 'Failure', 'Failed']
            );
        });
    });
});
