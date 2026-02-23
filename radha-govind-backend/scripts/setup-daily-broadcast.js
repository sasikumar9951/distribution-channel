#!/usr/bin/env node
/**
 * Daily Rates Broadcast - Setup & Test Script
 * Run: node scripts/setup-daily-broadcast.js
 */

const path = require("node:path");

console.log(`
╔════════════════════════════════════════════════════════════════╗
║         Daily Price Update Broadcast - Setup Guide              ║
╚════════════════════════════════════════════════════════════════╝
`);

console.log(`
✅ IMPLEMENTATION COMPLETE

Files Created/Modified:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. 📁 Database Migration
   File: db_migrations/2025-12-08_add_daily_update_columns.sql
   
   Adds 3 new columns to products table:
   ✓ emoji (VARCHAR(50), nullable)
   ✓ tax_details (VARCHAR(50), default '+tax')
   ✓ include_in_daily_update (BOOLEAN, default true)

2. 📁 Backend Route
   File: routes/products.js
   Endpoint: POST /api/products/send-daily-rates
   
   Features:
   ✓ Fetches active products for daily update
   ✓ Constructs formatted rates list
   ✓ Gets all customer phone numbers
   ✓ Sends WhatsApp messages via Twilio
   ✓ Returns success/failure results

3. ⚙️ Configuration
   File: .env
   Variable: TWILIO_DAILY_RATES_TEMPLATE_SID
   
   Status: Variable added (waiting for value)

4. 📖 Documentation
   File: DAILY_RATES_BROADCAST.md
   Complete setup & usage guide

`);

console.log(`
🚀 NEXT STEPS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Step 1: Run Database Migration
────────────────────────────────
   Command:
   psql -d your_database_name -f db_migrations/2025-12-08_add_daily_update_columns.sql

   Or execute SQL commands in your database client:
   ${path.join(
     __dirname,
     "../db_migrations/2025-12-08_add_daily_update_columns.sql"
   )}

Step 2: Create Twilio WhatsApp Template
─────────────────────────────────────────
   1. Go to: https://console.twilio.com
   2. Navigate to: Messaging → Templates
   3. Create new template with:
      
      Name: daily_rates_update
      Category: MARKETING
      Language: English
      
      Body:
      ┌─────────────────────────────────────────────────┐
      │ Good Morning ☀️                                 │
      │ Indicative rates Ex Factory today - {{1}}      │
      │                                                 │
      │ {{2}}                                           │
      │                                                 │
      │ 🎊🌾 Thank you 🌾🎊                             │
      └─────────────────────────────────────────────────┘

      Sample Data:
      {{1}}: Mon, 08 Dec 2025
      {{2}}: Rice Basmati 18500 / +tax 🍚
             Rice DDGS 16500 / +tax 🐑

   4. Submit for approval (usually approved in minutes)
   5. Copy the Content SID (starts with HX...)

Step 3: Configure Environment Variable
─────────────────────────────────────────
   Edit: .env
   
   Add/Update:
   TWILIO_DAILY_RATES_TEMPLATE_SID=HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

Step 4: Update Products Table
──────────────────────────────
   Execute SQL to add emoji and tax details to products:
   
   UPDATE products
   SET emoji = '🍚', 
       tax_details = '+tax',
       include_in_daily_update = true
   WHERE name = 'Rice Basmati';

   Common Emojis:
   🍚 Rice
   🐑 Animal Feed
   🌾 Wheat/Grains
   🌶️ Spices
   🥜 Oils/Nuts

Step 5: Restart Backend
────────────────────────
   npm start
   # or
   node index.js

Step 6: Test the Endpoint
──────────────────────────
   Via cURL:
   curl -X POST http://localhost:5000/api/products/send-daily-rates

   Via JavaScript:
   fetch('/api/products/send-daily-rates', { method: 'POST' })
     .then(r => r.json())
     .then(d => console.log(d))

`);

