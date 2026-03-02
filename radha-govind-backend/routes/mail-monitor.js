import express from "express";
import Imap from "imap-simple";
import { simpleParser } from "mailparser";
import axios from "axios";
import { limiters } from "../utils/rate-limiter.js";

// Helper function to build IMAP Config
async function getImapConfig() {
  const {
    IMAP_HOST, IMAP_PORT, IMAP_USER, IMAP_PASS, IMAP_TLS, IMAP_ALLOW_SELF_SIGNED,
    GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN,
  } = process.env;

  const tlsEnabled = IMAP_TLS !== "false";
  const rejectUnauthorized = IMAP_ALLOW_SELF_SIGNED !== "true";

  if (IMAP_HOST && IMAP_USER && IMAP_PASS) {
    return {
      imap: {
        user: IMAP_USER, password: IMAP_PASS, host: IMAP_HOST,
        port: Number(IMAP_PORT) || 993, tls: tlsEnabled,
        tlsOptions: { rejectUnauthorized }, authTimeout: 3000,
      },
    };
  }

  if (IMAP_USER && !IMAP_PASS && GMAIL_CLIENT_ID && GMAIL_CLIENT_SECRET && GMAIL_REFRESH_TOKEN) {
    try {
      const tokenRes = await axios.post(
        "https://oauth2.googleapis.com/token",
        new URLSearchParams({
          client_id: GMAIL_CLIENT_ID, client_secret: GMAIL_CLIENT_SECRET,
          refresh_token: GMAIL_REFRESH_TOKEN, grant_type: "refresh_token",
        }).toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
      );
      const accessToken = tokenRes.data?.access_token;
      if (!accessToken) {
        console.warn("⚠️  Failed to obtain Gmail access token from refresh token");
        return null;
      }
      const xoauth2Str = Buffer.from(`user=${IMAP_USER}\x01auth=Bearer ${accessToken}\x01\x01`).toString("base64");
      return {
        imap: {
          user: IMAP_USER, xoauth2: xoauth2Str, host: IMAP_HOST || "imap.gmail.com",
          port: Number(IMAP_PORT) || 993, tls: true,
          tlsOptions: { rejectUnauthorized }, authTimeout: 3000,
        },
      };
    } catch (err) {
      console.warn("⚠️  Failed to exchange Gmail refresh token:", err.message);
      return null;
    }
  }

  console.warn("⚠️  IMAP not configured. Set IMAP_HOST/IMAP_USER/IMAP_PASS or Gmail OAuth2 vars");
  return null;
}

// Helper function to connect to IMAP with fallback
async function connectToImap(imapConfig) {
  try {
    return await Imap.connect(imapConfig);
  } catch (err) {
    const isSelfSigned =
      err?.code === "DEPTH_ZERO_SELF_SIGNED_CERT" ||
      err?.code === "SELF_SIGNED_CERT_IN_CHAIN" ||
      err?.message?.toLowerCase().includes("self-signed");

    if (isSelfSigned) {
      if (process.env.IMAP_ALLOW_SELF_SIGNED === "true") {
        console.warn("⚠️  IMAP Warning: self-signed certificate detected — retrying with relaxed TLS");
        try {
          const fallback = structuredClone(imapConfig);
          fallback.imap = fallback.imap || {};
          fallback.imap.tlsOptions = { ...fallback.imap.tlsOptions, rejectUnauthorized: false };
          return await Imap.connect(fallback);
        } catch (error_) {
          console.warn("⚠️  IMAP Error after retrying with relaxed TLS:", error_?.message || error_);
          return null;
        }
      }
      console.warn("⚠️  IMAP Error: self-signed certificate. To bypass set IMAP_ALLOW_SELF_SIGNED=true in .env (not recommended for production).");
      return null;
    }
    console.warn("⚠️  IMAP Error (polling skipped):", err.message || err);
    return null;
  }
}

