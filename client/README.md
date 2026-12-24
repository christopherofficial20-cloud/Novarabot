# NOVARA Portable WhatsApp Client

This folder is a lightweight browser client for the centrally hosted NOVARA service. It does not contain WhatsApp credentials, QR codes, access tokens, or session files.

## Open on Windows, macOS, or Linux

1. Extract the ZIP.
2. Open this folder in VS Code if you want to inspect or edit it.
3. Open `index.html` in a browser, or use VS Code Live Server.
4. In **Dashboard API URL**, enter:
   `https://novarabot-production.up.railway.app`
5. Submit your name and WhatsApp number in international format.
6. Wait for the NOVARA administrator to send you a five-digit verification code.
7. Enter the code and wait for the administrator to approve your request.
8. The administrator gives you a private user access token. Paste it into **Admin or user access token** and select **Connect dashboard**.
9. Select **Add WhatsApp account**, then scan the QR code or use the phone-number pairing option.

## Important security notes

- The five-digit access code expires after 10 minutes and allows at most five failed attempts.
- User access tokens are private. Do not send your token to anyone except the NOVARA administrator through a trusted private channel.
- The token stays in browser memory only; this page does not save it in local storage or write it to this folder.
- Each approved user can have one active WhatsApp session. The service currently allows up to five active users by default.
- The administrator dashboard shows account summaries and connection status, not private message contents, QR codes, or WhatsApp authentication keys.
- Keep your phone connected to the internet during WhatsApp pairing. Never share a QR code or pairing code with another person.
- This client requires an internet connection and the NOVARA central service to be online. It is not a standalone WhatsApp server.

## If you use VS Code

You can install the **Live Server** extension, right-click `index.html`, and choose **Open with Live Server**. No Node.js installation is required for this browser client.
