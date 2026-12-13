# Pulse

**Talk first. Then call.** Pulse is a dating and social app for meeting people who are online right now. You chat in real time, and when it feels right you switch to a voice or video call.

It is built on the **Wibe Chat SDK**: chat and media come from Wibe, and Pulse adds what the SDK leaves to the app, such as ringing, accept/reject, call history and presence.

| | |
|---|---|
| **Live app** | https://pulse2-two.vercel.app |
| **API** | https://pulse-api-x9x8.onrender.com (`/api/health`) |
| **Code** | https://github.com/Akash8283/pulse |

> The API runs on Render's free plan. A scheduled ping keeps it awake, but if it was asleep the first request can take up to a minute.

---

## Features

**Accounts and profiles**
- Sign up and sign in with email and password (passwords hashed with bcrypt, sessions use JWT)
- Profile with photo, age, city, gender, what you're here for (dating, friends…), bio and interests
- Show/hide button on the password field

**Discover**
- Everyone on Pulse, with a live online dot and "last seen"
- Filters: Everyone, Online, Dating, Friends
- One tap to chat, voice call or video call from any profile card

**Chat (Wibe Chat SDK)**
- 1:1 real-time messaging with history and day separators
- Typing indicator, sent/read ticks (read receipts), unread counts
- Photo and file sharing
- A soft chime when a message arrives
- **Call history inside each chat**, like WhatsApp: "Missed voice call", "Outgoing video call · 2:13"; tap one to call back
- If the Wibe Chat service can't be reached, a backup chat on Pulse's own server takes over, so the app keeps working

**Voice and video calls (Wibe Chat calls)**
- Outgoing and incoming call screens with ringtone, **Accept / Decline**, and cancel while ringing
- Calls time out after 30 seconds as **missed**; calling someone who is busy or offline tells you straight away
- When the call is answered on one device, other open tabs stop ringing
- In a voice call, turning on the camera switches the call to full video
- Clear messages when the browser blocks the camera or mic, or another app is using it
- Full call log on the Calls page

**Design**
- Responsive: bottom tab bar on phones, a sidebar on tablets and PCs, and split-view chats on PC (list on the left, chat on the right)
- **Light and dark mode**: follows the device setting first, then remembers your choice
- Warm, editorial look (Instrument Serif + Geist, one brass accent)

---

## Tech stack

| Layer | Choice |
|---|---|
| Web app | React 19 + TypeScript, Vite, Tailwind CSS, React Router, lucide-react icons |
| Chat | `@wibechat/react` / `@wibechat/core` (messages, typing, read receipts, files, live updates over Server-Sent Events) |
| Calls | Wibe Chat call tokens + `@livekit/components-react` / `livekit-client` (the room the Wibe SDK uses) |
| Server | Node.js, Express 5, Socket.IO, Zod validation, JWT, bcrypt |
| Database | PostgreSQL on Neon, with Prisma ORM |
| Hosting | Vercel (web app), Render (API, Singapore), Neon (database, Singapore) |

---

## Architecture

```
  Browser (React app on Vercel)
   │
   ├── REST + Socket.IO ──────────►  Pulse API (Express on Render) ──► PostgreSQL (Neon)
   │     sign-in, profiles,            • owns the Wibe API keys
   │     presence, ringing,            • creates each user's Wibe chat login
   │     accept/reject, call log       • issues call tokens
   │                                   • call state machine (ringing → active → ended)
   │
   ├── Wibe Chat SDK ─────────────►  Wibe Chat (messages, typing, read receipts, files, SSE)
   │     with the user's own login
   │
   └── Call room (LiveKit) ───────►  Wibe Chat calls (wss://call.wibechat.com)
         with a token from our API
```

**Why there is a server.** Wibe's API keys must never reach the browser, so the server keeps them. When you sign in to chat, the server makes sure you have a Wibe chat account and hands the browser **your own** Wibe login, never the company key. For calls, the server asks Wibe for a short-lived call token for that one room.

**Ringing, built on top of the SDK.** The Wibe SDK provides the call room, but not ringing or accept/reject (its docs leave that to the app). Pulse handles this with Socket.IO:

1. The caller sends `call:invite`. The server checks the other person is online and not already on a call, then sends them `call:incoming`.
2. They reply with `call:accept` or `call:reject`, or the caller sends `call:cancel`. After 30 seconds with no answer, the server sends `call:missed`.
3. On accept, both sides get a call token for the same room and join the call.
4. Either side sends `call:end`. Every call is saved with its status (completed, missed, rejected, cancelled, busy, unavailable) and duration.

Presence (online / last seen) is also sent over Socket.IO, so Discover and chats update live.

### Data model (Prisma)

- **User**: email, password hash, name, age, city, gender, looking-for, bio, interests, photo, last seen
- **CallLog**: caller, callee, voice/video, status, start and end time, duration
- **Message**: used only by the backup chat (normal chat messages live in Wibe Chat)

