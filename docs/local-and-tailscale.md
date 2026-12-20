# Local and Tailscale connections

On mobile and TV, enter **Local Server URL / IP**, **Tailscale Server URL / IP**, or both. Include the port and base path if needed. For example, use `http://192.168.1.10:8096` at home and `http://100.64.0.10:8096` over Tailscale. The device needs its own working Tailscale connection.

With both fields filled, Streamyfin tries the local address first. It allows two seconds per local protocol attempt. An explicit scheme is respected. Without a scheme the app tries HTTPS first, then HTTP.

After the first successful connection, the saved server entry holds both addresses and the Jellyfin ID from `/System/Info/Public`. Its first working URL remains the account key. A subsequent probe must return that ID before the app uses the address. The ID check helps avoid connecting to an unrelated server at the same LAN address. Use HTTPS for authenticated transport.

The app checks the pair when restoring a session or opening a saved account. During a session it checks on network changes, when returning to the foreground and every minute. It returns to LAN when available. This takes precedence over Wi-Fi name rules for paired addresses. Single-address entries retain the existing network settings behavior.

Local server discovery and the initial custom header controls are hidden behind `SHOW_SERVER_EXTRAS`. Saved headers and the [settings editors](custom-headers.md) remain available.

## Account access

New password and Quick Connect logins go straight to Home. Streamyfin stores the session token in SecureStore with **No protection**. Anyone using the device can select that saved account without a PIN or password, even after sign-out. Remove the saved account to revoke quick access. Restoring an existing session does not change its protection.

## Device checks

1. Try each address on its own. Verify Connect is disabled when both fields are blank.
2. Enter both addresses and sign in on the LAN. Verify Home opens without a save prompt.
3. Restart outside the LAN with Tailscale connected. Confirm the same account works. Rejoin the LAN and verify requests return to the local address in the Jellyfin logs.
4. Sign out and select the saved account. Repeat the initial login with Quick Connect on TV.
