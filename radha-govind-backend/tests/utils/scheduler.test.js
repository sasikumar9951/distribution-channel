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

        it('should schedule using node-cron for "monthly"', async () => {
            const mockPool = { query: jest.fn().mockResolvedValue({}) };
            await scheduler.scheduleQuotation({ id: 101 }, 'monthly', null, null, mockPool);
            expect(mockCronSchedule).toHaveBeenCalledWith('0 9 1 * *', expect.any(Function));
        });

        it('should use setTimeout for "once" if delay is positive', async () => {
            jest.useFakeTimers();
            const spySetTimeout = jest.spyOn(global, 'setTimeout');
            const mockPool = { connect: jest.fn() };
            const futureDate = new Date(Date.now() + 1000).toISOString();

            await scheduler.scheduleQuotation({ id: 99 }, 'once', null, futureDate, mockPool);

            expect(spySetTimeout).toHaveBeenCalled();
            jest.useRealTimers();
        });

        it('should throw error inside scheduleQuotation catch block', async () => {
            mockCronValidate.mockReturnValue(true);
            const mockPool = { query: jest.fn().mockRejectedValue(new Error('DB Error')) };
            await expect(
                scheduler.scheduleQuotation({ id: 100 }, 'weekly', null, null, mockPool)
            ).rejects.toThrow('DB Error');
        });
    });

    describe('executeQuotationSend', () => {
        it('should warn if quotation is not found', async () => {
            const mockClient = { query: jest.fn().mockResolvedValue({ rowCount: 0 }), release: jest.fn() };
            const mockPool = { connect: jest.fn().mockResolvedValue(mockClient) };
            const consoleSpy = jest.spyOn(console, 'warn').mockImplementation(() => { });

            await scheduler.executeQuotationSend(1, mockPool);

            expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Quotation 1 not found'));
            consoleSpy.mockRestore();
        });

        it('should handle failure to send mail to some recipients', async () => {
            const mockClient = { query: jest.fn(), release: jest.fn() };
            const mockPool = { connect: jest.fn().mockResolvedValue(mockClient) };

            mockClient.query.mockImplementation((query) => {
                if (query.includes('FROM quotations')) return Promise.resolve({ rowCount: 1, rows: [{ id: 1 }] });
                if (query.includes('quotation_recipients')) return Promise.resolve({ rows: [{ id: 10, recipient_email: 'fail@test.com' }] });
                if (query.includes('quotation_attachments')) return Promise.resolve({ rows: [] });
                return Promise.resolve({});
            });

            mockSendMail.mockRejectedValue(new Error('SMTP Error'));

            await scheduler.executeQuotationSend(1, mockPool);

            expect(mockClient.query).toHaveBeenCalledWith(
                expect.stringContaining('UPDATE quotation_recipients SET status=$1'),
                ['Failed', 10]
            );
        });

        it('should handle general errors in executeQuotationSend', async () => {
            const mockClient = { query: jest.fn().mockRejectedValue(new Error('Fatal')), release: jest.fn() };
            const mockPool = { connect: jest.fn().mockResolvedValue(mockClient) };
            const consoleSpy = jest.spyOn(console, 'error').mockImplementation((...args) => {
                // Remove this log after debugging
                // global.console.log('REAL ERROR CONSOLE LOG:', ...args);
            });

            try {
                await scheduler.executeQuotationSend(1, mockPool);
            } catch (e) {
                // console.log('CAUGHT EXCEPTION:', e);
            }

            // console.log('mockClient.query calls:', mockClient.query.mock.calls);

            expect(consoleSpy).toHaveBeenCalled();
            expect(mockClient.query).toHaveBeenCalledWith(
                expect.stringContaining('UPDATE quotation_schedule_jobs SET status'),
                expect.arrayContaining(['Failed', 'Fatal', 1])
            );
            consoleSpy.mockRestore();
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

        it('should handle errors in cancelScheduledQuotation', async () => {
            const mockPool = { query: jest.fn().mockRejectedValue(new Error('Cancel Error')) };
            const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
            await scheduler.cancelScheduledQuotation('job_123', mockPool);
            expect(consoleSpy).toHaveBeenCalled();
            consoleSpy.mockRestore();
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

        it('should handle invalid cron in resume', async () => {
            const mockPool = {};
            const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
            mockCronValidate.mockReturnValue(false);
            await scheduler.resumeScheduledQuotation('job_123', 300, 'invalid', mockPool);
            expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Error resuming'), 'Invalid cron expression: invalid');
            consoleSpy.mockRestore();
        });
    });

    describe('getActiveJobs', () => {
        it('should return list of active jobs', async () => {
            const mockPool = { query: jest.fn().mockResolvedValue({}) };
            await scheduler.scheduleQuotation({ id: 500 }, 'weekly', null, null, mockPool);
            const jobs = scheduler.getActiveJobs();
            expect(jobs.length).toBeGreaterThan(0);
            expect(jobs[0]).toHaveProperty('quotationId');
        });
    });

    describe('loadScheduledJobsFromDatabase', () => {
        it('should load active jobs from DB and schedule them', async () => {
            const mockClient = {
                query: jest.fn().mockResolvedValue({
                    rows: [
                        { job_id: 'job_456', quotation_id: 400, schedule_cron: '0 0 * * *', status: 'Active' },
                        { job_id: 'job_789', quotation_id: 500, schedule_cron: 'invalid', status: 'Active' },
                        { job_id: 'job_paused', quotation_id: 600, schedule_cron: '0 0 * * *', status: 'Paused' }
                    ]
                }),
                release: jest.fn()
            };
            const mockPool = { connect: jest.fn().mockResolvedValue(mockClient) };

            // Mock validate: true for the first and third, false for the second
            mockCronValidate.mockImplementation((cron) => cron === '0 0 * * *');

            await scheduler.loadScheduledJobsFromDatabase(mockPool);

            expect(mockClient.query).toHaveBeenCalledWith(expect.stringContaining('SELECT qsj.*, q.id as quotation_id'));
            expect(mockCronSchedule).toHaveBeenCalledTimes(1); // Only for 'Active' and valid cron
        });

        it('should handle database error in loadScheduledJobsFromDatabase', async () => {
            const mockClient = { query: jest.fn().mockRejectedValue(new Error('Load Fatal')), release: jest.fn() };
            const mockPool = { connect: jest.fn().mockResolvedValue(mockClient) };
            const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
            await scheduler.loadScheduledJobsFromDatabase(mockPool);
            expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Error loading scheduled jobs'), 'Load Fatal');
            consoleSpy.mockRestore();
        });
    });
});
