import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const filePath = path.join(__dirname, 'tests/routes/quotation.test.js');
let content = fs.readFileSync(filePath, 'utf8');

// The JSON string send test:
// Replace everything between `it('should handle recipients as JSON string in send', async () => {` and `const response = await request(app)`
content = content.replace(
    /it\('should handle recipients as JSON string in send', async \(\) => \{[\s\S]*?const response = await request\(app\)/,
    `it('should handle recipients as JSON string in send', async () => {
            mockClient.query.mockImplementation(commonQueryMock);

            const response = await request(app)`
);

// The PDF fail test:
// Replace everything between `it('should handle PDF generation error in send-now flow', async () => {` and `const response = await request(app)`
content = content.replace(
    /it\('should handle PDF generation error in send-now flow', async \(\) => \{[\s\S]*?const response = await request\(app\)/,
    `it('should handle PDF generation error in send-now flow', async () => {
            mockClient.query.mockImplementation(commonQueryMock);
            mockGeneratePdf.mockRejectedValueOnce(new Error('PDF Fail'));

            const response = await request(app)`
);

// The WhatsApp fail test:
// Replace everything between `it('should handle WhatsApp send failure in notifications', async () => {` and `const response = await request(app)`
content = content.replace(
    /it\('should handle WhatsApp send failure in notifications', async \(\) => \{[\s\S]*?const response = await request\(app\)/,
    `it('should handle WhatsApp send failure in notifications', async () => {
            mockClient.query.mockImplementation(commonQueryMock);
            mockPool.query.mockImplementation(commonQueryMock);
            mockSendWhatsApp.mockRejectedValueOnce(new Error('WA Fail'));

            const response = await request(app)`
);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Fixed using regex!');
