import { jest } from '@jest/globals';

const mockMessagesCreate = jest.fn();
const mockTwilioClient = {
    messages: {
        create: mockMessagesCreate
    }
};
const mockTwilioFunction = jest.fn(() => mockTwilioClient);
mockTwilioFunction.validateRequest = jest.fn();

jest.unstable_mockModule('twilio', () => {
    return {
        default: mockTwilioFunction
    };
});

let getTwilioClient;
let sendQuotationViaWhatsApp;
let updateWhatsAppDeliveryStatus;
let verifyTwilioWebhookSignature;

describe('twilio.js', () => {
    beforeAll(async () => {
        process.env.TWILIO_ACCOUNT_SID = 'fake_sid';
        process.env.TWILIO_AUTH_TOKEN = 'fake_token';
        process.env.TWILIO_WHATSAPP_FROM = '+1234567890';
        process.env.TWILIO_WHATSAPP_TEMPLATE_SID = 'HXtest';

        const twilioModule = await import('../../utils/twilio.js');
        getTwilioClient = twilioModule.getTwilioClient;
        sendQuotationViaWhatsApp = twilioModule.sendQuotationViaWhatsApp;
        updateWhatsAppDeliveryStatus = twilioModule.updateWhatsAppDeliveryStatus;
        verifyTwilioWebhookSignature = twilioModule.verifyTwilioWebhookSignature;
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('sendQuotationViaWhatsApp', () => {
        it('should send WhatsApp template successfully with PDF URL', async () => {
            mockMessagesCreate.mockResolvedValue({ sid: 'SM123' });
            const quotation = { subject: 'Test Quote', cost: 1000, quotation_id: 10 };

            const result = await sendQuotationViaWhatsApp('9876543210', 'John Doe', quotation, 'http://pdfurl.com');

            expect(result.success).toBe(true);
            expect(result.messageSid).toBe('SM123');
            expect(result.templateUsed).toBe(true);
            expect(mockMessagesCreate).toHaveBeenCalled();

            // Extract args from mock
            const callArgs = mockMessagesCreate.mock.calls[0][0];
            expect(callArgs.to).toBe('whatsapp:+9876543210');
            expect(callArgs.contentSid).toBe('HXtest');

            const variables = JSON.parse(callArgs.contentVariables);
            expect(variables['1']).toBe('John Doe');
            expect(variables['5']).toContain('/api/quotation/download/10');
        });

        it('should handle errors cleanly', async () => {
            mockMessagesCreate.mockRejectedValue(new Error('Twilio fail'));
            const quotation = { subject: 'Test Quote', cost: 1000, quotation_id: 10 };

            const result = await sendQuotationViaWhatsApp('9876543210', 'John Doe', quotation, null);

            expect(result.success).toBe(false);
            expect(result.error).toBe('Twilio fail');
        });
    });

    describe('verifyTwilioWebhookSignature', () => {
        it('should verify requests using twilio validateRequest', () => {
            mockTwilioFunction.validateRequest.mockReturnValue(true);
            const isVerified = verifyTwilioWebhookSignature('http://test.com', {}, 'sig123');
            expect(isVerified).toBe(true);
            expect(mockTwilioFunction.validateRequest).toHaveBeenCalledWith('fake_token', 'sig123', 'http://test.com', {});
        });
    });
});
