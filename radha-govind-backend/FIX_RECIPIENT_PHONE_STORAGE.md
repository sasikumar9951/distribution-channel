# Fix: recipient_phone Not Saving to quotation_recipients

## Problem

When sending a quotation via WhatsApp using `/api/quotation/:id/send-whatsapp`:

- ✅ `recipient_phone` **WAS** being saved to `quotation_whatsapp_sends` table
- ❌ `recipient_phone` **WAS NOT** being saved to `quotation_recipients` table

## Root Cause

The `quotation_recipients` table schema had `recipient_email` defined as `NOT NULL`:

```sql
CREATE TABLE quotation_recipients (
  id SERIAL PRIMARY KEY,
  quotation_id INTEGER NOT NULL REFERENCES quotations(id),
  recipient_email VARCHAR(255) NOT NULL,  -- ← NOT NULL constraint
  recipient_name VARCHAR(255),
  ...
);
```

But the code was trying to INSERT with `recipient_email = NULL` for ad-hoc WhatsApp recipients:

```javascript
await client.query(
  `INSERT INTO quotation_recipients (..., recipient_email)
   VALUES ($1, $2, $3, NULL)  -- ← NULL violates constraint
);
```

This caused the INSERT to fail silently (caught by error handling, so WhatsApp send still completed).

## Solution

### 1. Migration: Make recipient_email Nullable

**File**: `db_migrations/2025-12-09_make_recipient_email_nullable.sql`

- Changed `recipient_email` from `NOT NULL` to nullable
- Added CHECK constraint to ensure at least one of `recipient_email` OR `recipient_phone` is provided

```sql
ALTER TABLE quotation_recipients
ALTER COLUMN recipient_email DROP NOT NULL;

ALTER TABLE quotation_recipients
ADD CONSTRAINT check_recipient_email_or_phone
CHECK (
  (recipient_email IS NOT NULL AND length(trim(recipient_email)) > 0)
  OR (recipient_phone IS NOT NULL AND length(trim(recipient_phone)) > 0)
);
```

### 2. Code Fix: Remove Duplicate Logic & Fix INSERT

**File**: `routes/quotation.js` (lines 299-334)

- Removed duplicate code that was trying to insert twice
- Fixed INSERT statement to not include `created_at` field (already handled in migration constraints)
- INSERT now properly handles NULL `recipient_email` for phone-only recipients

```javascript
// SAVE AD-HOC RECIPIENT TO quotation_recipients TABLE
try {
  const checkRecipientRes = await client.query(
    `SELECT id FROM quotation_recipients 
     WHERE quotation_id = $1 AND recipient_phone = $2`,
    [quotationId, recipient_phone]
  );

  if (checkRecipientRes.rowCount === 0) {
    await client.query(
      `INSERT INTO quotation_recipients (quotation_id, recipient_phone, recipient_name, recipient_email)
       VALUES ($1, $2, $3, $4)`,
      [quotationId, recipient_phone, recipient_name || "Ad-hoc User", null]
    );
    console.log(
      `✅ Saved ad-hoc recipient: ${recipient_phone} for quotation ${quotationId}`
    );
  }
} catch (err) {
  console.warn(`⚠️ Failed to save recipient:`, err.message);
}
```

## How to Apply

1. **Run the migration** in your PostgreSQL database:

   ```bash
   psql -U neondb_owner -d neondb -f db_migrations/2025-12-09_make_recipient_email_nullable.sql
   ```

2. **Restart the backend server** to load the updated code from `routes/quotation.js`

3. **Test**: Send a quotation via WhatsApp and verify that:
   - ✅ Entry appears in `quotation_whatsapp_sends` with `recipient_phone`
   - ✅ Entry appears in `quotation_recipients` with `recipient_phone` and `recipient_name`

## Verification Query

```sql
SELECT * FROM quotation_recipients
WHERE recipient_phone IS NOT NULL
ORDER BY id DESC
LIMIT 10;
```

Should show WhatsApp ad-hoc recipients with phone numbers but no email.
