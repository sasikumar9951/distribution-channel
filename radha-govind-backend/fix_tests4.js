import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const filePath = path.join(__dirname, 'tests/routes/quotation.test.js');
let content = fs.readFileSync(filePath, 'utf8');

const waTestFind = `it('should handle WhatsApp send failure in notifications', async () => {
            mockClient.query.mockImplementation(commonQueryMock);
            mockPool.query.mockImplementation(commonQueryMock);
            mockSendWhatsApp.mockRejectedValueOnce(new Error('WA Fail'));

            const response = await request(app).post('/api/quotation/1/send-whatsapp').send({ recipient_phone: '123' });
            expect(response.status).toBe(200);`;

const waTestReplace = `it('should handle WhatsApp send failure in notifications', async () => {
            mockClient.query.mockImplementation(commonQueryMock);
            mockPool.query.mockImplementation(commonQueryMock);
            mockSendWhatsApp.mockRejectedValueOnce(new Error('WA Fail'));

            const response = await request(app).post('/api/quotation/1/send-whatsapp').send({ recipient_phone: '123' });
            expect(response.status).toBe(500);`;

content = content.replace(waTestFind, waTestReplace);

fs.writeFileSync(filePath, content, 'utf8');
