#!/usr/bin/env node

/**
 * Rate Limiting Verification Test
 * Verifies that all protected endpoints have rate limiting middleware applied
 */

const fs = require("node:fs");
const path = require("node:path");

const routeFiles = [
  "routes/products.js",
  "routes/plant.js",
  "routes/quotation.js",
  "routes/twilio-webhook.js",
  "routes/transport.js",
  "routes/saved-routes.js",
];

const ISSUES = {
  "products.js": [124, 159, 188, 284, 319, 368, 439, 487, 534, 573],
  "plant.js": [28, 156, 199, 255, 281],
  "quotation.js": [265, 931, 1003, 1039, 1107, 1171, 1279],
  "twilio-webhook.js": [37, 107],
  "transport.js": [10, 47, 87, 127],
  "saved-routes.js": [106, 127, 148, 173, 197],
};

const RATE_LIMITERS = [
  "lenientLimiter",
  "moderateLimiter",
  "strictLimiter",
  "bruteForce",
];

console.log("🔍 Rate Limiting Security Verification\n");
console.log("=".repeat(60));

let allPassed = true;
let totalEndpoints = 0;
let protectedEndpoints = 0;

for (const file of routeFiles) {
  const filename = path.basename(file);
  console.log(`\n📄 Checking: ${filename}`);

  try {
    const filePath = path.join(__dirname, file);
    const content = fs.readFileSync(filePath, "utf-8");
    const lines = content.split("\n");

    const lineNumbers = ISSUES[filename] || [];
    let fileProtected = true;

    for (const lineNum of lineNumbers) {
      totalEndpoints++;
      // Line numbers are 1-indexed, array is 0-indexed
      const lineIndex = lineNum - 1;
      const line = lines[lineIndex];

      if (!line) {
        console.log(`   ❌ Line ${lineNum}: Could not read line`);
        fileProtected = false;
        continue;
      }

      // Check if the line contains a rate limiter middleware
      const hasRateLimiter = RATE_LIMITERS.some((limiter) =>
        line.includes(limiter),
      );

      if (hasRateLimiter) {
        protectedEndpoints++;
        // Extract the route method and path
        const routeRegex = /router\.(get|post|put|delete|patch)\("([^"]+)"/;
        const routeMatch = routeRegex.exec(line);
        if (routeMatch) {
          const method = routeMatch[1].toUpperCase();
          const routePath = routeMatch[2];
          console.log(
            `   ✅ Line ${lineNum}: ${method} ${routePath} - Protected`,
          );
        }
      } else {
        console.log(
          `   ❌ Line ${lineNum}: ${line.substring(0, 80)} - NO RATE LIMITING`,
        );
        fileProtected = false;
        allPassed = false;
      }
    }

    if (fileProtected) {
      console.log(`   ✓ All endpoints in ${filename} are protected`);
    }
  } catch (error) {
    console.log(`   ❌ Error reading file: ${error.message}`);
    allPassed = false;
  }
}

console.log("\n" + "=".repeat(60));
console.log("\n📊 Summary:");
console.log(`   Total Endpoints Checked: ${totalEndpoints}`);
console.log(`   Protected Endpoints: ${protectedEndpoints}/${totalEndpoints}`);
console.log(
  `   Protection Rate: ${((protectedEndpoints / totalEndpoints) * 100).toFixed(1)}%`,
);

if (allPassed && protectedEndpoints === totalEndpoints) {
  console.log('\n✅ All CodeQL "Missing rate limiting" issues are RESOLVED!');
  process.exit(0);
} else {
  console.log("\n❌ Some endpoints are still missing rate limiting");
  process.exit(1);
}
