# 💨🛶 Fart Raft — 4-Player 3D Online Multiplayer Game

A complete, browser-based, real-time 3D multiplayer obstacle-course game inspired by cooperative fart-powered raft gameplay. Built with **React**, **TypeScript**, **Three.js / React Three Fiber**, **Colyseus** (authoritative WebSocket multiplayer server), and **Web Audio API** procedural sound effects.

---

## Features

- **Real-time 4-Player Online Multiplayer** via Colyseus WebSocket rooms.
- **Unique 6-Character Room Codes & Invite Links** (`?room=XXXXXX`), 4-player cap, host-only start (2+ players), disconnect & 30-second reconnection grace period.
- **3D Cartoon River Course** (`z = 0` to `z = -500`):
  - Circular green/yellow inflatable raft with 4 animal characters (🐸 Frog, 🐷 Pig, 🦆 Duck, 🐱 Cat) + floating usernames.
  - Smooth third-person follow camera.
  - Obstacles: Boulders, Spiked Walls, Moving Gates, Swinging Spiked Logs, Rotating Blades, Checkpoints, and Finish Gate.
  - Server-authoritative raft physics: combined multi-player fart thrust, torque/rotation, water drag, heat/overheat meter, and checkpoint respawn on collision.
- **Desktop & Mobile Controls**:
  - **Desktop**: `A`/`D` or `←`/`→` to move around the raft rim, `Space` to fart.
  - **Mobile (Android & iOS Safari)**: Virtual joystick (left) + large FART button with overheat indicator (right).
- **Graphics Quality Selector** (`Low`, `Medium`, `High`) for smooth mobile performance.
- **100% Free** — zero payment gateways, purchases, or subscriptions.

---

## Project Structure

```text
fart-raft-game/
├── shared/          # Shared TypeScript types & game constants
├── server/          # Node.js + Express + Colyseus authoritative server
├── client/          # React + Vite + Three.js (R3F) + Zustand frontend
├── .env.example     # Environment variable template
└── package.json     # npm workspaces root
```

---

## Local Development

### 1. Prerequisites
- **Node.js** 18+ and **npm** 9+

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` (optional for local dev; defaults to `http://localhost:2567`):
```bash
cp .env.example .env
```

### 4. Start Both Server & Client
```bash
npm run dev
```
- **Frontend**: `http://localhost:3000`
- **Backend API & WebSocket**: `http://localhost:2567`
- **Colyseus Monitor**: `http://localhost:2567/colyseus`

---

## Testing with 4 Separate Browsers / Devices

### Option A: 4 Separate Browser Windows / Profiles (Same Machine)
1. Start the app with `npm run dev`.
2. Open `http://localhost:3000` in **4 separate windows** (e.g., Chrome normal, Chrome Incognito, Edge, Firefox — or 4 Chrome profiles).
3. **Player A**: Enter name → **Create Room** → Note the 6-character code or click **Copy Invite Link**.
4. **Players B, C, D**: Open the invite link (or enter the 6-character code) → Enter names → **Join**.
5. Verify **4/4 Slots Occupied**. Try opening a **5th window** and joining with the same code — it will be rejected because the room is full.
6. **Player A (Host)** clicks **Start Game!**.
7. Test moving around the raft and holding `Space` simultaneously across windows to steer and propel the raft through obstacles and checkpoints.

### Option B: Mobile + Desktop over LAN
1. Find your computer's local IP (e.g., `192.168.1.50`).
2. Start the server and client (`npm run dev`, Vite runs with `--host`).
3. Set `VITE_SERVER_URL=http://192.168.1.50:2567` and `VITE_SERVER_WS_URL=ws://192.168.1.50:2567` in `client/.env`.
4. Open `http://192.168.1.50:3000` on your Android/iPhone browser and desktop browser to test touch controls + cross-device multiplayer.

---

## Production Deployment

### Backend Deployment (Render, Railway, Fly.io, or VPS)
1. Build shared and server packages:
   ```bash
   npm run build:shared
   npm run build:server
   ```
2. Set environment variables on your host:
   - `NODE_ENV=production`
   - `PORT=2567` (or host-assigned `$PORT`)
3. Start command:
   ```bash
   npm start
   ```
4. Ensure WebSockets (`wss://`) and CORS are enabled for your frontend domain.

### Frontend Deployment (Vercel, Netlify, Cloudflare Pages, or served by Express)
1. Set build-time environment variables:
   - `VITE_SERVER_URL=https://your-backend-domain.com`
   - `VITE_SERVER_WS_URL=wss://your-backend-domain.com`
2. Build the client:
   ```bash
   npm run build:client
   ```
3. Deploy the `client/dist` directory to your static/HTTPS host (HTTPS is required for mobile browsers and clipboard/WebRTC APIs).

---

## Optional Voice Chat Architecture (Future Extension)

Voice chat is intentionally kept optional so the core multiplayer raft game works without requiring paid TURN servers. To add room-only WebRTC voice chat:
1. Add `VOICE_SIGNAL` message forwarding in `server/src/rooms/GameRoom.ts` (relaying `offer`, `answer`, and `ice-candidate` between `sessionId`s in the same room).
2. On the client, use `navigator.mediaDevices.getUserMedia({ audio: true, video: false })` only when the user clicks an explicit **Join Voice** button (microphone off by default), with **Mute/Unmute** (`track.enabled`) and **Leave Voice** controls.
3. Configure STUN (`stun:stun.l.google.com:19302`) and, for strict mobile/corporate NATs, a self-hosted **coturn** TURN server.
