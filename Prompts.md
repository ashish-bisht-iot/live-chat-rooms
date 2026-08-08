# Prompts.md — Wire (Live Room Chat)

Documents every AI interaction during this project.

---

## Aug 3 - handshake logging, and why sockets aren't just "another route"

hadn't touched socket.io before so first session was mostly asking claude to explain the mental model - like why you can't just add a socket "route" the same way you add an express route. the bit that actually clicked was that `io` wraps the same http server instance instead of listening separately, so express and socket.io are sharing one port the whole time.

```js
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
server.listen(PORT);
```

logged the handshake on connect just to see it fire before building anything else on top:

```js
io.on("connection", (socket) => {
  console.log(`[connect] ${socket.id} handshake successful`);
});
```

## Aug 3 - cors for sockets isn't the same cors

got a cors error even though i'd already set up `cors()` in express for the rest api. asked claude why that didn't cover this too - turns out socket.io does its own handshake and ignores express's cors middleware completely, it needs its own cors object passed in at `new Server()`. two separate cors configs for one server felt redundant at first but they're actually handling different requests.

```js
const io = new Server(server, {
  cors: { origin: process.env.CLIENT_ORIGIN || "*", methods: ["GET", "POST"] },
});
```

---

## Aug 4 - two socket connections from one tab

client was logging two handshakes every time i refreshed once, not one. figured i'd messed up and was calling `io()` twice somewhere but the code only had one call. asked claude to look at the useEffect and it flagged React 18 StrictMode - double-invokes effects in dev so without a cleanup function you get two live sockets stacked on top of each other, not one replaced by the other.

```js
useEffect(() => {
  const s = io(SERVER_URL);
  setSocket(s);
  return () => s.disconnect();
}, []);
```

the cleanup function alone fixed it. felt obvious after but I'd been assuming the extra connection was a server bug, not a client one.

### typing indicator stuck forever

typing dot would show up fine but never go away, even minutes after i'd stopped typing. was emitting `typing_start` on every keystroke but never told the server when i'd stopped. asked how other chat apps handle this since there's no natural "stopped typing" browser event - the answer was a debounce/idle timer on the client: reset a timeout on every keystroke, and only fire `typing_stop` once that timeout actually completes without being reset again.

```js
clearTimeout(typingTimeoutRef.current);
typingTimeoutRef.current = setTimeout(emitStopTyping, 1500);
```

## Aug 5 - typing indicator only showed the last person

had two tabs typing at once during testing and the indicator kept flipping between "Nakul is typing" and "Deepika is typing" instead of showing both. was storing typing state as a single string (`typingUser`) which meant a new typing event just overwrote the old one. switched it to a `Set` of usernames instead so multiple people typing don't stomp on each other, and added a bit of copy logic depending on how many names are in the set.

```js
const [typingUsers, setTypingUsers] = useState(new Set());
// ...
setTypingUsers((prev) => new Set(prev).add(username));
```

---

## Aug 6 - room isolation was fake at first

first pass had every client receiving every message via `io.emit()`, and the client just checked `if (msg.room === currentRoom)` before rendering it. it looked correct in the UI but asked claude to sanity check the approach and got pushed back on hard - that's not real isolation, it's just hiding messages in the DOM. anyone with devtools open could see every room's traffic in the network tab regardless of which room they'd "joined."

moved the filtering server-side instead, using actual socket.io rooms:

```js
socket.on("join_room", ({ username, room }) => {
  socket.join(room);
});

socket.on("send_message", (payload) => {
  io.to(user.room).emit("receive_message", message);
});
```

`io.to(room).emit()` only sends to sockets that called `socket.join(room)`, so a socket that never joined never even receives the payload. much better than client-side filtering.

### switching rooms didn't leave the old one

after adding room switching, found that a socket switching from General to Tech Support was still getting General's messages too. it had joined the new room but never left the old one - `socket.join()` doesn't automatically call `socket.leave()` on anything. added an explicit leave step before joining the new room, keyed off whatever room was tracked in the server-side user map.

```js
const prev = activeUsers.get(socket.id);
if (prev?.room) socket.leave(prev.room);
socket.join(room);
```

## Aug 7 - actually testing the isolation instead of trusting it

didn't want to just eyeball two browser tabs and assume rooms were isolated, wanted to prove it. asked claude to help write an actual test script instead - spun up the server as a child process and connected two `socket.io-client` instances to it directly in node, joined them to different rooms, sent a message in one, and asserted the other never received it.

```js
const c = Client("http://localhost:4000");
c.emit("join_room", { username: "Abhishek", room: "Tech Support" });
let cGotMessage = false;
c.on("receive_message", () => (cGotMessage = true));
// ...send a message in General...
console.log("C (Tech Support) got General message?", cGotMessage); // false
```

way more convincing than a screenshot, and it's basically free QA evidence if anyone questions whether the isolation is real.

## Aug 8 - render free tier cold starts

after deploying, first message on the live url just hung for like 40-50 seconds with nothing happening. panicked briefly thinking i'd broken cors again. asked claude what was actually going on before touching any code - turned out to just be render's free-tier instance spinning down after inactivity and needing time to wake back up on the next request, nothing wrong with the socket logic at all. now i ping the `/health` route a minute or two before demoing so it's already warm.
