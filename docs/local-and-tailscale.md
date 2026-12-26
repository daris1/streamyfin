# Local and Tailscale connections

On mobile and TV, enter **Local Server URL / IP**, **Tailscale Server URL / IP**, or both. Include the port and base path if needed. For example, use `http://192.168.1.10:8096` at home and `http://100.64.0.10:8096` over Tailscale. The device needs its own working Tailscale connection.

With both fields filled choose **Connect to Local** or **Connect to Tailscale**.
Only that address is contacted. A bare host negotiates HTTPS then HTTP. An
explicit scheme is respected. Use HTTPS for authenticated transport.

The first working URL stays the account key. Streamyfin stores the selected
connection separately with the two addresses and the Jellyfin server ID.
Older pairs start on the address used as the account key. The app verifies
the ID via `/System/Info/Public` before attaching the session to a new endpoint.

On **Server unreachable**, Retry checks the selected connection. The button
below it switches to the other address and retries with the saved session.
The choice survives failure and restart. Network changes, foreground events
and Wi-Fi names never select another address. Single addresses have no switch.

A cached account opens Home while the saved address is checked. Each URL
candidate has a three-second deadline including the response body. A normal
explicit URL has one candidate. A bare host can try both schemes on that
same host. If verification fails, the API stays detached. Downloads, Retry
and the manual switch remain available on mobile even without a data connection.

Local server discovery and the initial custom header controls are hidden behind `SHOW_SERVER_EXTRAS`. The [saved headers](custom-headers.md) remain effective.

## Seerr and Diskovarr

In each plugin, enter **Local server address** and **Tailscale server address**
as full HTTP(S) base URLs for the same trusted service. **Save & connect**
checks the active address. The other network need not be reachable.
The previous address remains in the local field. A single address serves
both modes until you supply a second one. With two addresses, switching
Jellyfin in Settings or on **Server unreachable** selects the matching
plugin endpoints. A failed connection does not select the other network.

Seerr checks the account at the selected host and can use Quick Connect
or the configured API key. An administrator-pinned server remains fixed.
Stored Jellyfin passwords are only replayed at the plugin-provided URL.
Diskovarr keeps a separate secure session per address and Jellyfin account.
A new host or expired session may require signing in again.

## Editing on a phone or tablet

Under Settings → Network enter full HTTP(S) URLs and tap Save changes before
switching. Leave the unused address empty for a single endpoint. Keep the
selected address populated. A changed active URL must answer with the original
Jellyfin ID. An inactive address can be saved while away from that network.
It must pass the same identity check when manually selected.

Local and Tailscale store independent defaults on the saved server record.
Both start at Auto, which measures the connection. Low limits playback to
1 Mbit/s, Medium to 4 Mbit/s and Max requests the source without a bitrate cap.
On read, Original becomes Max and old finite caps use the nearest fixed preset
(ties use Low). Missing profiles inherit the previous global preference.
A legacy single URL without a connection label starts as Local. An administrator
lock still wins.
A switch changes the default for new streams. In-player quality and Chromecast
overrides remain separate.

## Account access

New password and Quick Connect logins go straight to Home. Streamyfin stores the session token in SecureStore with **No protection**. Anyone using the device can select that saved account without a PIN or password, even after sign-out. Remove the saved account to revoke quick access. Restoring an existing session does not change its protection.

## Device checks

- With mobile data only and Tailscale disabled, start on Tailscale, switch
  to unreachable Local, retry, open Downloads, then force-stop and reopen.
  Check that Local remains selected, all three actions return and switching
  back works after enabling Tailscale without signing in again.

1. Try each address on its own. Verify Connect is disabled when both fields are blank.
2. Enter both addresses and sign in on the LAN. Verify Home opens without a save prompt.
3. Restart outside the LAN. Confirm Retry stays on Local. Switch to Tailscale
   and confirm the account, downloads and token survive. Rejoin the LAN and
   restart. Verify the app stays on Tailscale. Disconnect Tailscale, switch
   back manually, then repeat with a mismatched server ID and check rejection.
4. Sign out and select the saved account. Repeat with Quick Connect on TV.
