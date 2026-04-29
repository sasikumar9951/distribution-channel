/**
 * Centralized error handling utilities for the backend.
 * Provides consistent error responses and logging.
 */

// Async route handler wrapper — catches unhandled promise rejections
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Standardized error response
export const sendError = (res, statusCode, message, details = null) => {
  const response = {
    success: false,
    error: message,
    timestamp: new Date().toISOString(),
  };
  if (details && process.env.NODE_ENV !== "production") {
    response.details = details;
  }
  console.error(`[API Error ${statusCode}] ${message}`, details || "");
  return res.status(statusCode).json(response);
};

// Standardized success response
export const sendSuccess = (res, data, message = "Success", statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    timestamp: new Date().toISOString(),
  });
};

// DB client wrapper — auto-releases on error
export const withClient = (pool) => async (handler) => {
  const client = await pool.connect();
  try {
    return await handler(client);
  } finally {
    client.release();
  }
};

// Input validation helper
export const validateRequired = (body, fields) => {
  const missing = fields.filter(f => !body[f] && body[f] !== 0);
  if (missing.length > 0) {
    return `Missing required fields: ${missing.join(", ")}`;
  }
  return null;
};

// Global error handler middleware (add as last middleware in index.js)
export const globalErrorHandler = (err, req, res, _next) => {
  console.error(`[UNHANDLED ERROR] ${req.method} ${req.path}:`, err.message);
  console.error(err.stack);

  // DB connection errors
  if (err.code === "ECONNREFUSED" || err.code === "57P01") {
    return sendError(res, 503, "Database connection unavailable. Please try again.");
  }

  // Query syntax errors
  if (err.code && err.code.startsWith("42")) {
    return sendError(res, 500, "Database query error", err.message);
  }

  // Constraint violations
  if (err.code === "23505") {
    return sendError(res, 409, "Duplicate record already exists");
  }
  if (err.code === "23503") {
    return sendError(res, 400, "Referenced record not found (foreign key violation)");
  }

  return sendError(res, 500, "Internal server error", err.message);
};
