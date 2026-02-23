# WhatsApp Message Template Setup Guide

## Problem: Error 63016 - "Failed to send freeform message because you are outside the allowed window"

This error occurs when attempting to send **freeform (non-template) WhatsApp messages** to customers outside the 24-hour messaging window. WhatsApp Business API has strict messaging policies:

- **Template Messages**: Can be sent at any time (business-initiated)
- **Freeform Messages**: Only allowed within 24 hours of customer-initiated contact

## Solution: Use WhatsApp Message Templates

The system has been updated to use Twilio WhatsApp Message Templates to bypass this restriction.

---

## Step 1: Create a Message Template in Twilio Console

### Access Twilio Console

1. Go to [Twilio Console](https://console.twilio.com)
2. Sign in with your Twilio account credentials
3. Navigate to **Messaging** → **WhatsApp** → **Templates** (or **Message Templates**)

### Create a New Template

**Template Name**: `quotation_notification`

**Category**: `MARKETING` or `TRANSACTIONAL` (choose based on your use case)

**Template Content** (with variables):

```
Dear {{1}},

Thank you for your inquiry about {{2}}.

We have generated a quotation for you.

📋 **Estimated Cost**: {{3}}
🆔 **Quotation ID**: {{4}}

Please find your detailed quotation attached or request it from our team.

Best regards,
Radha Govind Distribution
```

### Template Variables

- **{{1}}** = Customer Name
- **{{2}}** = Product/Service Subject
- **{{3}}** = Estimated Cost
- **{{4}}** = Quotation ID

### Submit for Approval

After creating the template:

1. Submit it for WhatsApp approval
2. Wait for approval notification (usually 1-24 hours)
3. Once approved, you'll receive the **Content SID** (also called Template SID)

---

## Step 2: Configure Environment Variables

Add the following to your `.env` file:

```bash
# Existing Twilio Configuration
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_WHATSAPP_FROM=+1234567890

# NEW: Message Template Configuration
TWILIO_WHATSAPP_TEMPLATE_SID=HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### How to Find Your Template SID

1. In Twilio Console → **Messaging** → **WhatsApp** → **Templates**
2. Find your `quotation_notification` template
3. Click on it
4. Copy the **Content SID** (looks like `HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`)
5. Paste it as `TWILIO_WHATSAPP_TEMPLATE_SID` in `.env`

---

## Step 3: Verify the Implementation

### Code Changes Made

#### `utils/twilio.js`

- Updated `sendQuotationViaWhatsApp()` to use template-based messaging
- Added support for `TWILIO_WHATSAPP_TEMPLATE_SID` environment variable
- Template parameters are passed via `contentVariables` array
- Maintains backward compatibility with PDF attachments

#### `routes/quotation.js`

- Enhanced error handling to guide users to template setup if not configured
- Returns helpful error message with setup instructions

### Testing the API

```bash
curl -X POST http://localhost:3000/api/quotation/123/send-whatsapp \
  -H "Content-Type: application/json" \
  -d '{
    "recipient_phone": "+919876543210",
    "recipient_name": "John Doe",
    "use_s3_media": true
  }'
```

### Expected Response

**Success (200)**:

```json
{
  "message": "WhatsApp message sent successfully",
  "result": {
    "success": true,
    "messageSid": "SMxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "mediaSid": "SMxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "status": "Sent",
    "templateUsed": true
  }
}
```

**Missing Template Configuration (500)**:

```json
{
  "error": "WhatsApp message template is not configured.",
  "hint": "Set TWILIO_WHATSAPP_TEMPLATE_SID in .env. Create a template in Twilio Console > Messaging > Whatsapp > Templates. This avoids the 63016 error (outside messaging window)."
}
```

---

## Step 4: Monitor Message Delivery

The system logs all WhatsApp sends to the `quotation_whatsapp_sends` table:

```sql
SELECT * FROM quotation_whatsapp_sends
WHERE status IN ('Sent', 'Delivered', 'Read', 'Failed')
ORDER BY created_at DESC;
```

### Message Status Meanings

- **Sent**: Message sent to WhatsApp
- **Delivered**: Message delivered to customer's device
- **Read**: Customer has read the message
- **Failed**: Message failed (check error details)

---

## Step 5: Create Additional Templates (Optional)

You can create templates for other purposes:

### Template: `order_confirmation`

```
Thank you {{1}} for your order!

📦 **Order ID**: {{2}}
💰 **Total Amount**: {{3}}

Your order will be processed shortly.

Track your shipment here: {{4}}
```

### Template: `shipping_update`

```
Hi {{1}},

Your shipment is on the way! 📦

🆔 **Tracking ID**: {{2}}
📍 **Current Status**: {{3}}

Estimated Delivery: {{4}}
```

---

## Troubleshooting

### Error: Template Not Approved

- **Cause**: Template submitted but not yet approved
- **Solution**: Wait 1-24 hours for approval, then check template status in Twilio Console

### Error: Invalid Template SID

- **Cause**: Incorrect or expired SID
- **Solution**: Verify SID in Twilio Console and update `.env`

### Error: contentVariables Mismatch

- **Cause**: Number of variables doesn't match template parameters
- **Solution**: Ensure exactly 4 variables: [name, subject, cost, quotation_id]

### Error 63016 Still Occurring

- **Cause**: Using old freeform code or template not approved
- **Solution**:
  1. Clear browser cache
  2. Verify `TWILIO_WHATSAPP_TEMPLATE_SID` is set in `.env`
  3. Restart the backend service
  4. Confirm template is "Approved" in Twilio Console

---

## API Documentation

### Endpoint: POST `/api/quotation/:id/send-whatsapp`

**Request Body**:

```json
{
  "recipient_phone": "+919876543210",
  "recipient_name": "John Doe",
  "use_s3_media": true
}
```

**Response (Success)**:

```json
{
  "message": "WhatsApp message sent successfully",
  "result": {
    "success": true,
    "messageSid": "SMxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "mediaSid": "SMxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "status": "Sent",
    "templateUsed": true
  }
}
```

**Response (Error - Missing Config)**:

```json
{
  "error": "WhatsApp message template is not configured.",
  "hint": "Set TWILIO_WHATSAPP_TEMPLATE_SID in .env..."
}
```

---

## References

- [Twilio WhatsApp Message Templates](https://www.twilio.com/docs/whatsapp/message-templates)
- [Twilio WhatsApp API](https://www.twilio.com/docs/whatsapp/api)
- [WhatsApp Business Message Types](https://developers.facebook.com/docs/whatsapp/cloud-api/messages/message-templates)
- [Error 63016 Documentation](https://www.twilio.com/docs/api/errors/63016)

---

## Support

For issues or questions:

1. Check Twilio Console for template approval status
2. Verify all environment variables are set correctly
3. Check backend logs for detailed error messages
4. Review message delivery status in `quotation_whatsapp_sends` table