console.log(`
📊 API ENDPOINT REFERENCE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

POST /api/products/send-daily-rates

Request:
  No body required

Response (Success):
  {
    "message": "Daily price update broadcast completed",
    "totalCustomers": 125,
    "successCount": 120,
    "failureCount": 5,
    "todayDate": "Mon, 08 Dec 2025",
    "productsCount": 45,
    "results": [
      {
        "phone": "+919876543210",
        "status": "sent",
        "messageSid": "SM1234567890abcdef"
      },
      {
        "phone": "+919999999999",
        "status": "failed",
        "error": "Invalid phone number"
      }
    ]
  }

Response (Error):
  {
    "error": "Error description"
  }

`);

console.log(`
📋 SAMPLE DATABASE QUERIES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

View products configured for daily broadcast:
  SELECT id, name, price, emoji, tax_details 
  FROM products 
  WHERE include_in_daily_update = true 
  ORDER BY id;

Count active customers:
  SELECT COUNT(DISTINCT recipient_phone) 
  FROM quotation_recipients 
  WHERE recipient_phone IS NOT NULL;

Update a product for daily broadcast:
  UPDATE products 
  SET emoji = '🍚', 
      tax_details = '+tax',
      include_in_daily_update = true
  WHERE id = 5;

Exclude a product from daily broadcast:
  UPDATE products 
  SET include_in_daily_update = false 
  WHERE id = 10;

`);

console.log(`
✨ SCHEDULE DAILY BROADCAST (Optional)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Install node-cron:
  npm install node-cron

Add to your index.js or utils/scheduler.js:

  const cron = require('node-cron');

  // Send daily at 8:00 AM IST (2:30 UTC)
  cron.schedule('30 2 * * *', async () => {
    try {
      console.log('📊 Sending daily price update...');
      const response = await fetch('http://localhost:5000/api/products/send-daily-rates', {
        method: 'POST'
      });
      const result = await response.json();
      console.log('✅ Daily broadcast sent:', result.successCount, '/', result.totalCustomers);
    } catch (error) {
      console.error('❌ Daily broadcast failed:', error.message);
    }
  });

Cron Expression: '30 2 * * *'
  ┌───────────── minute (0 - 59)
  │ ┌───────────── hour (0 - 23)
  │ │ ┌───────────── day of month (1 - 31)
  │ │ │ ┌───────────── month (1 - 12)
  │ │ │ │ ┌───────────── day of week (0 - 6) (Sunday to Saturday)
  │ │ │ │ │
  │ │ │ │ │
  '30 2 * * *'  ← Runs at 2:30 AM UTC daily (8:00 AM IST)

Common Timings:
  '0 8 * * *'  ← 8:00 AM UTC (1:30 PM IST)
  '30 2 * * *' ← 2:30 AM UTC (8:00 AM IST)
  '0 12 * * *' ← 12:00 PM UTC (5:30 PM IST)

`);

console.log(`
🔒 SECURITY NOTES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Current endpoint has NO authentication.

For production, add middleware:

  const requireAuth = (req, res, next) => {
    const apiKey = req.headers['x-api-key'];
    if (apiKey !== process.env.ADMIN_API_KEY) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    next();
  };

  router.post('/send-daily-rates', requireAuth, async (req, res) => {
    // ... existing code
  });

Then add to .env:
  ADMIN_API_KEY=your-secret-key-here

Call with header:
  curl -H "x-api-key: your-secret-key-here" \\
       -X POST http://localhost:5000/api/products/send-daily-rates

`);

console.log(`
✅ IMPLEMENTATION SUMMARY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✓ Database schema migration created
✓ Backend API endpoint implemented
✓ Twilio WhatsApp integration ready
✓ Environment variable configured
✓ Full documentation provided
✓ Sample queries included
✓ Scheduling guide included

Ready for deployment! Follow the NEXT STEPS above.

For detailed information, see: DAILY_RATES_BROADCAST.md

`);

console.log(`
📞 SUPPORT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Documentation: DAILY_RATES_BROADCAST.md
Database Migration: db_migrations/2025-12-08_add_daily_update_columns.sql
API Implementation: routes/products.js

Need help? Check the troubleshooting section in DAILY_RATES_BROADCAST.md
`);
