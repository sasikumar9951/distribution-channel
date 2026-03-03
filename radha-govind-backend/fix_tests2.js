import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const filePath = path.join(__dirname, 'tests/routes/quotation.test.js');
let content = fs.readFileSync(filePath, 'utf8');

// Fix the JSON send test to use commonQueryMock
const jsonTestFind = `it('should handle recipients as JSON string in send', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1, subject: 'S' }] }); // INSERT/SELECT quotation
            mockClient.query.mockResolvedValueOnce({ rows: [] }); // processSendRecipients select
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 10 }] }); // processSendRecipients insert
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 10, recipient_email: 'a@b.com' }] }); // notify select recipients
            mockClient.query.mockResolvedValueOnce({ rows: [{ feedback_token: 'tk' }] }); // notify select token
            mockClient.query.mockResolvedValueOnce({}); // notify update status
            mockClient.query.mockResolvedValueOnce({}); // COMMIT`;

const jsonTestReplace = `it('should handle recipients as JSON string in send', async () => {
            mockClient.query.mockImplementation(commonQueryMock);`;

content = content.replace(jsonTestFind, jsonTestReplace);


// Fix the WhatsApp failure test
const waTestFind = `it('should handle WhatsApp send failure in notifications', async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [{ id: 10, recipient_phone: '123' }] }); // GET recipient
            mockPool.query.mockResolvedValueOnce({ rows: [{ id: 1, subject: 'S' }] }); // GET quotation

            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 10, recipient_phone: '123' }] }); // notify select recipients
            mockClient.query.mockResolvedValueOnce({ rows: [{ feedback_token: 'tk' }] }); // notify select token
            mockSendWhatsApp.mockRejectedValueOnce(new Error('WA Fail'));
            mockClient.query.mockResolvedValueOnce({}); // notify update status to Failed`;

const waTestReplace = `it('should handle WhatsApp send failure in notifications', async () => {
            mockClient.query.mockImplementation(commonQueryMock);
            mockPool.query.mockImplementation(commonQueryMock);
            mockSendWhatsApp.mockRejectedValueOnce(new Error('WA Fail'));`;

content = content.replace(waTestFind, waTestReplace);

// I will also fix "should handle PDF generation error in send-now flow" just in case it's failing silently or will fail when run together, it had similar manual mocks that miss the update queries.
const pdfTestFind = `it('should handle PDF generation error in send-now flow', async () => {
            mockClient.query.mockResolvedValueOnce({}); // BEGIN
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }); // INSERT quotation
            mockClient.query.mockResolvedValueOnce({ rows: [] }); // processSendRecipients select
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 10 }] }); // processSendRecipients insert
            mockGeneratePdf.mockRejectedValueOnce(new Error('PDF Fail'));
            mockClient.query.mockResolvedValueOnce({ rows: [{ id: 10, recipient_email: 'a@b.com' }] }); // notify select recipients
            mockClient.query.mockResolvedValueOnce({ rows: [{ feedback_token: 'tk' }] }); // notify select token
            mockClient.query.mockResolvedValueOnce({}); // notify update status
            mockClient.query.mockResolvedValueOnce({}); // COMMIT`;

const pdfTestReplace = `it('should handle PDF generation error in send-now flow', async () => {
            mockClient.query.mockImplementation(commonQueryMock);
            mockGeneratePdf.mockRejectedValueOnce(new Error('PDF Fail'));`;

content = content.replace(pdfTestFind, pdfTestReplace);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Final fixes applied.');
