#!/usr/bin/env node

/**
 * Simple Gmail App Password Setup
 * Usage: node setup-gmail-simple.js YOUR_16_CHAR_PASSWORD
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const appPassword = process.argv[2];

if (!appPassword) {
  console.log(`
❌ Error: Password not provided

Usage: node setup-gmail-simple.js YOUR_PASSWORD

Example: node setup-gmail-simple.js abcdefghijklmnop

Steps:
1. Go to: https://myaccount.google.com/apppasswords
2. Select: Gmail + Windows Computer
3. Copy the 16-character password (without spaces)
4. Run: node setup-gmail-simple.js PASSWORD_HERE
`);
  process.exit(1);
}

// Sanitize password (remove spaces)
const cleanPassword = appPassword.replaceAll(/\s/g, "");

if (cleanPassword.length !== 16) {
  console.error(
    `\n❌ Invalid password length: ${cleanPassword.length} characters`
  );
  console.error(`   App Password should be 16 characters`);
  console.error(`   Example: abcdefghijklmnop\n`);
  process.exit(1);
}

// Update .env file
const envPath = path.join(__dirname, ".env");

if (!fs.existsSync(envPath)) {
  console.error(`\n❌ .env file not found at: ${envPath}\n`);
  process.exit(1);
}

let envContent = fs.readFileSync(envPath, "utf8");

// Update IMAP_PASS
if (envContent.includes("IMAP_PASS=")) {
  envContent = envContent.replaceAll(
    /IMAP_PASS=.*/g,
    `IMAP_PASS=${cleanPassword}`
  );
} else {
  envContent += `\nIMAP_PASS=${cleanPassword}`;
}

fs.writeFileSync(envPath, envContent);

console.log(`
✅ SUCCESS! Gmail App Password Updated

📝 Configuration:
   GMAIL_USER: sales@radhagovind.co
   IMAP_PASS: ••••••••••••••••

🚀 Next Steps:
   1. Restart the backend server:
      node index.js
   
   2. Try sending a quotation email
   
   3. Check the logs for:
      ✅ Gmail SMTP configured (fallback from OAuth2)
      ✅ Email sent to ...

💡 Troubleshooting:
   - Make sure you copied exactly 16 characters
   - No spaces or extra characters
   - Password is case-sensitive
   - Backend must be restarted after .env update
`);
