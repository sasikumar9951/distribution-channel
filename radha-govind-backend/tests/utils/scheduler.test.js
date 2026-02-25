import { jest } from '@jest/globals';

const mockCronSchedule = jest.fn();
const mockCronValidate = jest.fn();
const mockCronJob = { stop: jest.fn() };

jest.unstable_mockModule('node-cron', () => {
    return {
        default: {
            schedule: mockCronSchedule,
            validate: mockCronValidate,
        }
    };
});

const mockSendMail = jest.fn();
jest.unstable_mockModule('../../utils/mailer.js', () => {
    return {
        sendMail: mockSendMail,
    };
});

let scheduler;

describe('scheduler.js', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        jest.resetModules();
        mockCronValidate.mockReturnValue(true);
        mockCronSchedule.mockReturnValue(mockCronJob);
        scheduler = await import('../../utils/scheduler.js');
    });

    describe('scheduleQuotation', () => {
        it('should execute immediately for "once" if delay is 0', async () => {
            jest.useFakeTimers();
            const spySetTimeout = jest.spyOn(global, 'setTimeout');
            const mockPool = { connect: jest.fn() };

            await scheduler.scheduleQuotation({ id: 99 }, 'once', null, new Date(Date.now() - 1000).toISOString(), mockPool);

            expect(spySetTimeout).not.toHaveBeenCalled();
            jest.useRealTimers();
        });

        it('should schedule using node-cron for "weekly"', async () => {
            const mockPool = { query: jest.fn().mockResolvedValue({}) };
            await scheduler.scheduleQuotation({ id: 100 }, 'weekly', null, null, mockPool);

            expect(mockCronSchedule).toHaveBeenCalledWith('0 9 * * MON', expect.any(Function));
            expect(mockPool.query).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO quotation_schedule_jobs'),
                expect.arrayContaining([100, expect.any(String), 'weekly', '0 9 * * MON', null, 'Active'])
            );
        });

        it('should throw error for invalid cron expression', async () => {
            mockCronValidate.mockReturnValue(false);
            const mockPool = {};
            await expect(
                scheduler.scheduleQuotation({ id: 100 }, 'custom', 'invalid', null, mockPool)
            ).rejects.toThrow('Invalid cron expression: invalid');
        });
    });

    describe('executeQuotationSend', () => {
        it('should send emails to all recipients and update statuses', async () => {
            const mockClient = {
                query: jest.fn(),
                release: jest.fn()
            };
            const mockPool = { connect: jest.fn().mockResolvedValue(mockClient) };

            // Mock database responses
            mockClient.query.mockImplementation((query, params) => {
                if (query.includes('quotation_recipients')) {
                    return Promise.resolve({ rows: [{ id: 10, recipient_email: 'rcpt@test.com' }] });
                }
                if (query.includes('quotation_attachments')) {
                    return Promise.resolve({ rows: [] });
                }
                if (query.includes('FROM quotations')) {
                    return Promise.resolve({ rowCount: 1, rows: [{ id: 1, from_email: 'test@test.com', subject: 'subj', body: 'body' }] });
                }
                return Promise.resolve({});
            });

            mockSendMail.mockResolvedValue({});

            await scheduler.executeQuotationSend(1, mockPool);

            // Fetch quotation
            expect(mockClient.query).toHaveBeenCalledWith(expect.stringContaining('FROM quotations'), [1]);
            // Send mail
            expect(mockSendMail).toHaveBeenCalledWith(
                { from: 'test@test.com', to: 'rcpt@test.com', subject: 'subj', html: 'body', attachments: [] },
                mockPool,
                1
            );
            // Update recipient status
            expect(mockClient.query).toHaveBeenCalledWith(
                expect.stringContaining('UPDATE quotation_recipients SET status=$1'),
                ['Sent', 10]
            );
            // Update quotation status
            expect(mockClient.query).toHaveBeenCalledWith(
                expect.stringContaining('UPDATE quotations SET status=$1'),
                ['Sent', 1]
            );

            expect(mockClient.release).toHaveBeenCalled();
        });
    });

    describe('cancelScheduledQuotation', () => {
        it('should stop job and update DB status', async () => {
            const mockPool = { query: jest.fn().mockResolvedValue({}) };

            // First schedule it to add it to the activeJobs map
            const jobId = await scheduler.scheduleQuotation({ id: 200 }, 'weekly', null, null, mockPool);

            await scheduler.cancelScheduledQuotation(jobId, mockPool);

            expect(mockCronJob.stop).toHaveBeenCalled();
            expect(mockPool.query).toHaveBeenCalledWith(
                expect.stringContaining('UPDATE quotation_schedule_jobs SET status'),
                ['Paused', jobId]
            );
        });
    });

    describe('resumeScheduledQuotation', () => {
        it('should resume paused job and update DB', async () => {
            const mockPool = { query: jest.fn().mockResolvedValue({}) };
            await scheduler.resumeScheduledQuotation('job_123', 300, '0 10 * * *', mockPool);

            expect(mockCronSchedule).toHaveBeenCalledWith('0 10 * * *', expect.any(Function));
            expect(mockPool.query).toHaveBeenCalledWith(
                expect.stringContaining('UPDATE quotation_schedule_jobs SET status'),
                ['Active', 'job_123']
            );
        });
    });

    describe('loadScheduledJobsFromDatabase', () => {
        it('should load active jobs from DB and schedule them', async () => {
            const mockClient = {
                query: jest.fn().mockResolvedValue({
                    rows: [
                        { job_id: 'job_456', quotation_id: 400, schedule_cron: '0 0 * * *', status: 'Active' },
                        { job_id: 'job_789', quotation_id: 500, schedule_cron: 'invalid', status: 'Active' }
                    ]
                }),
                release: jest.fn()
            };
            const mockPool = { connect: jest.fn().mockResolvedValue(mockClient) };

            // Mock validate: true for the first, false for the second
            mockCronValidate.mockImplementation((cron) => cron === '0 0 * * *');

            await scheduler.loadScheduledJobsFromDatabase(mockPool);

            expect(mockClient.query).toHaveBeenCalledWith(expect.stringContaining('SELECT qsj.*, q.id as quotation_id'));
            expect(mockCronSchedule).toHaveBeenCalledTimes(1);
            expect(mockCronSchedule).toHaveBeenCalledWith('0 0 * * *', expect.any(Function));
        });
    });
});
