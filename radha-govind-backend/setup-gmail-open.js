#!/usr/bin/env node

/**
 * Simple Gmail App Password Generator
 *
 * This will automatically open Google's app passwords page
 * and help you set up email sending in 2 minutes
 */

const { execFile } = require("node:child_process");
const platform = process.platform;

console.log(`
╔══════════════════════════════════════════════════════════════╗
║        📧 Gmail App Password Setup - 2 Minute Setup           ║
╚══════════════════════════════════════════════════════════════╝

🎯 What you need to do:

Step 1: Go to Gmail Account Security
   https://myaccount.google.com/apppasswords

Step 2: Select Settings
   - App: Gmail
   - Device: Windows Computer

Step 3: Google will show you a 16-character password
   Example: abcd efgh ijkl mnop
   (Remove spaces if any)

Step 4: Copy the 16-character password

Step 5: Paste it in the next prompt

⏳ Opening Google App Passwords page...
`);

// Open the URL
const url = "https://myaccount.google.com/apppasswords";

const path = require("node:path");
if (platform === "win32") {
  const runDllPath = process.env.windir ? path.join(process.env.windir, "System32", "rundll32.exe") : String.raw`C:\Windows\System32\rundll32.exe`;
  execFile(runDllPath, ["url.dll,FileProtocolHandler", url]); // nosonar
} else if (platform === "darwin") {
  execFile("/usr/bin/open", [url]); // nosonar
} else if (platform === "linux") {
  execFile("/usr/bin/xdg-open", [url]); // nosonar
}

console.log(`\n🌐 Opened: ${url}`);
console.log(`\n📋 After you get the 16-character password, run this command:`);
console.log(`\n   node setup-gmail-simple.js PASSWORD_HERE\n`);
console.log(`   Example: node setup-gmail-simple.js abcdefghijklmnop\n`);
