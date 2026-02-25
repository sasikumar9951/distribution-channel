#!/usr/bin/env node

/**
 * Quick Gmail App Password Setup Helper
 *
 * This script helps you set up Gmail with an App Password instead of OAuth2.
 * This is simpler if you already have 2-factor authentication enabled.
 */

import readline from "node:readline";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

console.log(`
╔═══════════════════════════════════════════════════════════════╗
║       Gmail App Password Setup - Quick Configuration           ║
╚═══════════════════════════════════════════════════════════════╝

⚠️  Prerequisites:
   • Gmail account with 2-factor authentication enabled
   • Google App Password generated

📋 Steps to get App Password:
   1. Go to: https://myaccount.google.com/apppasswords
   2. Select: App = Gmail, Device = Windows Computer
   3. Google will show a 16-character password
   4. Paste it below when prompted

`);

rl.question(
  "📌 Do you have your 16-character App Password ready? (yes/no): ",
  (answer) => {
    if (answer.toLowerCase() !== "yes") {
      console.log("\n📖 Please follow these steps:");
      console.log(
        "   1. Enable 2-Step Verification: https://myaccount.google.com/security"
      );
      console.log(
        "   2. Generate App Password: https://myaccount.google.com/apppasswords"
      );
      console.log("   3. Come back and run this script again\n");
      rl.close();
      process.exit(0);
    }

    rl.question(
      "\n🔐 Paste your 16-character App Password: ",
      (appPassword) => {
        const sanitized = appPassword.replaceAll(/\s/g, "").toLowerCase();

        if (sanitized.length !== 16) {
          console.error(
            "\n❌ Invalid length. App password should be 16 characters (without spaces)."
          );
          rl.close();
          process.exit(1);
        }

        // Read current .env
        const envPath = path.join(__dirname, ".env");
        let envContent = fs.readFileSync(envPath, "utf8");

        // Update or add IMAP_PASS
        if (envContent.includes("IMAP_PASS=")) {
          envContent = envContent.replaceAll(
            /IMAP_PASS=.*/g,
            `IMAP_PASS=${sanitized}`
          );
        } else {
          envContent += `\nIMAP_PASS=${sanitized}`;
        }

        // Comment out OAuth2 fields if present
        envContent = envContent.replace(
          /^GMAIL_CLIENT_ID=/m,
          "# GMAIL_CLIENT_ID="
        );
        envContent = envContent.replace(
          /^GMAIL_CLIENT_SECRET=/m,
          "# GMAIL_CLIENT_SECRET="
        );
        envContent = envContent.replace(
          /^GMAIL_REFRESH_TOKEN=/m,
          "# GMAIL_REFRESH_TOKEN="
        );

        fs.writeFileSync(envPath, envContent);

        console.log(`
✅ App Password saved successfully!

📝 Configuration:
   IMAP_PASS=${sanitized}

📧 Email Provider: Gmail (SMTP)
🔐 Authentication: App Password

🚀 Next Steps:
   1. Make sure the backend is NOT running
   2. Restart the backend server:
      node index.js
   3. Test by sending a quotation email

💡 If you need to revert to OAuth2 token:
   1. Run: node generate-gmail-token.js
   2. Follow the OAuth2 setup steps
    `);

        rl.close();
      }
    );
  }
);
