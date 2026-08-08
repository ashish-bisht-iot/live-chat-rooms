import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import IdentityGate from "./components/IdentityGate.jsx";
import ChatRoom from "./components/ChatRoom.jsx";
import "./App.css";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:4000";
const ROOMS = ["General", "Tech Support"];

export default function App() {
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [identity, setIdentity] = useState(null); // { username, room }
  const socketRef = useRef(null);

  // establish the persistent connection once, on mount
  useEffect(() => {
    const s = io(SERVER_URL, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 4000,
    });

    socketRef.current = s;
    setSocket(s);

    s.on("connect", () => setConnected(true));
    s.on("disconnect", () => setConnected(false));

    return () => {
      s.disconnect();
    };
  }, []);

  const handleJoin = ({ username, room }) => {
    if (!socketRef.current) return;
    socketRef.current.emit("join_room", { username, room });
    setIdentity({ username, room });
  };

  const handleSwitchRoom = (room) => {
    if (!socketRef.current || !identity) return;
    socketRef.current.emit("join_room", { username: identity.username, room });
    setIdentity((prev) => ({ ...prev, room }));
  };

  return (
    <div className="app-shell">
      <div className="scanline" aria-hidden="true" />
      {!identity ? (
        <IdentityGate rooms={ROOMS} connected={connected} onJoin={handleJoin} />
      ) : (
        <ChatRoom
          socket={socket}
          rooms={ROOMS}
          identity={identity}
          connected={connected}
          onSwitchRoom={handleSwitchRoom}
        />
      )}
    </div>
  );
}
