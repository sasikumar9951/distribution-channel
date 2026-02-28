import {
    generateFeedbackToken,
    calculateTokenExpiration,
    buildFeedbackUrl,
} from "../../utils/tokens.js";

describe("tokens utility", () => {
    describe("generateFeedbackToken", () => {
        test("should generate a 64-character hex string", () => {
            const token = generateFeedbackToken();
            expect(token).toHaveLength(64);
            expect(token).toMatch(/^[0-9a-f]+$/);
        });

        test("should generate unique tokens", () => {
            const token1 = generateFeedbackToken();
            const token2 = generateFeedbackToken();
            expect(token1).not.toBe(token2);
        });
    });

    describe("calculateTokenExpiration", () => {
        test("should calculate expiration 48 hours from now by default", () => {
            const now = new Date();
            const expiration = calculateTokenExpiration();
            const diffInMs = expiration.getTime() - now.getTime();
            const diffInHours = Math.round(diffInMs / (1000 * 60 * 60));
            expect(diffInHours).toBe(48);
        });

        test("should calculate expiration for a custom number of hours", () => {
            const now = new Date();
            const expiration = calculateTokenExpiration(24);
            const diffInMs = expiration.getTime() - now.getTime();
            const diffInHours = Math.round(diffInMs / (1000 * 60 * 60));
            expect(diffInHours).toBe(24);
        });
    });

    describe("buildFeedbackUrl", () => {
        test("should build the correct feedback URL with parameters", () => {
            const baseUrl = "https://example.com";
            const token = "test-token";
            const quotationId = 123;
            const recipientId = 456;

            const url = buildFeedbackUrl(baseUrl, token, quotationId, recipientId);
            const parsedUrl = new URL(url);

            expect(parsedUrl.origin).toBe(baseUrl);
            expect(parsedUrl.pathname).toBe("/quotation-feedback");
            expect(parsedUrl.searchParams.get("token")).toBe(token);
            expect(parsedUrl.searchParams.get("quotation_id")).toBe("123");
            expect(parsedUrl.searchParams.get("recipient_id")).toBe("456");
        });
    });
});
