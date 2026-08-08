# Prompts.md — Wire (Live Room Chat)

This sprint was about WebSockets, which I hadn't touched before outside of
reading about how `socket.io` works at a high level. I used Claude to help me
get the architecture right (server-authoritative rooms, not trusting the
client to say which room a message belongs to) and to sanity-check the typing
indicator logic, since that one's easy to get wrong (forgetting to debounce,
or leaking typing events across rooms).

## What I asked for

- Set up a basic Express + Socket.io server that logs the handshake, and a
  React client using socket.io-client that connects to it.
- Add a username prompt before the socket joins anything, and format incoming
  messages as `[username]: text`.
- Add typing events — client emits on keystroke, server broadcasts it, and it
  needs to clear itself out after the person stops typing instead of sticking
  forever.
- Split into two rooms (General, Tech Support) and make sure a message sent
  in one room never shows up for someone connected to the other. Asked
  specifically to remove the global broadcast from Phase 1 once rooms were in,
  not just leave it running alongside.

## What I changed / pushed back on

- The first pass had the client deciding which room to render a message into.
  I had it moved so the server tags every message with the room it came from
  and only emits to that room via `io.to(room).emit(...)` — client-side
  filtering isn't real isolation, anyone with devtools open could see it.
- Made typing state use a `Set` of usernames instead of a single boolean, so
  it reads correctly when more than one person is typing at once instead of
  just showing the last person who typed.
- Ran an actual end-to-end check before calling it done — spun up the server
  and two socket.io-client connections in a script, joined them to different
  rooms, and confirmed a message sent in General never reached the Tech
  Support socket. Wanted to actually see the isolation work, not just trust
  that `io.to()` behaves the way the docs say it does.

## Where I wrote it myself

The CSS/visual direction (the "Wire" radio-transmission theme, the pulse dot,
the room list styled like channel presets) — described what I wanted and had
Claude execute it, but the direction and the copy ("callsign", "frequency",
"key up") are mine, wanted it to feel less like a generic chat template.
