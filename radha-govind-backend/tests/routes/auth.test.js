import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import authRouterFactory from '../../routes/auth.js';
import { limiters } from '../../utils/rate-limiter.js';

jest.spyOn(limiters, 'strict').mockImplementation(() => (req, res, next) => next());

describe('Auth routes', () => {
    let app;
    let mockPool;

    beforeEach(() => {
        mockPool = {
            query: jest.fn(),
        };

        const router = authRouterFactory(mockPool);
        app = express();
        app.use(express.json());
        app.use('/api/auth', router);

        jest.clearAllMocks();
        process.env.JWT_SECRET = 'test_secret';
    });

    it('should return 401 if user not found', async () => {
        mockPool.query.mockResolvedValueOnce({ rows: [] });

        const response = await request(app)
            .post('/api/auth/login')
            .send({ email: 'test@test.com', password: 'password123' });

        expect(response.status).toBe(401);
        expect(response.body.message).toBe('Invalid credentials');
    });

    it('should return 401 if password does not match', async () => {
        mockPool.query.mockResolvedValueOnce({
            rows: [{ id: 1, email: 'test@test.com', password: 'hashedpassword', name: 'Test User' }]
        });
        jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(false);

        const response = await request(app)
            .post('/api/auth/login')
            .send({ email: 'test@test.com', password: 'wrongpassword' });

        expect(response.status).toBe(401);
        expect(response.body.message).toBe('Invalid credentials');
    });

    it('should return token and user name on successful login', async () => {
        const user = { id: 1, email: 'test@test.com', password: 'hashedpassword', name: 'Test User' };
        mockPool.query.mockResolvedValueOnce({ rows: [user] });
        jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(true);
        jest.spyOn(jwt, 'sign').mockReturnValue('mocked_token');

        const response = await request(app)
            .post('/api/auth/login')
            .send({ email: 'test@test.com', password: 'password123' });

        expect(response.status).toBe(200);
        expect(response.body.message).toBe('Login successful!');
        expect(response.body.token).toBe('mocked_token');
        expect(response.body.name).toBe('Test User');
    });

    it('should handle DB errors', async () => {
        mockPool.query.mockRejectedValueOnce(new Error('DB connection failed'));

        const response = await request(app)
            .post('/api/auth/login')
            .send({ email: 'test@test.com', password: 'password123' });

        expect(response.status).toBe(500);
        expect(response.body.message).toBe('Login failed!');
        expect(response.body.error).toBe('DB connection failed');
    });
});
