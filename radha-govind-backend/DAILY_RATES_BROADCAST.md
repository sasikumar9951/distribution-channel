# Daily Price Update Broadcast Feature

## Overview

The Daily Price Update Broadcast feature allows you to send real-time price updates to all your customers via WhatsApp every day. This is perfect for commodity businesses like rice/spices distribution where prices change frequently.

## Features

✅ **Batch WhatsApp Broadcasting** - Send to multiple customers simultaneously  
✅ **Selective Products** - Choose which products to include in the daily update  
✅ **Emoji Support** - Add emojis (🐑, 🐔, 🌾, etc.) to make updates visually appealing  
✅ **Tax Details** - Display tax information per product  
✅ **Error Handling** - Track success/failure for each customer

## Database Schema

### New Columns Added to `products` Table

```sql
ALTER TABLE products
ADD COLUMN emoji VARCHAR(50) NULL;

ALTER TABLE products
ADD COLUMN tax_details VARCHAR(50) DEFAULT '+tax';

ALTER TABLE products
ADD COLUMN include_in_daily_update BOOLEAN DEFAULT true;

CREATE INDEX idx_products_daily_update ON products(include_in_daily_update);
```

### Column Details

| Column                    | Type        | Default | Purpose                                                         |
| ------------------------- | ----------- | ------- | --------------------------------------------------------------- |
| `emoji`                   | VARCHAR(50) | NULL    | Emoji representation (e.g., '🐑', '🐔', '🌾')                   |
| `tax_details`             | VARCHAR(50) | '+tax'  | Tax information display (e.g., '+tax', '18% GST', 'Tax Exempt') |
| `include_in_daily_update` | BOOLEAN     | true    | Control which products appear in daily broadcasts               |

## API Endpoint

### POST `/api/products/send-daily-rates`

Sends daily price updates to all active customers via WhatsApp.

**Authentication:** None (can be protected with middleware)

**Request Body:**

```json
{}
```

**Response (Success - 200):**

```json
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
```

**Response (Error - 400/500):**

```json
{
  "error": "Error description"
}
```

## WhatsApp Message Format

### Template Structure

The WhatsApp message uses a Twilio template with the following structure:

```
Good Morning ☀️
Indicative rates Ex Factory today - {{1}}

{{2}}

🎊🌾 Thank you 🌾🎊
```

### Template Variables

- **{{1}}**: Today's date (e.g., "Mon, 08 Dec 2025")
- **{{2}}**: Formatted rates list with products, prices, taxes, and emojis

### Example Message

```
Good Morning ☀️
Indicative rates Ex Factory today - Mon, 08 Dec 2025

Rice Basmati 18500 / +tax 🍚
Rice DDGS 16500 / +tax 🐑
Wheat Flour 12000 / +18% GST 🌾
Spices Mix 25000 / Tax Exempt 🌶️

🎊🌾 Thank you 🌾🎊
```

## Setup Instructions

### Step 1: Run Database Migration

```bash
psql -d your_database -f db_migrations/2025-12-08_add_daily_update_columns.sql
```

Or manually run the SQL commands in your database tool.

### Step 2: Create Twilio WhatsApp Template

1. Go to **Twilio Console → Messaging → Templates**
2. Create a new template named `daily_rates_update`
3. Category: **MARKETING** (for promotional updates)
4. Message Body:

```
Good Morning ☀️
Indicative rates Ex Factory today - {{1}}

{{2}}

🎊🌾 Thank you 🌾🎊
```

5. Add sample data:
   - **Sample for {{1}}**: `Mon, 08 Dec 2025`
   - **Sample for {{2}}**:
     ```
     Rice Basmati 18500 / +tax 🍚
     Rice DDGS 16500 / +tax 🐑
     Wheat Flour 12000 / +18% GST 🌾
     ```
6. Submit and wait for **APPROVED** status
7. Copy the **Content SID** (starts with `HX...`)

### Step 3: Configure Environment Variable

Update your `.env` file:

```bash
# Daily rates template SID from Twilio Console
TWILIO_DAILY_RATES_TEMPLATE_SID=HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### Step 4: Update Product Configuration

For each product you want to include in the daily broadcast:

```sql
UPDATE products
SET
  emoji = '🍚',
  tax_details = '+tax',
  include_in_daily_update = true
WHERE id = 1;
```

Examples:

```sql
-- Rice product
UPDATE products SET emoji = '🍚', tax_details = '+tax', include_in_daily_update = true WHERE name = 'Rice Basmati';

-- Animal feed product
UPDATE products SET emoji = '🐑', tax_details = '+18% GST', include_in_daily_update = true WHERE name = 'Rice DDGS';

-- Wheat product
UPDATE products SET emoji = '🌾', tax_details = 'Tax Exempt', include_in_daily_update = true WHERE name = 'Wheat Flour';

