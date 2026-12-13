# Zartek Assessment — Research & Stack Decision (2026-12-10)

## 1. The big finding
**Wibe Chat is Zartek's own product.** It is a B2B real-time SDK (text, audio and video), not a consumer app.
- developer.wibechat.com footer credits **Zartek**, and the REST host is `api.chat.zartek.in`.
- The site says it's built in Kochi, is "now in public beta", has a free plan (no card) and 10,000 free call minutes a month.
- **Why this matters:** they're asking candidates to build a dating/calling app "inspired by" their SDK's target use case and to read the developer docs. An app that **uses the Wibe Chat SDK** for chat and calls, and builds what the SDK lacks, is the strongest submission.

## 2. Wibe Chat website: what such an app looks like
Target apps: dating, social and companion apps (mainly India; Jio/Airtel/Vi tuning).
- **Chat:** 1:1 and group, presence, typing, read receipts, reactions, edit/delete, image/file sharing, push, offline sync.
- **Calls:** 1:1 HD voice (Opus), 1:1 and group video, adaptive bitrate with audio fallback, background blur.
- **Dating extras:** timed video dates with countdown, blur-to-reveal, voice-first intro calls, icebreakers.
- **Companion extras:** random matching (gender/language/interest filters), coin billing per second, call timer, virtual gifts.
- **Safety:** report, block, one-tap exit from a call, consent-aware recording, AI moderation.
- **AI:** MCP server (mcp.wibechat.com) so AI agents can chat or join calls.

## 3. Developer docs: technical facts
| Area | Details |
|---|---|
| SDKs (working) | React `@wibechat/react` (ChatWindow, ChannelList, MessageList, MessageInput, UserList, CallButton, CallRoom + hooks useChat, useMessages, usePresence, useTyping, useReadBy, useCallToken, useConversations, useConnectionState), JS `@wibechat/core`, Flutter `wibechat_flutter`, Python `wibechat>=0.13.0` |
| Coming soon | React Native, Swift, Kotlin, Go, Java, Ruby |
| Auth | `Authorization: Bearer` keys: `wb_chat_` (chat) and `wb_call_` (calls). Keep keys on the server and proxy requests. Limit: 1,000 requests/hour per key and per user |
| Users | `POST /chat/users/` (create), `POST /chat/users/token/` (per-user login → api_key, server_url), `DELETE /chat/users/{email}/` |
| Messages | `POST/GET /chat/messages/` (history: anchor, num_before ≤500), PATCH/DELETE, reactions, `POST /chat/messages/read/`, `GET …/read-by/`, `POST /chat/typing/`, `GET /chat/conversations/` (last message + unread count) |
| Presence | Client sends `POST /chat/presence/` about **once a minute**; read it with `GET /chat/presence/` or the `presence` event (active/idle/offline) |
| Files | `POST /chat/files/` (≤100 MB) and `GET /chat/files/url/` (link expires after about 1 minute) |
| Real-time | **Server-Sent Events**: `GET /api/gateway/events/stream/` with events message, update_message, delete_message, read, typing, presence, reaction, heartbeat. Auto-reconnect waits 3 s, then backs off up to 60 s |
| Calls | Backend creates a JWT with `POST /calls/token/` (room, identity, ttl). The app joins `wss://call.wibechat.com` with `<CallRoom token serverUrl>`. Status: connecting → waiting → connected → reconnecting → ended. The room model looks like **LiveKit** |
| **Gap** | **No ringing/invite/accept/reject in the SDK.** The docs say the app must send its own push and show its own incoming-call UI. This is the assessment's "incoming/outgoing, accept/reject" requirement, so we build it |
| Webhooks | call.participant_joined/left, call.ended (duration_seconds); signed with HMAC-SHA256, 5-minute window, retried |
| Sandbox caveats | Test chat keeps only 500 messages and 50 channels, doesn't store uploads, and returns 503 on user endpoints until the org's chat workspace is ready |
| Doc conflicts | `wbu_` Bearer vs basic auth for user sign-in; Flutter ^0.2.0 vs ≥0.3.0; "publishable" vs "never in browser" for `wb_chat_` |

## 4. Options compared
**Real-time chat**
| Option | Pros | Cons |
|---|---|---|
| **Wibe Chat SDK** | The assessor's own product; read receipts, typing, presence and history built in | Public beta, sandbox limits, 1k req/h, doc gaps |
| Socket.IO + Postgres | Full control, shows backend skill | You build everything (history, receipts, reconnects) |
| Firebase / Supabase Realtime | Fast to build | Generic; doesn't show their SDK |
| Stream / Sendbird | Polished | **These are Wibe's competitors**, a bad signal |

**Audio/video calls**
| Option | Pros | Cons |
|---|---|---|
| **Wibe Chat calling** | Their product; tokens + CallRoom in a few lines | No ringing layer; beta |
| Raw WebRTC P2P + STUN/TURN | Shows deep understanding, free | Needs a TURN server for mobile networks, more edge cases |
| LiveKit Cloud | Same model Wibe seems to use; free tier | Not their product |
| Agora | Mature | **Their main competitor**, avoid |

## 5. Recommended stack
- **Frontend:** Next.js (React, TypeScript), Tailwind, mobile-first PWA with a dating/social look (discover cards, profile, chats, call screen).
- **Chat + presence + calls:** **Wibe Chat SDK** (`@wibechat/react`/`core`), with every key kept behind our backend proxy.
- **Call signalling (ringing, accept, reject, cancel, missed, busy, 30 s timeout):** our own **Socket.IO** server, plus a ringtone and an optional web push.
- **Backend:** Node + Express + Socket.IO (one service): auth (JWT + bcrypt), profiles, Wibe user provisioning, call-token endpoint, webhook receiver (call logs and durations).
- **DB:** Postgres (Neon) + Prisma; avatars on Cloudinary.
- **Hosting:** frontend on Vercel, backend on Render or the company VPS. WebSockets can't run on Vercel functions.
- **Safety net:** wrap chat and calls behind `ChatProvider`/`CallProvider` interfaces, with a fallback (Socket.IO chat + LiveKit/WebRTC calls). The demo then works even if the beta sandbox misbehaves, and the README can explain the architecture.
- **AI-tool story for the docs:** built with Claude Code; mention Wibe's MCP server as a possible extra.

## 6. Extra features that would stand out (after the core works)
Call history with durations (from webhooks), typing and read receipts, image sharing, block/report, timed "video date" countdown, random match queue, dark mode.

## 7. Before building
1. Sign up at wibechat.com (free) and get the `wb_chat_` and `wb_call_` keys. You have to do this yourself.
2. Confirm the deadline (asked in the reply email).
