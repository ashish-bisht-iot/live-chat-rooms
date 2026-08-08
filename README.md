# Wire — Live Room Chat

Real-time, room-based chat built with Socket.io. Two clients connect to the same
Node/Express server over a persistent WebSocket, pick a "frequency" (room), and
see each other's messages and typing state instantly — no polling, no refresh.

Built for the WebSockets & Real-Time Bidirectional Data Pipelines sprint (Track B).

**Live**: [live-chat-rooms.vercel.app](https://live-chat-rooms.vercel.app) · **API**: [live-chat-rooms.onrender.com](https://live-chat-rooms.onrender.com)

## Screenshots

| Callsign + frequency select | Live broadcast |
|---|---|
| ![Gate screen](docs/gate-screen.png) | ![Broadcast](docs/chat-broadcast.png) |

| Room isolation (Tech Support) | Two clients, side by side |
|---|---|
| ![Room isolation](docs/room-isolation.png) | ![Side by side](docs/side-by-side.png) |

## Stack

- **Server**: Node.js, Express, Socket.io (`server/`)
- **Client**: React + Vite, socket.io-client (`client/`)

## What's implemented

**Phase 1 — Base MVP**
- Server logs every successful handshake (`[connect] <socket.id> handshake successful`)
- Client holds a persistent connection with auto-reconnect (backoff up to 4s)
- Text input → server intercepts → broadcasts back to all connected clients

**Phase 2 — Session identity & typing**
- Username ("callsign") captured before the socket joins any room
- Messages render as `[Username]: text` with a timestamp
- Keystrokes emit `typing_start`, an idle timer (1.5s) emits `typing_stop`
- Other clients in the same room see "X is typing…" (handles multiple typers)

**Phase 3 — Rooms**
- Two rooms: `General` and `Tech Support`
- Global broadcast removed — server uses `io.to(room).emit(...)`, scoped with
  `socket.join()` / `socket.leave()`
- Switching rooms re-joins the socket server-side and clears the local log so
  messages never leak across rooms

## Running locally

Server:
```bash
cd server
cp .env.example .env
npm install
npm run dev       # http://localhost:4000
```

Client (separate terminal):
```bash
cd client
cp .env.example .env      # VITE_SERVER_URL=http://localhost:4000
npm install
npm run dev                # http://localhost:5173
```

Open two browser tabs, pick different callsigns, same room, and chat.

## Deploying

- **Server → Render**: new Web Service, root directory `server/`, build
  command `npm install`, start command `npm start`. Set `CLIENT_ORIGIN` to the
  deployed Vercel URL so CORS isn't wide open in production.
- **Client → Vercel**: root directory `client/`, framework preset Vite. Set
  `VITE_SERVER_URL` to the Render URL.

## Notes on design decisions

- Rooms are a fixed list (`General`, `Tech Support`) held server-side, not
  user-created — keeps Phase 3 scoped to what the brief actually asked for.
- Typing state and room membership live in an in-memory `Map` keyed by
  `socket.id`. Fine for a single-instance deployment; would need a shared
  store (Redis adapter) if this ever ran on more than one server instance.
- Message text is capped at 1000 chars server-side as basic input hygiene.