-- Exclude from broadcast
UPDATE products SET include_in_daily_update = false WHERE name = 'Old Product';
```

## Usage Examples

### Via API/cURL

```bash
# Send daily rates
curl -X POST http://localhost:5000/api/products/send-daily-rates
```

### Via Frontend/JavaScript

```javascript
// Send daily price update
async function sendDailyRates() {
  try {
    const response = await fetch("/api/products/send-daily-rates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });

    const result = await response.json();
    console.log("✅ Broadcast Result:", result);
    console.log(
      `📊 Sent to ${result.successCount}/${result.totalCustomers} customers`
    );

    if (result.failureCount > 0) {
      console.warn(`⚠️ Failed to send to ${result.failureCount} customers`);
    }
  } catch (error) {
    console.error("❌ Error:", error.message);
  }
}

// Call on button click or schedule it
sendDailyRates();
```

### Schedule with Cron Job (Node.js)

Using `node-cron`:

```javascript
const cron = require("node-cron");

// Send at 8:00 AM every day
cron.schedule("0 8 * * *", async () => {
  try {
    const response = await fetch(
      "http://localhost:5000/api/products/send-daily-rates",
      {
        method: "POST",
      }
    );
    const result = await response.json();
    console.log("✅ Daily broadcast sent:", result);
  } catch (error) {
    console.error("❌ Daily broadcast failed:", error);
  }
});
```

## Data Flow Diagram

```
┌─────────────────────────────────────────┐
│  POST /api/products/send-daily-rates    │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│  Fetch Products (include_in_daily=true) │
│  - Get name, price, emoji, tax_details  │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│  Fetch Customer Phones                  │
│  - From quotation_recipients table      │
│  - Get distinct active phone numbers    │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│  Format Rates List                      │
│  - Per line: "Name Price / Tax Emoji"   │
│  - Join all products with newline       │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│  Send WhatsApp via Twilio               │
│  - For each customer phone              │
│  - Use daily_rates_update template      │
│  - Pass {{1}}: Today's Date             │
│  - Pass {{2}}: Rates List               │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│  Return Results                         │
│  - Success/failure count                │
│  - Detailed per-customer results        │
└─────────────────────────────────────────┘
```

## Troubleshooting

### Issue: "TWILIO_DAILY_RATES_TEMPLATE_SID not configured"

**Solution:**

1. Create the template in Twilio Console
2. Copy the Content SID
3. Add to `.env`: `TWILIO_DAILY_RATES_TEMPLATE_SID=HX...`
4. Restart backend

### Issue: "No products available for daily update"

**Solution:**
Check database:

```sql
SELECT COUNT(*) FROM products WHERE include_in_daily_update = true;
```

If count is 0, update products:

```sql
UPDATE products SET include_in_daily_update = true WHERE status = 'active';
```

### Issue: "No active customer phone numbers found"

**Solution:**
Check quotation_recipients table:

```sql
SELECT COUNT(DISTINCT recipient_phone) FROM quotation_recipients
WHERE recipient_phone IS NOT NULL AND recipient_phone != '';
```

Add test customers with phone numbers.

### Issue: Messages not being delivered

**Possible Causes:**

1. Template not APPROVED in Twilio Console
2. Invalid phone numbers (not E.164 format)
3. Twilio account rate limits reached
4. Customer's WhatsApp business account not configured

**Solution:**

- Verify template status in Twilio Console
- Check phone number format: `+country-code + number`
- Check Twilio account logs for errors
- Reduce batch size or add delays

## Performance Considerations

- **Batch Size**: Currently sends to all customers. For large lists (>1000), consider adding delays:

  ```javascript
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  // Add between sends
  await delay(100); // 100ms delay between sends
  ```

- **Database**: Index on `include_in_daily_update` improves query performance
- **Twilio Rate Limits**: Monitor account limits and adjust accordingly

## Security Notes

⚠️ **Current Implementation Notes:**

- No authentication on the endpoint (add middleware for production)
- Phone numbers are not encrypted
- Consider adding rate limiting
- Add audit logging for compliance

**Recommended Improvements:**

```javascript
// Add middleware for authentication
router.post("/send-daily-rates", requireAuth, async (req, res) => {
  // ... implementation
});

// Add rate limiting
const rateLimit = require("express-rate-limit");
const dailyRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 1, // 1 request per hour per IP
  message: "Only one broadcast per hour allowed",
});

router.post("/send-daily-rates", dailyRateLimiter, async (req, res) => {
  // ... implementation
});
```

## Success Metrics

Track the effectiveness of your broadcasts:

```sql
-- Count broadcast messages sent in last 30 days
SELECT
  DATE(created_at) as date,
  COUNT(*) as messages_sent
FROM quotation_whatsapp_sends
WHERE created_at >= NOW() - INTERVAL '30 days'
  AND status = 'Sent'
GROUP BY DATE(created_at)
ORDER BY date DESC;
```

## FAQ

**Q: Can I send at specific times?**  
A: Yes! Schedule with cron jobs or use a task scheduler like Agenda.js

**Q: What if a product has no price?**  
A: It will display "N/A" in the message. Ensure all products have prices before broadcast.

**Q: Can I customize the emoji?**  
A: Yes! Update the `emoji` column in products table with any emoji you want.

**Q: Will inactive customers receive messages?**  
A: No, it fetches from `quotation_recipients` table which should only contain active customers.

**Q: Can I test without sending to all customers?**  
A: Temporarily set `include_in_daily_update = false` for most products, or filter by specific customer phone numbers.

## Version History

- **v1.0** (2025-12-08): Initial release
  - Daily price broadcast via WhatsApp
  - Multi-customer support
  - Emoji and tax details support
  - Success/failure tracking

---

**Need Help?** Contact: sales@radhagovind.co
