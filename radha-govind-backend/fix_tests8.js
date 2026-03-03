import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const filePath = path.join(__dirname, 'tests/routes/quotation.test.js');
let content = fs.readFileSync(filePath, 'utf8');

const additionalTests = `
    describe('Missing Coverage Branches', () => {
        beforeEach(() => {
            jest.clearAllMocks();
        });

        it('should handle product_id fetching during PDF generation', async () => {
            mockClient.query.mockImplementation((sql, params) => {
                if (sql.toUpperCase().includes('SELECT NAME FROM PRODUCTS')) {
                    return Promise.resolve({ rows: [{ name: 'Test Product' }], rowCount: 1 });
                }
                return commonQueryMock(sql, params);
            });

            const response = await request(app)
                .post('/api/quotation/send')
                .send({ subject: 'Product Test', recipients: 'test@testing.com', product_id: 100 });
            
            expect(response.status).toBe(200);
        });

        it('should handle DB failure in GET /:id/feedback', async () => {
            mockPool.query.mockRejectedValueOnce(new Error('Feedback DB Fail'));
            const response = await request(app).get('/api/quotation/1/feedback');
            expect(response.status).toBe(500);
        });

        it('should list feedback for a quotation', async () => {
             mockPool.query.mockImplementation((sql, params) => {
                 return Promise.resolve({ rows: [{ id: 1, feedback_comment: "Good" }] });
             });
             const response = await request(app).get('/api/quotation/1/feedback');
             expect(response.status).toBe(200);
             expect(response.body.feedback[0].feedback_comment).toBe("Good");
        });

        it('should handle DB failure in GET /:id/feedback/list', async () => {
            mockPool.query.mockImplementation((sql, params) => {
                if (sql.includes('SELECT * FROM quotations')) {
                    return Promise.resolve({ rowCount: 1, rows: [{ id: 1 }] });
                }
                return Promise.reject(new Error('Feedback List DB Fail'));
            });
            const response = await request(app).get('/api/quotation/1/feedback/list');
            expect(response.status).toBe(500);
        });

        it('should return 404 if quotation missing in GET /:id/feedback/list', async () => {
            mockPool.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
            const response = await request(app).get('/api/quotation/999/feedback/list');
            expect(response.status).toBe(404);
        });

        it('should handle DB failure in GET /manufacturer-learning/:id', async () => {
            mockPool.query.mockRejectedValueOnce(new Error('Manufacturer DB Fail'));
            const response = await request(app).get('/api/quotation/manufacturer-learning/1');
            expect(response.status).toBe(500);
        });

        it('should handle DB failure in GET /health/test', async () => {
            mockPool.query.mockRejectedValueOnce(new Error('Health Test DB Fail'));
            const response = await request(app).get('/api/quotation/health/test');
            expect(response.status).toBe(500);
        });
        
        it('should handle DB failure in GET /:id/reminders', async () => {
            mockPool.query.mockRejectedValueOnce(new Error('Reminders DB Fail'));
            const response = await request(app).get('/api/quotation/1/reminders');
            expect(response.status).toBe(500);
        });

        it('should handle DB failure in GET /:id/whatsapp-history', async () => {
            mockPool.query.mockRejectedValueOnce(new Error('WA History DB Fail'));
            const response = await request(app).get('/api/quotation/1/whatsapp-history');
            expect(response.status).toBe(500);
        });
        
        it('should handle DB error in GET /health/recent', async () => {
            mockPool.query.mockRejectedValueOnce(new Error('Recent Health DB Fail'));
            const response = await request(app).get('/api/quotation/health/recent');
            expect(response.status).toBe(500);
        });
    });
});
`;

let lines = content.trimEnd().split(String.raw`\n`);
// Assuming the last line is "});", if not find it and replace from there
const lastLineIdx = lines.reduce((acc, line, idx) => line.trim() === '});' ? idx : acc, -1);
if (lastLineIdx === -1) {
    console.log('Failed to find }); at end of file');
} else {
    lines.splice(lastLineIdx, 1, additionalTests);
    fs.writeFileSync(filePath, lines.join(String.raw`\n`), 'utf8');
    console.log('Successfully injected tests.');
}
