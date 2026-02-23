# WhatsApp Template Message Flow

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                     RADHA GOVIND APPLICATION                    │
└─────────────────────────────────────────────────────────────────┘
                              ▼
         ┌────────────────────────────────────────┐
         │  Frontend: Send Quotation via WhatsApp │
         │  POST /api/quotation/{id}/send-whatsapp│
         └────────────────────────────────────────┘
                              ▼
         ┌────────────────────────────────────────┐
         │      Backend: routes/quotation.js      │
         │  1. Validate Configuration             │
         │  2. Fetch Quotation from DB            │
         │  3. Generate PDF (S3 presigned URL)    │
         │  4. Call sendQuotationViaWhatsApp()    │
         └────────────────────────────────────────┘
                              ▼
         ┌────────────────────────────────────────┐
         │    utils/twilio.js Function            │
         │  sendQuotationViaWhatsApp()            │
         │  ✅ NEW: Template-based messaging      │
         └────────────────────────────────────────┘
                              ▼
    ┌──────────────────────────────────────────────────┐
    │      Twilio API with Message Template           │
    │  ┌──────────────────────────────────┐           │
    │  │ Message Template (Pre-approved)  │           │
    │  │ Name: quotation_notification     │           │
    │  │ Template SID: HXxx...xxxx         │           │
    │  └──────────────────────────────────┘           │
    │                  ▼                               │
    │  Pass variables:                                 │
    │  - {{1}} = Customer Name                        │
    │  - {{2}} = Product Subject                      │
    │  - {{3}} = Estimated Cost                       │
    │  - {{4}} = Quotation ID                         │
    └──────────────────────────────────────────────────┘
                              ▼
    ┌──────────────────────────────────────────────────┐
    │         WhatsApp Business API                    │
    │  (Accepts messages 24/7 if using templates)     │
    └──────────────────────────────────────────────────┘
                              ▼
    ┌──────────────────────────────────────────────────┐
    │      Customer's WhatsApp Inbox                   │
    │  ✅ Message Delivered Successfully               │
    │     (No matter what time of day)                 │
    └──────────────────────────────────────────────────┘
```

## Message Flow: Template vs Freeform

### ❌ Old Flow (Freeform) - Gets Error 63016

```
Backend sends freeform text message
        ▼
    ✓ Within 24h window? → WhatsApp accepts → Delivered ✅
    ✗ Outside 24h window? → Error 63016 ❌
```

### ✅ New Flow (Template) - Always Works

```
Backend sends PRE-APPROVED template
        ▼
Is template approved? → YES → WhatsApp accepts → Always Delivered ✅
                      → NO → Error: "Not approved" (fix in console)
```

---

## Request/Response Flow

### Step 1: Frontend Initiates Request

```javascript
POST /api/quotation/123/send-whatsapp
{
  "recipient_phone": "+919876543210",
  "recipient_name": "John Doe"
}
```

### Step 2: Backend Validates & Prepares

```javascript
// routes/quotation.js
✓ Check TWILIO_ACCOUNT_SID
✓ Check TWILIO_AUTH_TOKEN
✓ Check TWILIO_WHATSAPP_FROM
✓ Check TWILIO_WHATSAPP_TEMPLATE_SID  ← NEW REQUIREMENT
✓ Fetch quotation from database
✓ Generate S3 presigned PDF URL
```

### Step 3: Backend Calls Twilio with Template

```javascript
// utils/twilio.js
twilioClient.messages.create({
  from: "whatsapp:+1234567890",
  to: "whatsapp:+919876543210",
  contentSid: "HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", // Template SID
  contentVariables: JSON.stringify([
    "John Doe", // {{1}} - Name
    "Freight Service", // {{2}} - Subject
    "₹50,000", // {{3}} - Cost
    "QT-2025-0001", // {{4}} - ID
  ]),
});
```

### Step 4: Twilio Processes Template

```
1. Load template from content SID
2. Verify template is APPROVED ✓
3. Replace {{1}}, {{2}}, {{3}}, {{4}} with variables
4. Check 24-hour window? (NOT NEEDED for templates!)
5. Send to WhatsApp API
```

### Step 5: Backend Receives Response

```javascript
✅ Success Response:
{
  "message": "WhatsApp message sent successfully",
  "result": {
    "success": true,
    "messageSid": "SMxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "templateUsed": true,
    "status": "Sent"
  }
}

