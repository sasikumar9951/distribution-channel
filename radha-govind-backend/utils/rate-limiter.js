/**
 * Rate Limiting Middleware
 * Implements in-memory rate limiting for API endpoints
 */

class RateLimiter {
  constructor(options = {}) {
    this.windowMs = options.windowMs || 60000; // 1 minute by default
    this.maxRequests = options.maxRequests || 100; // 100 requests per window by default
    this.message = options.message || 'Too many requests from this IP';
    this.statusCode = options.statusCode || 429;
    this.store = new Map();
    this.cleanupInterval = setInterval(() => this.cleanup(), this.windowMs);
    if (this.cleanupInterval.unref) {
      this.cleanupInterval.unref();
    }
  }

  /**
   * Middleware function to apply rate limiting
   * @param {Request} req - Express request object
   * @param {Response} res - Express response object
   * @param {Function} next - Express next function
   */
  middleware() {
    return (req, res, next) => {
      const key = this.getKey(req);
      const now = Date.now();
      const windowStart = now - this.windowMs;

      if (!this.store.has(key)) {
        this.store.set(key, []);
      }

      let requests = this.store.get(key);
      // Remove requests outside the current window
      requests = requests.filter(timestamp => timestamp > windowStart);
      this.store.set(key, requests);

      if (requests.length >= this.maxRequests) {
        res.set('Retry-After', Math.ceil(this.windowMs / 1000));
        return res.status(this.statusCode).json({
          error: this.message,
          retryAfter: Math.ceil(this.windowMs / 1000),
        });
      }

      // Add current request timestamp
      requests.push(now);
      this.store.set(key, requests);

      // Add rate limit info to response headers
      res.set('X-RateLimit-Limit', this.maxRequests);
      res.set('X-RateLimit-Remaining', this.maxRequests - requests.length);
      res.set('X-RateLimit-Reset', new Date(now + this.windowMs).toISOString());

      next();
    };
  }

  /**
   * Get a unique key for the request (IP + optional custom identifier)
   * @param {Request} req - Express request object
   * @returns {string} - Unique key for rate limiting
   */
  getKey(req) {
    const ip = req.ip || req.connection.remoteAddress || req.socket.remoteAddress;
    const userId = req.user?.id ? `:${req.user.id}` : '';
    return `${ip}${userId}`;
  }

  /**
   * Clean up old entries from the store periodically
   */
  cleanup() {
    const now = Date.now();
    const windowStart = now - this.windowMs;

    for (const [key, requests] of this.store.entries()) {
      const activeRequests = requests.filter(timestamp => timestamp > windowStart);
      if (activeRequests.length === 0) {
        this.store.delete(key);
      } else {
        this.store.set(key, activeRequests);
      }
    }
  }

  /**
   * Reset rate limit for a specific IP or key
   * @param {string} key - The key to reset
   */
  reset(key) {
    this.store.delete(key);
  }

  /**
   * Clear all rate limit data
   */
  clear() {
    this.store.clear();
  }

  /**
   * Destroy the rate limiter and clear intervals
   */
  destroy() {
    clearInterval(this.cleanupInterval);
    this.clear();
  }
}

/**
 * Factory function to create rate limiting middleware
 * @param {Object} options - Configuration options
 * @returns {Function} - Express middleware
 */
function createRateLimiter(options = {}) {
  const limiter = new RateLimiter(options);
  return limiter.middleware();
}

/**
 * Pre-configured rate limiters for common use cases
 */
const limiters = {
  // Strict rate limiting for sensitive endpoints like login, password reset
  strict: (options = {}) =>
    createRateLimiter({
      windowMs: 15 * 60 * 1000, // 15 minutes
      maxRequests: 5, // 5 requests per 15 minutes
      ...options,
    }),

  // Moderate rate limiting for general API endpoints
  moderate: (options = {}) =>
    createRateLimiter({
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 30, // 30 requests per minute
      ...options,
    }),

  // Lenient rate limiting for public endpoints
  lenient: (options = {}) =>
    createRateLimiter({
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 100, // 100 requests per minute
      ...options,
    }),

  // Very strict for brute force protection
  bruteForce: (options = {}) =>
    createRateLimiter({
      windowMs: 60 * 60 * 1000, // 1 hour
      maxRequests: 10, // 10 requests per hour
      ...options,
    }),
};

export { RateLimiter, createRateLimiter, limiters };