### API

| Method | Path | What it does |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Create an account / sign in (returns a JWT) |
| GET / PUT | `/api/me` | Read / update your profile |
| GET | `/api/users`, `/api/users/:id` | People to discover / one profile |
| GET | `/api/chat/login` | Your own Wibe chat login (or "use backup chat") |
| POST | `/api/calls/token` | Call token for an accepted call |
| GET | `/api/calls/history` | Your call log; `?with=<userId>` for calls with one person |
| GET | `/api/health` | Health check |

---

## Run it locally

You need **Node.js 22+**, a **PostgreSQL** database (a free Neon database works), and **Wibe Chat API keys** (chat and call) from the Wibe Chat dashboard.

```bash
git clone https://github.com/Akash8283/pulse.git
cd pulse
```

**1. API server**

```bash
cd server
cp .env.example .env        # then fill in the values below
npm install
npx prisma db push          # creates the tables
npm run dev                 # http://localhost:4100
```

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Any long random string |
| `WIBECHAT_CHAT_API_KEY` | Wibe chat key (`wb_chat_…`) |
| `WIBECHAT_CALL_API_KEY` | Wibe call key (`wb_call_…`) |
| `WIBECHAT_WEBHOOK_SECRET` | Optional |
| `CLIENT_ORIGIN` | Web app address(es), comma-separated, e.g. `http://localhost:5180` |
| `PORT` | Defaults to 4100 |

**2. Web app** (in a second terminal)

```bash
cd web
cp .env.example .env        # VITE_API_URL=http://localhost:4100
npm install
npm run dev -- --port 5180  # http://localhost:5180
```

To try calls on one computer, sign up two accounts and open them in two different browsers (or one normal window and one private window), so each has its own session.

---

## Testing

End-to-end tests use **Playwright** (in `web/e2e`): 36 tests across the API, call signalling, and the website on a PC and a phone screen.

| Suite | What it checks |
|---|---|
| `api.spec.ts` | Sign-up/sign-in validation, wrong-password message, protected routes, profile rules (18+, bio length, safe photo links), no password hashes in responses, call tokens only for people in the call, CORS, odd input never crashes the server |
| `signalling.spec.ts` | Ringing, accept, decline, cancel, busy, offline, missed after 30 s, other tabs stop ringing, a call ends when someone closes their last tab, call log status and duration |
| `ui.spec.ts` (PC + phone) | Sign-up → setup → Discover, show/hide password, layout (sidebar vs bottom tabs, nothing off-screen), light/dark remembered, profile save, Online filter, chat message arriving live in a second browser |
| `calls.spec.ts` | **Real Wibe calls between two browsers** with a fake camera and mic: video call with video playing on both sides, voice call switching to video when the camera turns on, declined calls showing in both chats |

Run them against a **test** API and database, never production:

```bash
# terminal 1: an API on port 4200 pointing at a test database
cd server
DATABASE_URL=<test database> PORT=4200 CLIENT_ORIGIN=http://localhost:5190 npm run dev

# terminal 2
cd web
npx playwright install chromium   # first time only
E2E_API_URL=http://localhost:4200 npm run test:e2e
npx playwright show-report        # HTML report
```

---

## Deployment

- **Web app → Vercel.** Root directory `web`, with `VITE_API_URL` set to the API address. `web/vercel.json` sends every page to `index.html`, so links like `/chats` work.
- **API → Render.** Defined in `render.yaml`: root `server`, build `npm ci && npm run build`, start `npm start`, health check `/api/health`. Express and Socket.IO need an always-on server, which is why the API isn't on Vercel. `CLIENT_ORIGIN` must include the Vercel address.
- **Database → Neon** (Singapore, the same region as the API).
- A small scheduled job pings `/api/health` every 10 minutes so the free Render server doesn't fall asleep during reviews.

---

## AI tools used

- **Claude Code (Anthropic Claude)** was my pair programmer for this project. I used it to:
  - read and summarise the Wibe Chat developer docs, and find the gap (no ringing or accept/reject in the SDK)
  - plan the architecture and scaffold the server and web app
  - write and refactor code: the call state machine, the chat engines, the responsive layout, the light/dark theme
  - debug, for example a Wibe "unknown user" chat error, a mobile camera-switch problem, and deployment issues on Render and Vercel
  - test the app in a browser at phone, tablet and PC sizes
- I made the product and design decisions, reviewed the code, and tested the calls on real devices myself.

---

## Known limits and next steps

- Calls ring only while the app is open in a tab; push notifications for incoming calls would be next.
- On iPhone, the camera needs permission for the site in Safari settings. If it's blocked, the app shows a message saying how to allow it.
- Ideas from the Wibe use cases not built yet: block and report, timed "video dates", blur-to-reveal photos, group calls.
