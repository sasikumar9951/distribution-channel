# Daily Broadcast - Quick Reference

## 🚀 5-Minute Setup

### 1. Database Migration (1 min)

```bash
psql -d your_database -f db_migrations/2025-12-08_add_daily_update_columns.sql
```

### 2. Create Twilio Template (2 min)

- Go to: https://console.twilio.com → Messaging → Templates
- Name: `daily_rates_update`
- Category: `MARKETING`
- Body:

  ```
  Good Morning ☀️
  Indicative rates Ex Factory today - {{1}}

  {{2}}

  🎊🌾 Thank you 🌾🎊
  ```

- Copy **Content SID** (HX...)

### 3. Update .env (1 min)

```bash
TWILIO_DAILY_RATES_TEMPLATE_SID=HXxxxxx...
```

### 4. Configure Products (1 min)

```bash
psql -d your_database -f scripts/daily-rates-sample-updates.sql
```

## 📱 Test It

```bash
curl -X POST http://localhost:5000/api/products/send-daily-rates
```

## 📚 Full Docs

See `DAILY_RATES_BROADCAST.md` for complete guide

---

## Command Reference

| Command                                                               | Purpose            |
| --------------------------------------------------------------------- | ------------------ |
| `node scripts/setup-daily-broadcast.js`                               | View setup steps   |
| `psql -d db -f db_migrations/2025-12-08_add_daily_update_columns.sql` | Run migration      |
| `psql -d db -f scripts/daily-rates-sample-updates.sql`                | Configure products |
| `curl -X POST :5000/api/products/send-daily-rates`                    | Send broadcast     |

---

## SQL Quick Queries

```sql
-- Enable product for broadcast
UPDATE products SET emoji='🍚', tax_details='+tax', include_in_daily_update=true
WHERE name='Rice Basmati';

-- View products in broadcast
SELECT name, price, emoji, tax_details FROM products
WHERE include_in_daily_update=true;

-- Count customers
SELECT COUNT(DISTINCT recipient_phone) FROM quotation_recipients;

-- Preview message
SELECT STRING_AGG(name||' '||price||' / '||tax_details||' '||emoji, E'\n' ORDER BY id)
FROM products WHERE include_in_daily_update=true;
```

---

## Emoji Reference

| Emoji | Product      | Tax        |
| ----- | ------------ | ---------- |
| 🍚    | Rice         | +tax       |
| 🐑    | Animal Feed  | +18% GST   |
| 🐔    | Poultry Feed | +18% GST   |
| 🌾    | Grains/Wheat | Tax Exempt |
| 🌶️    | Spices       | +18% GST   |
| 🥜    | Oils/Seeds   | +5% GST    |
| 📦    | Other        | +GST       |

---

## API Endpoint

```
POST /api/products/send-daily-rates

Response:
{
  "successCount": 120,
  "totalCustomers": 125,
  "failureCount": 5
}
```

---

## Schedule (Optional)

```javascript
const cron = require("node-cron");
// Send at 8:00 AM IST daily
cron.schedule("30 2 * * *", async () => {
  fetch("/api/products/send-daily-rates", { method: "POST" });
});
```

---

## Status

✅ Database migration ready  
✅ API endpoint implemented  
✅ Twilio integration ready  
✅ Documentation complete

Ready to deploy!