❌ Error Response (Template Not Configured):
{
  "error": "WhatsApp message template is not configured.",
  "hint": "Set TWILIO_WHATSAPP_TEMPLATE_SID in .env..."
}
```

### Step 6: Database Logging

```sql
INSERT INTO quotation_whatsapp_sends (
  quotation_id,
  recipient_phone,
  recipient_name,
  twilio_message_sid,
  status
) VALUES (123, '+919876543210', 'John Doe', 'SMxxxx', 'Sent')
```

### Step 7: Webhook Updates Status

```javascript
// routes/twilio-webhook.js
POST /api/twilio/webhook

Twilio sends:
{
  MessageSid: "SMxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
  MessageStatus: "delivered"  // or "read", "failed"
}

Backend updates:
UPDATE quotation_whatsapp_sends
SET status = 'delivered'
WHERE twilio_message_sid = 'SMxxxxxx'
```

---

## Configuration Hierarchy

```
Environment Setup
  ├── .env file (local)
  ├── Environment Variables (production)
  └── Docker/K8s Secrets (cloud)
           ▼
    ┌─────────────────────────────────┐
    │   Backend Process Startup       │
    │   (index.js or npm start)       │
    └─────────────────────────────────┘
           ▼
    ┌─────────────────────────────────┐
    │   Verify Env Variables:         │
    │   • TWILIO_ACCOUNT_SID          │
    │   • TWILIO_AUTH_TOKEN           │
    │   • TWILIO_WHATSAPP_FROM        │
    │   • TWILIO_WHATSAPP_TEMPLATE_SID│ ← NEW
    └─────────────────────────────────┘
           ▼
    ┌─────────────────────────────────┐
    │   Initialize Twilio Client      │
    │   (Lazy loaded on first use)    │
    └─────────────────────────────────┘
           ▼
    Ready to Send WhatsApp Messages! ✅
```

---

## Approval Status Timeline

```
Timeline: Template Creation to Approval

Day 1 (Your Action):
  9:00 AM → Create template in Twilio Console
           Status: PENDING_REVIEW
  ▼
Twilio Processing:
           Status: PENDING_REVIEW (1-24 hours)
  ▼
Day 1-2:
           Status: APPROVED ✅ (or REJECTED)
  ▼
Your Action:
           Copy Content SID to .env
           Restart backend
           Start using templates! 🚀

If REJECTED:
           Review feedback
           Fix template content
           Resubmit
```

---

## Error Handling Flowchart

```
User sends WhatsApp
        ▼
Does .env have TWILIO_WHATSAPP_TEMPLATE_SID?
    ├─ NO → Return Error 500
    │       Message: "Template not configured"
    │       With helpful setup guide ✨
    │
    └─ YES → Proceed
             ▼
        Is template APPROVED in Twilio?
             ├─ NO → Twilio returns error
             │       (Not our error - template pending)
             │
             └─ YES → Send message
                      ▼
                  Check phone format
                  ├─ Invalid → Return Error 400
                  └─ Valid → Send to Twilio
                             ▼
                         Twilio responds
                             ├─ Success → Log & return ✅
                             └─ Error → Log & return ❌
```

---

## Performance Impact

### Before (Freeform Messages)

```
✓ Faster: No template approval needed
✗ Limited: Only works within 24-hour window
✗ Failed: Error 63016 after 24 hours
```

### After (Template Messages)

```
✓ Reliable: Works 24/7/365
✓ Approved: Pre-checked by WhatsApp
✓ Compliant: Follows WhatsApp policies
~ Slightly slower: Template lookup (negligible, <100ms)
```

**Net Impact**: Slightly slower API response, but 100% reliability = Worth it! ✅

---

## Database Schema

```sql
-- Existing table for tracking WhatsApp sends
CREATE TABLE quotation_whatsapp_sends (
  id SERIAL PRIMARY KEY,
  quotation_id INTEGER REFERENCES quotations(id),
  recipient_phone VARCHAR(20),
  recipient_name VARCHAR(100),
  twilio_message_sid VARCHAR(100) UNIQUE,
  status VARCHAR(20),  -- 'Sent', 'Delivered', 'Read', 'Failed'
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Index for quick lookups
CREATE INDEX idx_twilio_message_sid
  ON quotation_whatsapp_sends(twilio_message_sid);
CREATE INDEX idx_quotation_id
  ON quotation_whatsapp_sends(quotation_id);
CREATE INDEX idx_status
  ON quotation_whatsapp_sends(status);
```

---

**Quick Recap**: Templates = Always Works ✅ | Freeform = Works only 24h ✗
