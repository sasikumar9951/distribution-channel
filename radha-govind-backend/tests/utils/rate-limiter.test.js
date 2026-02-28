import { jest } from "@jest/globals";
import { RateLimiter } from "../../utils/rate-limiter.js";

describe("RateLimiter utility", () => {
    let limiter;
    let mockReq;
    let mockRes;
    let next;

    beforeEach(() => {
        limiter = new RateLimiter({
            windowMs: 1000,
            maxRequests: 2,
        });
        mockReq = {
            ip: "127.0.0.1",
            connection: {},
            socket: {},
            user: null,
        };
        mockRes = {
            set: jest.fn(),
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis(),
        };
        next = jest.fn();
    });

    afterEach(() => {
        limiter.destroy();
    });

    test("should allow requests within limit", () => {
        const middleware = limiter.middleware();
        middleware(mockReq, mockRes, next);
        expect(next).toHaveBeenCalled();
        expect(mockRes.status).not.toHaveBeenCalled();
    });

    test("should block requests exceeding limit", () => {
        const middleware = limiter.middleware();

        // Request 1
        middleware(mockReq, mockRes, next);
        // Request 2
        middleware(mockReq, mockRes, next);
        // Request 3 - should be blocked
        middleware(mockReq, mockRes, next);

        expect(next).toHaveBeenCalledTimes(2);
        expect(mockRes.status).toHaveBeenCalledWith(429);
        expect(mockRes.json).toHaveBeenCalledWith(
            expect.objectContaining({ error: expect.any(String) })
        );
    });

    test("should use user.id in key if available", () => {
        mockReq.user = { id: "user123" };
        const key = limiter.getKey(mockReq);
        expect(key).toContain("user123");
    });

    test("should reset limit for a key", () => {
        const middleware = limiter.middleware();
        const key = limiter.getKey(mockReq);

        middleware(mockReq, mockRes, next);
        middleware(mockReq, mockRes, next);
        limiter.reset(key);
        middleware(mockReq, mockRes, next);

        expect(next).toHaveBeenCalledTimes(3);
    });

    test("should clear all data", () => {
        const middleware = limiter.middleware();
        middleware(mockReq, mockRes, next);
        limiter.clear();
        expect(limiter.store.size).toBe(0);
    });

    test("cleanup removes expired entries", () => {
        // Add a fake old entry
        limiter.store.set("old-key", [Date.now() - 2000]);
        limiter.cleanup();
        expect(limiter.store.has("old-key")).toBe(false);
    });
});
