import express from "express";
import http from "http";
import cors from "cors";
import { Server } from "socket.io";

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);

// allowed rooms - keeping this a fixed list for now, could move to a DB later
const ROOMS = ["General", "Tech Support"];

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || "*",
    methods: ["GET", "POST"],
  },
});

// simple in-memory tracking so we can show who's in a room / who's typing
// key: socket.id -> { username, room }
const activeUsers = new Map();

app.get("/", (req, res) => {
  res.json({ status: "ok", service: "live-chat-rooms server", rooms: ROOMS });
});

app.get("/health", (req, res) => {
  res.json({ ok: true, connections: io.engine.clientsCount });
});

io.on("connection", (socket) => {
  console.log(`[connect] ${socket.id} handshake successful`);

  // Phase 2: client sends identity + room right after connecting
  socket.on("join_room", ({ username, room }) => {
    if (!username || !ROOMS.includes(room)) {
      socket.emit("error_message", "Invalid username or room.");
      return;
    }

    // leave any previous room this socket was in (defensive, handles room switch)
    const prev = activeUsers.get(socket.id);
    if (prev?.room) {
      socket.leave(prev.room);
      io.to(prev.room).emit("system_message", `${prev.username} left ${prev.room}`);
    }

    socket.join(room);
    activeUsers.set(socket.id, { username, room });

    socket.emit("joined_room", { room });
    io.to(room).emit("system_message", `${username} joined ${room}`);
    console.log(`[join] ${username} (${socket.id}) -> ${room}`);
  });

  // Phase 1 & 3: broadcast chat message, scoped to the sender's current room
  socket.on("send_message", (payload) => {
    const user = activeUsers.get(socket.id);
    if (!user) {
      socket.emit("error_message", "Join a room before sending messages.");
      return;
    }

    const message = {
      id: `${socket.id}-${Date.now()}`,
      username: user.username,
      text: String(payload?.text ?? "").slice(0, 1000), // basic sanitization: cap length
      room: user.room,
      timestamp: new Date().toISOString(),
    };

    // room-scoped broadcast only - this is the Phase 3 isolation requirement
    io.to(user.room).emit("receive_message", message);
  });

  // Phase 2: typing indicator, also room-scoped
  socket.on("typing_start", () => {
    const user = activeUsers.get(socket.id);
    if (!user) return;
    socket.to(user.room).emit("user_typing", { username: user.username });
  });

  socket.on("typing_stop", () => {
    const user = activeUsers.get(socket.id);
    if (!user) return;
    socket.to(user.room).emit("user_stopped_typing", { username: user.username });
  });

  socket.on("disconnect", () => {
    const user = activeUsers.get(socket.id);
    if (user) {
      io.to(user.room).emit("system_message", `${user.username} disconnected`);
      activeUsers.delete(socket.id);
    }
    console.log(`[disconnect] ${socket.id}`);
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`live-chat-rooms server listening on port ${PORT}`);
});
