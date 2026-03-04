
const http = require("node:http");
const url = require("node:url");
const querystring = require("node:querystring");
const fs = require("node:fs");
const path = require("node:path");
const { escapeHtml } = require("./utils/html-escape");

// Configuration
const CLIENT_ID = process.env.GMAIL_CLIENT_ID;
const CLIENT_SECRET = process.env.GMAIL_CLIENT_SECRET;
const REDIRECT_URI = "http://localhost:3001/callback";

console.log(`
╔════════════════════════════════════════════════════════════════╗
║          Gmail OAuth2 Refresh Token Generator                  ║
╚════════════════════════════════════════════════════════════════╝

📋 Configuration:
  REDIRECT_URI: ${REDIRECT_URI}

🔐 Steps:
   1. A browser window will open automatically
   2. Sign in with your Gmail account (sales@radhagovind.co)
   3. Grant permission to the application
   4. You'll be redirected and the token will be displayed
   5. The token will be saved to .env.new for review

⏳ Starting server on port 3001...
`);

let server = null;
let receivedCode = null;

const server_obj = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url);
  const parsedQuery = querystring.parse(parsedUrl.query);

  if (parsedUrl.pathname === "/callback") {
    if (parsedQuery.code) {
      receivedCode = parsedQuery.code;

      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`
        <html>
          <head>
            <title>Authorization Successful</title>
            <style>
              body { font-family: Arial, sans-serif; margin: 50px; text-align: center; }
              .success { color: #2ecc71; font-size: 20px; }
            </style>
          </head>
          <body>
            <h1>✅ Authorization Successful!</h1>
            <p class="success">You can close this window now.</p>
            <p>The refresh token is being generated...</p>
          </body>
        </html>
      `);

      // Exchange code for tokens
      exchangeCodeForToken(receivedCode);
    } else if (parsedQuery.error) {
      // Avoid logging user-controlled data directly. Log only error type.
      console.error("Authorization error callback received.");
      res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`
        <html>
          <body>
            <h1>❌ Authorization Failed</h1>
            <p>An error occurred during authorization. Please check server logs.</p>
          </body>
        </html>
      `);
      process.exit(1);
    }
  } else {
    res.writeHead(404);
    res.end("Not Found");
  }
});

server_obj.listen(3001, () => {
  // Generate the authorization URL
  const authUrl =
    `https://accounts.google.com/o/oauth2/v2/auth?` +
    `client_id=${CLIENT_ID}&` +
    `redirect_uri=${encodeURIComponent(REDIRECT_URI)}&` +
    `response_type=code&` +
    `scope=${encodeURIComponent(
      "https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly"
    )}&` +
    `access_type=offline&` +
    `prompt=consent`;

  console.log(`🌐 Opening browser: ${authUrl}\n`);

  // Try to open browser automatically
  const { execFile } = require("node:child_process");
  const platform = process.platform;

  if (platform === "win32") {
    const runDllPath = process.env.windir ? path.join(process.env.windir, "System32", "rundll32.exe") : String.raw`C:\Windows\System32\rundll32.exe`;
    execFile(runDllPath, ["url.dll,FileProtocolHandler", authUrl]); // nosonar
  } else if (platform === "darwin") {
    execFile("/usr/bin/open", [authUrl]); // nosonar
  } else if (platform === "linux") {
    execFile("/usr/bin/xdg-open", [authUrl]); // nosonar
  }

  console.log(`⏳ Waiting for authorization... (timeout: 5 minutes)\n`);
});

// Timeout after 5 minutes
setTimeout(() => {
  console.error("\n❌ Authorization timeout. Please try again.");
  process.exit(1);
}, 5 * 60 * 1000);

async function exchangeCodeForToken(code) {
  const https = require("node:https");

  const postData = querystring.stringify({
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    code: code,
    grant_type: "authorization_code",
    redirect_uri: REDIRECT_URI,
  });

  const options = {
    hostname: "oauth2.googleapis.com",
    port: 443,
    path: "/token",
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "Content-Length": Buffer.byteLength(postData),
    },
  };

  const req = https.request(options, (res) => {
    let data = "";

    res.on("data", (chunk) => {
      data += chunk;
    });

    res.on("end", () => {
      try {
        const tokens = JSON.parse(data);

        if (tokens.error) {
          console.error(`\n❌ Error exchanging code: ${tokens.error}`);
          console.error(`   ${tokens.error_description}`);
          process.exit(1);
        }

        const refreshToken = tokens.refresh_token;

        // Save refresh token to a .env.new file for manual review. Do NOT echo secrets to stdout.
        const envPath = path.join(__dirname, ".env.new");
        const envContent = `# Copy this GMAIL_REFRESH_TOKEN to your .env file\nGMAIL_REFRESH_TOKEN=${refreshToken}\n\n# Your existing .env values:\nGMAIL_USER=sales@radhagovind.co\nGMAIL_CLIENT_ID=${CLIENT_ID}\nGMAIL_CLIENT_SECRET=${CLIENT_SECRET}\n`;

        fs.writeFileSync(envPath, envContent, { encoding: "utf8", mode: 0o600 });
        console.log(`\n✅ Tokens received and refresh token saved to .env.new`);
        console.log(`💾 Please open .env.new and copy the GMAIL_REFRESH_TOKEN into your production .env. Secrets are NOT printed to the console.`);

        // Close server and exit
        server_obj.close(() => {
          console.log(`✨ Done! Refresh token saved. Exiting.`);
          process.exit(0);
        });
      } catch (err) {
        console.error("\n❌ Failed to parse response:", err.message);
        process.exit(1);
      }
    });
  });

  req.on("error", (err) => {
    console.error("\n❌ Request failed:", err.message);
    process.exit(1);
  });

  req.write(postData);
  req.end();
}

process.on("SIGINT", () => {
  console.log("\n\n⏹️  Aborted by user");
  process.exit(0);
});
