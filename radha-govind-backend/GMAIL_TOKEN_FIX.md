# Gmail Configuration - Token Expired Fix

## Issue

❌ `invalid_grant: Token has been expired or revoked.`

The OAuth2 refresh token has expired and needs to be regenerated.

## Solution Options

### Option 1: Regenerate OAuth2 Refresh Token (Recommended)

This option uses Google's OAuth2 authentication and is more secure.

#### Steps:

1. **Run the token generator script:**

   ```bash
   cd radha-govind-backend
   node generate-gmail-token.js
   ```

2. **A browser window will open automatically:**

   - Sign in with your Gmail account: `sales@radhagovind.co`
   - Grant permissions to the application
   - You'll be redirected and see a success message

3. **Copy the new refresh token:**

   - The script will display the new token
   - Also saved to `.env.new` file

4. **Update your .env file:**

   - Open `.env` in a text editor
   - Find the line: `GMAIL_REFRESH_TOKEN=...`
   - Replace it with the new token from step 3
   - Save the file

5. **Restart the backend server:**
   ```bash
   node index.js
   ```

### Option 2: Use App Password (Alternative)

This is simpler but requires enabling 2-factor authentication.

#### Steps:

1. **Enable 2-Factor Authentication on Gmail:**

   - Go to: https://myaccount.google.com/security
   - Find "2-Step Verification"
   - Click "Get started" and follow the steps

2. **Generate App Password:**

   - Go to: https://myaccount.google.com/apppasswords
   - Select: Gmail > Windows Computer
   - Google will generate a 16-character password

3. **Update .env:**

   ```dotenv
   # Remove or comment out these OAuth2 lines:
   # GMAIL_CLIENT_ID=...
   # GMAIL_CLIENT_SECRET=...
   # GMAIL_REFRESH_TOKEN=...

   # Set password to blank (optional) or use the app password:
   IMAP_PASS=<16-character-password-from-google>
   ```

4. **Restart the backend server**

## Which Option to Choose?

| Feature          | OAuth2 (Option 1)  | App Password (Option 2) |
| ---------------- | ------------------ | ----------------------- |
| Security         | ⭐⭐⭐⭐⭐ Higher  | ⭐⭐⭐ Moderate         |
| Setup Complexity | Medium             | Simple                  |
| Requires 2FA     | No                 | Yes                     |
| Refresh Needed   | Every ~6 months    | Never                   |
| Revoke Access    | Can revoke anytime | Via app password list   |

**Recommendation:** Use **Option 1 (OAuth2)** for better security and automatic handling.

## Troubleshooting

### Token Generator Script Issues

If the browser doesn't open automatically:

1. Copy the URL from the console output
2. Paste it manually in your browser
3. Complete the authorization flow

### "Invalid credentials" error after updating token

- Make sure you copied the entire token correctly
- No extra spaces or quotes
- Restart the backend server
- Check that `GMAIL_USER` matches the account you authorized

### Still getting "Token has been expired or revoked"

- The token may have been revoked from your Google account
- Go to: https://myaccount.google.com/permissions
- Find "Gmail Backend" or your app and click "Remove"
- Run the token generator again and re-authorize

## Testing the Configuration

After updating the token:

1. **Start the backend:**

   ```bash
   node index.js
   ```

2. **Send a test quotation email:**

   - Go to Quotation page
   - Fill in required fields
   - Click "Send Quotation"
   - Check if email is sent successfully

3. **Check logs:**
   - You should see: `✅ Gmail OAuth2 configured`
   - And: `✅ Email sent to ...`

## References

- Google OAuth2: https://developers.google.com/identity/protocols/oauth2
- Gmail API: https://developers.google.com/gmail/api
- App Passwords: https://support.google.com/accounts/answer/185833