// Helper to process a single message from IMAP
async function processSingleMessage(item, pool) {
  const all = item.parts.find((p) => p.which === "TEXT");
  const header = item.parts.find((p) => p.which?.indexOf("HEADER") === 0);
  const raw = all ? all.body : "";
  const parsed = await simpleParser(item.attributes ? item.attributes["BODY[]"] : raw).catch(() => null);

  let fromEmail = "";
  let fromName = "";
  if (parsed?.from?.value?.[0]) {
    fromEmail = parsed.from.value[0].address;
    fromName = parsed.from.value[0].name;
  }

  let subject = "";
  if (parsed) {
    subject = parsed.subject;
  } else if (header) {
    subject = Array.isArray(header.body.subject) ? header.body.subject[0] : header.body.subject;
  }

  const messageId = parsed ? parsed.messageId : null;
  const inReplyTo = parsed ? parsed.inReplyTo : null;
  const body = parsed ? parsed.text || parsed.html || "" : raw;

  try {
    await pool.query(
      `INSERT INTO mail_replies(message_id, in_reply_to, from_email, from_name, to_email, subject, body, raw, received_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [messageId, inReplyTo, fromEmail, fromName, process.env.IMAP_USER, subject, body, raw, new Date()]
    );
  } catch (err) {
    console.warn("Failed to store mail reply", err.message);
  }
}

// Helper function to process unseen messages
async function processMessages(connection, pool) {
  await connection.openBox("INBOX");
  const messages = await connection.search(["UNSEEN"], {
    bodies: ["HEADER.FIELDS (FROM TO SUBJECT MESSAGE-ID IN-REPLY-TO)", "TEXT"],
    markSeen: true,
  });

  for (const item of messages) {
    await processSingleMessage(item, pool);
  }
  await connection.end();
}

// Poll IMAP mailbox for unseen messages and store replies
const pollImap = async (pool) => {
  const imapConfig = await getImapConfig();
  if (!imapConfig) return;

  const connection = await connectToImap(imapConfig);
  if (!connection) return;

  await processMessages(connection, pool);
}

// Export router factory and pollImap helper
const mailMonitorRouterFactory = (pool) => {
  const router = express.Router();
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();

  // Endpoint to list recent replies
  router.get("/replies", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware at line 201
      const r = await pool.query(
        "SELECT * FROM mail_replies ORDER BY received_at DESC LIMIT 100"
      );
      res.json({ data: r.rows });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // Get mail replies with optional filters
  router.get("/replies/filter", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware at line 214
      const { status, quotation_id } = req.query;
      let query = "SELECT * FROM mail_replies WHERE 1=1";
      const params = [];

      if (status) {
        query += " AND status=$" + (params.length + 1);
        params.push(status);
      }

      if (quotation_id) {
        query += " AND quotation_id=$" + (params.length + 1);
        params.push(quotation_id);
      }

      query += " ORDER BY received_at DESC LIMIT 100";

      const result = await pool.query(query, params);
      res.json({ data: result.rows });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // Get a specific mail reply
  router.get("/replies/:id", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware at line 241
      const result = await pool.query(
        "SELECT * FROM mail_replies WHERE id=$1",
        [req.params.id]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({ error: "Reply not found" });
      }

      res.json({ data: result.rows[0] });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // Update mail reply status and link to quotation
  router.put("/replies/:id", moderateLimiter, async (req, res) => {
    const { status, quotation_id, admin_notes } = req.body;

    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by moderateLimiter middleware at line 260
      const result = await pool.query(
        `UPDATE mail_replies 
         SET status=$1, quotation_id=$2, admin_notes=$3, updated_at=NOW() 
         WHERE id=$4 
         RETURNING *`,
        [status, quotation_id, admin_notes, req.params.id]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({ error: "Reply not found" });
      }

      res.json({
        message: "Reply updated successfully",
        data: result.rows[0],
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // Start a short poll to check IMAP and store replies - run on-demand
  router.post("/poll", moderateLimiter, async (req, res) => {
    try {
      await pollImap(pool);
      res.json({ message: "Polled" });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // GET: Real Gmail Inbox preview (last 10 messages)
  router.get("/inbox", lenientLimiter, async (req, res) => {
    const tlsEnabled = process.env.IMAP_TLS !== "false";
    const rejectUnauthorized = process.env.IMAP_ALLOW_SELF_SIGNED !== "true";

    const config = {
      imap: {
        user: process.env.IMAP_USER,
        host: process.env.IMAP_HOST || "imap.gmail.com",
        port: Number(process.env.IMAP_PORT) || 993,
        tls: tlsEnabled,
        tlsOptions: { rejectUnauthorized },
        authTimeout: 3000,
      },
    };

    // If a password is provided, use it; otherwise try Gmail OAuth2 when available
    if (process.env.IMAP_PASS) {
      config.imap.password = process.env.IMAP_PASS;
    } else if (
      process.env.GMAIL_CLIENT_ID &&
      process.env.GMAIL_CLIENT_SECRET &&
      process.env.GMAIL_REFRESH_TOKEN &&
      process.env.IMAP_USER
    ) {
      try {
        const tokenRes = await axios.post(
          "https://oauth2.googleapis.com/token",
          new URLSearchParams({
            client_id: process.env.GMAIL_CLIENT_ID,
            client_secret: process.env.GMAIL_CLIENT_SECRET,
            refresh_token: process.env.GMAIL_REFRESH_TOKEN,
            grant_type: "refresh_token",
          }).toString(),
          { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
        );

        const accessToken = tokenRes.data?.access_token;
        if (accessToken) {
          const xoauth2Str = Buffer.from(
            `user=${process.env.IMAP_USER}\x01auth=Bearer ${accessToken}\x01\x01`
          ).toString("base64");
          config.imap.xoauth2 = xoauth2Str;
        }
      } catch (err) {
        console.warn(
          "⚠️  Failed to obtain Gmail access token for /inbox:",
          err.message || err
        );
      }
    }

    try {
      const connection = await Imap.connect(config);
      await connection.openBox("INBOX");

      const searchCriteria = ["ALL"];
      const fetchOptions = {
        bodies: ["HEADER", "TEXT"],
        markSeen: false,
        struct: true,
      };
      const messages = await connection.search(searchCriteria, fetchOptions);
      const latest = messages.slice(-10).reverse();

      const emails = latest.map((item) => {
        const header = item.parts.find(
          (p) => p.which?.indexOf("HEADER") === 0
        );
        const subject = header?.body?.subject?.[0] || "";
        const from = header?.body?.from?.[0] || "";
        const date = header?.body?.date?.[0] || "";
        const uid = item.attributes?.uid;
        return { id: uid, from, subject, date };
      });

      connection.end();
      res.json({ success: true, data: emails });
    } catch (err) {
      console.error("IMAP Error:", err);
      res
        .status(500)
        .json({ success: false, error: "Failed to connect to IMAP" });
    }
  });

  return router;
};

export default mailMonitorRouterFactory;
export { pollImap };
