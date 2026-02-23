# WhatsApp Error 63016 - Quick Fix Summary

## The Problem

```
63016 - Failed to send freeform message because you are outside the allowed window.
If you are using WhatsApp, please use a Message Template.
```

This happens when sending **unstructured text messages** to WhatsApp users outside the 24-hour conversation window.

## The Solution: Use Message Templates ✅

### What Changed

**Before** ❌

- Sending freeform quotation text
- Works only within 24 hours of customer contact
- Fails with error 63016 after 24 hours

**After** ✅

- Sending pre-approved message templates
- Works anytime (24/7)
- No more error 63016

### 3 Quick Steps

#### Step 1: Create Template in Twilio Console (2 minutes)

```
URL: https://console.twilio.com > Messaging > WhatsApp > Templates
Name: quotation_notification
Content: Dear {{1}}, Thank you for your inquiry about {{2}}.
         Estimated Cost: {{3}}. Quotation ID: {{4}}
```

#### Step 2: Copy Template SID (1 minute)

- After approval, copy the Content SID (looks like `HXxxxxxxxxxxxxxxxx`)
- Add to `.env` file:

```bash
TWILIO_WHATSAPP_TEMPLATE_SID=HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

#### Step 3: Restart Backend (30 seconds)

```bash
npm start
```

**Done!** ✅ System will now use templates instead of freeform messages.

---

## Verification

### Check Configuration

```bash
node scripts/check-whatsapp-config.js
```

### Expected Output

```
✅ TWILIO_ACCOUNT_SID: ACXX****...****XX
✅ TWILIO_AUTH_TOKEN: a1b2****...****c3d4
✅ TWILIO_WHATSAPP_FROM: +1234567890
✅ TWILIO_WHATSAPP_TEMPLATE_SID: HXxx****...****xxXX

✅ ALL CONFIGURATIONS DETECTED
```

### Test API

```bash
curl -X POST http://localhost:3000/api/quotation/1/send-whatsapp \
  -H "Content-Type: application/json" \
  -d '{
    "recipient_phone": "+919876543210",
    "recipient_name": "John Doe"
  }'
```

**Success Response:**

```json
{
  "message": "WhatsApp message sent successfully",
  "result": {
    "success": true,
    "messageSid": "SMxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "templateUsed": true
  }
}
```

---

## Template Variables Reference

When Twilio sends the template, it replaces these placeholders:

| Variable | Value           | Example             |
| -------- | --------------- | ------------------- |
| `{{1}}`  | Customer Name   | "John Doe"          |
| `{{2}}`  | Product/Service | "Freight Quotation" |
| `{{3}}`  | Cost/Price      | "₹50,000"           |
| `{{4}}`  | Quotation ID    | "QT-2025-001"       |

---

## Code Changes Made

### Files Modified

1. **`utils/twilio.js`**

   - Updated `sendQuotationViaWhatsApp()` to use templates
   - Added `TWILIO_WHATSAPP_TEMPLATE_SID` support
   - Returns `templateUsed: true` in response

2. **`routes/quotation.js`**

   - Added template SID validation
   - Improved error messages with setup guidance

3. **`.env.example`**

   - Added `TWILIO_WHATSAPP_TEMPLATE_SID` configuration

4. **New Files**
   - `scripts/check-whatsapp-config.js` - Configuration checker
   - `WHATSAPP_TEMPLATE_SETUP.md` - Complete setup guide

---

## Troubleshooting

### Error: "Template is not configured"

→ You forgot to add `TWILIO_WHATSAPP_TEMPLATE_SID` to `.env`

### Still getting Error 63016?

→ Template not yet approved. Check Twilio Console > Templates > Status

### Template shows "REJECTED"?

→ Review WhatsApp policies and resubmit with compliant content

### Wrong number of variables?

→ Template must have exactly 4 parameters: `{{1}}`, `{{2}}`, `{{3}}`, `{{4}}`

---

## Full Documentation

For complete setup instructions, troubleshooting, and additional templates:
📖 **See: `WHATSAPP_TEMPLATE_SETUP.md`**

---

## Status Check Command

Run anytime to verify configuration:

```bash
node scripts/check-whatsapp-config.js
```

This will show:

- ✅ All credentials are set
- ❌ Missing configurations with setup steps

---

**Need Help?**

1. Check template approval status: https://console.twilio.com/messaging/whatsapp/templates
2. Review full guide: `WHATSAPP_TEMPLATE_SETUP.md`
3. Run config checker: `node scripts/check-whatsapp-config.js`
