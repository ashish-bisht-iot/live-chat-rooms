import { useState } from "react";

export default function IdentityGate({ rooms, connected, onJoin }) {
  const [username, setUsername] = useState("");
  const [room, setRoom] = useState(rooms[0]);
  const [touched, setTouched] = useState(false);

  const trimmed = username.trim();
  const isValid = trimmed.length >= 2 && trimmed.length <= 20;

  const submit = (e) => {
    e.preventDefault();
    setTouched(true);
    if (!isValid) return;
    onJoin({ username: trimmed, room });
  };

  return (
    <div className="gate">
      <div className="gate-card">
        <div className="gate-eyebrow">
          <span className={`pulse-dot ${connected ? "pulse-live" : "pulse-off"}`} />
          {connected ? "LINK ESTABLISHED" : "CONNECTING…"}
        </div>
        <h1 className="gate-title">WIRE</h1>
        <p className="gate-sub">Tune in a callsign and pick a frequency to start transmitting.</p>

        <form onSubmit={submit} className="gate-form">
          <label className="gate-label" htmlFor="callsign">
            Callsign
          </label>
          <input
            id="callsign"
            className="gate-input"
            type="text"
            placeholder="e.g. Nakul"
            value={username}
            maxLength={20}
            onChange={(e) => setUsername(e.target.value)}
            autoFocus
          />
          {touched && !isValid && (
            <p className="gate-error">Callsign needs 2–20 characters.</p>
          )}

          <span className="gate-label" style={{ marginTop: "1.25rem" }}>
            Frequency
          </span>
          <div className="gate-rooms">
            {rooms.map((r) => (
              <button
                type="button"
                key={r}
                className={`room-chip ${room === r ? "room-chip-active" : ""}`}
                onClick={() => setRoom(r)}
              >
                {r}
              </button>
            ))}
          </div>

          <button type="submit" className="gate-submit" disabled={!connected}>
            {connected ? "Key up →" : "Waiting for link…"}
          </button>
        </form>
      </div>
    </div>
  );
}
