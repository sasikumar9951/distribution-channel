import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { limiters } from "../utils/rate-limiter.js";
const authRouterFactory = (pool) => {
  const router = express.Router();
  const strictLimiter = limiters.strict();

  // POST /api/auth/login
  router.post("/login", strictLimiter, async (req, res) => {
    try {
      const { email, password } = req.body;
      const userQuery = "SELECT * FROM users WHERE email = $1";
      const userResult = await pool.query(userQuery, [email]);

      if (userResult.rows.length === 0) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const user = userResult.rows[0];

      const isPasswordMatch = await bcrypt.compare(password, user.password);

      if (!isPasswordMatch) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const token = jwt.sign(
        { userId: user.id, email: user.email },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
      );

      res.json({ message: "Login successful!", token: token, name: user.name });
    } catch (err) {
      console.error("Error in /api/auth/login:", err);
      res.status(500).json({
        message: "Login failed!",
        error: err.message,
      });
    }
  });

  // Additional auth routes can go here
  // For future implementation

  return router;
};

export default authRouterFactory;
