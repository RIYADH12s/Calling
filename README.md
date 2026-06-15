# Chat & Video Call App

A web app where users sign up, view all registered members, and connect via random video calls (WebRTC) with a coin-based billing system (2 coins/minute).

## Project Structure

All files are in a single flat folder (no subfolders):

```
chat-video-app/
├── index.html        # Login page
├── signup.html        # Sign up page
├── home.html          # All users list (Tab 1)
├── match.html         # Random matchmaking (Tab 2)
├── profile.html       # Profile / logout (Tab 3)
├── call.html          # Video call screen (WebRTC + chat)
├── style.css
├── firebase-config.js   # Firebase init (Auth + Realtime DB)
├── app-helpers.js        # Auth guard, presence, nav, coin badge
├── login.js
├── signup.js
├── home.js
├── match.js
├── call.js
└── profile.js
```

## How It Works

1. **Auth**: Email/password via Firebase Authentication. New users get 50 starting coins.
2. **Home**: Lists all users from `users/` in Realtime DB, with online/offline status.
3. **Match**: Clicking "Find Match" adds the user to `matchQueue/`. If someone is already waiting, a `calls/{callId}` entry is created and both users are routed to `call.html`.
4. **Call**: WebRTC peer connection is established. SDP offer/answer and ICE candidates are exchanged through `calls/{callId}` in Realtime DB (used purely as a signaling channel). In-call text chat is stored under `calls/{callId}/messages`.
5. **Coins**: Every 60 seconds during an active call, 2 coins are deducted from the current user's balance. If coins hit 0, the call ends automatically and a modal is shown.

## ⚠️ Required: Firebase Security Rules

By default, new Firebase Realtime Database projects either deny all access or allow open access in test mode. **You must set rules before going to production.** Go to **Firebase Console → Realtime Database → Rules** and use something like:

```json
{
  "rules": {
    "users": {
      ".read": "auth != null",
      "$uid": {
        ".write": "auth != null && auth.uid === $uid"
      }
    },
    "matchQueue": {
      ".read": "auth != null",
      ".write": "auth != null"
    },
    "calls": {
      "$callId": {
        ".read": "auth != null",
        ".write": "auth != null"
      }
    }
  }
}
```

> Note: The `coins` field is written by each user's own client during their call. For a production app, you'd want to move coin deduction to a **Cloud Function** (server-side) to prevent users from tampering with their own balance via browser dev tools. The current setup is suitable for prototyping/MVP only.

## Enable Email/Password Auth

In Firebase Console → Authentication → Sign-in method → enable **Email/Password**.

## Running Locally

Because this uses ES module imports (`type="module"`), you must serve the files over HTTP (not `file://`). For example:

```bash
cd chat-video-app
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Notes / Limitations

- **WebRTC TURN server**: Only public STUN servers are configured. For users behind restrictive NATs/firewalls, calls may fail to connect. For production, add a TURN server (e.g., via Twilio, Xirsys, or your own coturn server) to `rtcConfig.iceServers` in `js/call.js`.
- **Matchmaking**: Simple FIFO queue (`matchQueue/`). Doesn't currently exclude users with insufficient coins from being matched as a callee — consider adding that check.
- **Profile pictures**: Currently text-based initials only. To support image uploads, integrate Firebase Storage.
- **Coin recharge**: The "Recharge Coins" item on the Profile page is a placeholder — wire it up to a payment provider as needed.
