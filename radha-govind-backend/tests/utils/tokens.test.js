import { jest } from '@jest/globals';
import {
    generateFeedbackToken,
    calculateTokenExpiration,
    buildFeedbackUrl,
    createFeedbackToken,
    verifyFeedbackToken,
    markFeedbackSubmitted,
    getTokenStatus,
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

    describe("Database interaction functions", () => {
        let mockPool;

        beforeEach(() => {
            mockPool = {
                query: jest.fn(),
            };
        });

        test("createFeedbackToken should update database and return token info", async () => {
            mockPool.query.mockResolvedValueOnce({ rowCount: 1 });
            const result = await createFeedbackToken(1, mockPool);

            expect(result.token).toHaveLength(64);
            expect(result.hoursValid).toBe(48);
            expect(mockPool.query).toHaveBeenCalledWith(
                expect.stringContaining("UPDATE quotation_recipients"),
                [result.token, expect.any(Date), 1]
            );
        });

        test("verifyFeedbackToken should return valid status for correct token", async () => {
            const mockRecipient = {
                id: 1,
                quotation_id: 10,
                feedback_token: "valid-token",
                feedback_token_expires: new Date(Date.now() + 10000),
                feedback_submitted_at: null,
            };
            mockPool.query.mockResolvedValueOnce({ rows: [mockRecipient] });

            const result = await verifyFeedbackToken("valid-token", 1, mockPool);
            expect(result.valid).toBe(true);
            expect(result.recipientId).toBe(1);
        });

        test("verifyFeedbackToken should return invalid for expired token", async () => {
            const mockRecipient = {
                id: 1,
                feedback_token_expires: new Date(Date.now() - 10000),
            };
            mockPool.query.mockResolvedValueOnce({ rows: [mockRecipient] });

            const result = await verifyFeedbackToken("token", 1, mockPool);
            expect(result.valid).toBe(false);
            expect(result.message).toContain("expired");
        });

        test("markFeedbackSubmitted should update database", async () => {
            mockPool.query.mockResolvedValueOnce({ rowCount: 1 });
            await markFeedbackSubmitted(1, mockPool);
            expect(mockPool.query).toHaveBeenCalledWith(
                expect.stringContaining("SET feedback_submitted_at=NOW()"),
                [1]
            );
        });

        test("createFeedbackToken should throw error on DB failure", async () => {
            mockPool.query.mockRejectedValueOnce(new Error("DB Error"));
            await expect(createFeedbackToken(1, mockPool)).rejects.toThrow("DB Error");
        });

        test("verifyFeedbackToken should return invalid for non-existent token/recipient", async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [] });
            const result = await verifyFeedbackToken("token", 1, mockPool);
            expect(result.valid).toBe(false);
            expect(result.message).toContain("Invalid token");
        });

        test("verifyFeedbackToken should return invalid if feedback already submitted", async () => {
            const mockRecipient = {
                id: 1,
                feedback_submitted_at: new Date(),
            };
            mockPool.query.mockResolvedValueOnce({ rows: [mockRecipient] });

            const result = await verifyFeedbackToken("token", 1, mockPool);
            expect(result.valid).toBe(false);
            expect(result.message).toContain("already submitted");
        });

        test("verifyFeedbackToken should handle DB error", async () => {
            mockPool.query.mockRejectedValueOnce(new Error("DB Error"));
            const result = await verifyFeedbackToken("token", 1, mockPool);
            expect(result.valid).toBe(false);
            expect(result.message).toContain("Error verifying token");
        });

        test("markFeedbackSubmitted should throw error on failure", async () => {
            mockPool.query.mockRejectedValueOnce(new Error("DB Error"));
            await expect(markFeedbackSubmitted(1, mockPool)).rejects.toThrow("DB Error");
        });

        test("getTokenStatus should return null if recipient not found", async () => {
            mockPool.query.mockResolvedValueOnce({ rows: [] });
            const result = await getTokenStatus(1, mockPool);
            expect(result).toBeNull();
        });

        test("getTokenStatus should throw error on DB failure", async () => {
            mockPool.query.mockRejectedValueOnce(new Error("DB Error"));
            await expect(getTokenStatus(1, mockPool)).rejects.toThrow("DB Error");
        });

        test("getTokenStatus should return recipient status info", async () => {
            const mockRecipient = {
                id: 1,
                recipient_email: "test@example.com",
                feedback_token: "token",
                feedback_token_expires: new Date(),
                feedback_submitted_at: null,
                status: "sent",
            };
            mockPool.query.mockResolvedValueOnce({ rows: [mockRecipient] });

            const result = await getTokenStatus(1, mockPool);
            expect(result.recipientId).toBe(1);
            expect(result.hasToken).toBe(true);
            expect(result.status).toBe("sent");
        });

        test("getTokenStatus should handle missing expiration", async () => {
            const mockRecipient = {
                id: 1,
                feedback_token_expires: null,
            };
            mockPool.query.mockResolvedValueOnce({ rows: [mockRecipient] });
            const result = await getTokenStatus(1, mockPool);
            expect(result.tokenExpired).toBeNull();
        });
    });
});
