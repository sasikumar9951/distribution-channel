#!/usr/bin/env node

/**
 * WhatsApp Template Configuration Checker
 * Run: node scripts/check-whatsapp-config.js
 *
 * This script verifies that WhatsApp template messaging is properly configured
 * and helps diagnose error 63016 issues.
 */

const dotenv = require("dotenv");
const path = require("node:path");

// Load environment variables
dotenv.config({ path: path.join(__dirname, "../.env") });

console.log("\n🔍 WhatsApp Message Template Configuration Check\n");
console.log("=".repeat(60));

const checks = {
  TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
  TWILIO_WHATSAPP_FROM: process.env.TWILIO_WHATSAPP_FROM,
  TWILIO_WHATSAPP_TEMPLATE_SID: process.env.TWILIO_WHATSAPP_TEMPLATE_SID,
};

let allConfigured = true;

for (const [key, value] of Object.entries(checks)) {
  const status = value ? "✅" : "❌";
  const masked = value
    ? value.substring(0, 4) +
      "*".repeat(Math.max(0, value.length - 8)) +
      value.substring(value.length - 4)
    : "NOT SET";
  console.log(`${status} ${key}: ${masked}`);

  if (!value) {
    allConfigured = false;
  }
}

console.log("=".repeat(60));

if (!allConfigured) {
  console.log("\n⚠️  CONFIGURATION INCOMPLETE\n");
  console.log("Missing configuration detected. Follow these steps:\n");

  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
    console.log("1️⃣  Get Twilio Credentials:");
    console.log("   - Go to https://console.twilio.com/account");
    console.log("   - Copy Account SID and Auth Token");
    console.log("   - Add to .env: TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN\n");
  }

  if (!process.env.TWILIO_WHATSAPP_FROM) {
    console.log("2️⃣  Get WhatsApp Sender Number:");
    console.log("   - Go to https://console.twilio.com > Messaging > WhatsApp");
    console.log("   - Use your WhatsApp Business Account number");
    console.log(
      "   - Add to .env: TWILIO_WHATSAPP_FROM (include + and country code)\n"
    );
  }

  if (!process.env.TWILIO_WHATSAPP_TEMPLATE_SID) {
    console.log("3️⃣  Create & Approve Message Template:");
    console.log(
      "   - Go to https://console.twilio.com > Messaging > WhatsApp > Templates"
    );
    console.log('   - Click "Create Template"');
    console.log("   - Name: quotation_notification");
    console.log("   - Category: TRANSACTIONAL");
    console.log("   - Content: Use parameters {{1}}, {{2}}, {{3}}, {{4}}");
    console.log("   - Submit for approval (1-24 hours)");
    console.log(
      "   - Copy Content SID and add to .env: TWILIO_WHATSAPP_TEMPLATE_SID\n"
    );
  }

  console.log(
    "📖 For detailed setup instructions, see: WHATSAPP_TEMPLATE_SETUP.md\n"
  );
} else {
  console.log("\n✅ ALL CONFIGURATIONS DETECTED\n");
  console.log(
    "Your WhatsApp template messaging should be properly configured."
  );
  console.log("\n📝 Next Steps:");
  console.log('1. Verify template is "APPROVED" in Twilio Console');
  console.log("2. Restart your backend service: npm start");
  console.log("3. Test by sending a quotation via WhatsApp\n");
}

console.log("=".repeat(60));
console.log("\n📚 Quick Reference:");
console.log("  - Error 63016: Template not configured or not approved");
console.log("  - Template Status: Check Twilio Console > Templates");
console.log("  - Template SID: Found in template details (starts with HX)");
console.log(
  "  - Support: See WHATSAPP_TEMPLATE_SETUP.md for troubleshooting\n"
);
