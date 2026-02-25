import { generateQuotationPdf } from '../../utils/quotation-pdf-generator.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { jest } from '@jest/globals';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('quotation-pdf-generator.js', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should generate a PDF buffer with basic data', async () => {
        const data = {
            quote_number: 'QT-12345',
            date: '12/12/2023',
            client_name: 'Test Client',
            client_email: 'test@example.com',
            client_phone: '1234567890',
            subject: 'Test Subject',
            items: [{ name: 'Test Item' }],
            quality_grade: 'A',
            quantity: 100,
            unit: 'MT',
            price_basis: 'FOB',
            port_of_loading: 'Houston',
            delivery_port: 'Mumbai',
            packing: 'Bulk',
            free_days_pod: '10',
            payment_terms: 'LC',
            validity: '7 days',
            total_price: '$1000'
        };

        const pdfBuffer = await generateQuotationPdf(data, null);

        expect(pdfBuffer).toBeInstanceOf(Buffer);
        expect(pdfBuffer.length).toBeGreaterThan(0);
    });

    it('should handle missing data gracefully and use defaults', async () => {
        const data = {};
        const pdfBuffer = await generateQuotationPdf(data, null);

        expect(pdfBuffer).toBeInstanceOf(Buffer);
        expect(pdfBuffer.length).toBeGreaterThan(0);
    });

    it('should include logo if path exists', async () => {
        // We will create a dummy logo file to pass fs.existsSync
        const dummyLogoPath = path.join(__dirname, 'dummy_logo.jpg');
        fs.writeFileSync(dummyLogoPath, 'dummy data');

        // We expect it to try to load the image. Since it's not a real image, PDFKit will throw, 
        // but the generator has a try/catch around doc.image and falls back to text.
        // This gives us coverage for the try/catch block.
        const pdfBuffer = await generateQuotationPdf({}, dummyLogoPath);

        expect(pdfBuffer).toBeInstanceOf(Buffer);

        // cleanup
        fs.unlinkSync(dummyLogoPath);
    });
});
