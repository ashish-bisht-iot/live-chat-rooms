import { useEffect, useRef, useState } from "react";

const TYPING_IDLE_MS = 1500;

export default function ChatRoom({ socket, rooms, identity, connected, onSwitchRoom }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [typingUsers, setTypingUsers] = useState(new Set());
  const logRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);

  // reset the visible log whenever the room changes - Phase 3 isolation,
  // messages from a previous room shouldn't bleed into the new one
  useEffect(() => {
    setMessages([]);
    setTypingUsers(new Set());
  }, [identity.room]);

  useEffect(() => {
    if (!socket) return;

    const onReceive = (msg) => {
      if (msg.room !== identity.room) return; // extra client-side guard
      setMessages((prev) => [...prev, msg]);
    };

    const onSystem = (text) => {
      setMessages((prev) => [
        ...prev,
        { id: `sys-${Date.now()}-${Math.random()}`, system: true, text },
      ]);
    };

    const onTyping = ({ username }) => {
      setTypingUsers((prev) => new Set(prev).add(username));
    };

    const onStopTyping = ({ username }) => {
      setTypingUsers((prev) => {
        const next = new Set(prev);
        next.delete(username);
        return next;
      });
    };

    socket.on("receive_message", onReceive);
    socket.on("system_message", onSystem);
    socket.on("user_typing", onTyping);
    socket.on("user_stopped_typing", onStopTyping);

    return () => {
      socket.off("receive_message", onReceive);
      socket.off("system_message", onSystem);
      socket.off("user_typing", onTyping);
      socket.off("user_stopped_typing", onStopTyping);
    };
  }, [socket, identity.room]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, typingUsers]);

  const emitStopTyping = () => {
    if (isTypingRef.current) {
      socket.emit("typing_stop");
      isTypingRef.current = false;
    }
  };

  const handleChange = (e) => {
    setDraft(e.target.value);
    if (!socket) return;

    if (!isTypingRef.current) {
      socket.emit("typing_start");
      isTypingRef.current = true;
    }

    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(emitStopTyping, TYPING_IDLE_MS);
  };

  const sendMessage = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !socket) return;

    socket.emit("send_message", { text });
    setDraft("");
    clearTimeout(typingTimeoutRef.current);
    emitStopTyping();
  };

  const typingLabel = (() => {
    const names = [...typingUsers].filter((n) => n !== identity.username);
    if (names.length === 0) return null;
    if (names.length === 1) return `${names[0]} is typing…`;
    if (names.length === 2) return `${names[0]} and ${names[1]} are typing…`;
    return `${names.length} people are typing…`;
  })();

  return (
    <div className="room">
      <aside className="room-sidebar">
        <div className="room-brand">
          <span className={`pulse-dot ${connected ? "pulse-live" : "pulse-off"}`} />
          WIRE
        </div>
        <div className="room-you">
          transmitting as<br />
          <strong>{identity.username}</strong>
        </div>
        <nav className="room-nav">
          <div className="room-nav-label">Frequencies</div>
          {rooms.map((r) => (
            <button
              key={r}
              className={`room-nav-item ${identity.room === r ? "room-nav-item-active" : ""}`}
              onClick={() => onSwitchRoom(r)}
            >
              <span className="room-nav-dot" />
              {r}
            </button>
          ))}
        </nav>
      </aside>

      <main className="room-main">
        <header className="room-header">
          <h2>{identity.room}</h2>
          <span className="room-header-status">
            {connected ? "on air" : "reconnecting…"}
          </span>
        </header>

        <div className="room-log" ref={logRef}>
          {messages.length === 0 && (
            <p className="room-log-empty">No transmissions yet on {identity.room}. Say something.</p>
          )}
          {messages.map((m) =>
            m.system ? (
              <div key={m.id} className="log-system">{m.text}</div>
            ) : (
              <div
                key={m.id}
                className={`log-message ${m.username === identity.username ? "log-message-own" : ""}`}
              >
                <span className="log-meta">
                  <span className="log-user">[{m.username}]</span>
                  <span className="log-time">
                    {new Date(m.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </span>
                <span className="log-text">{m.text}</span>
              </div>
            )
          )}
          {typingLabel && <div className="log-typing">{typingLabel}</div>}
        </div>

        <form className="room-composer" onSubmit={sendMessage}>
          <input
            className="composer-input"
            type="text"
            placeholder={`Message ${identity.room}…`}
            value={draft}
            onChange={handleChange}
            onBlur={emitStopTyping}
            maxLength={1000}
          />
          <button className="composer-send" type="submit" disabled={!draft.trim()}>
            Send
          </button>
        </form>
      </main>
    </div>
  );
}
