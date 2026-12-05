# Cloudflare rooms: first version

**English** | [Русский](cloudflare-rooms.ru.md)

Verified on October 30, 2026: the account dashboard shows the **Free** Workers plan. Subscription settings were not changed. There was no direct deployment from the local environment.

## Capabilities and limits

SQLite-backed Durable Objects are available on Workers Free. One object coordinates one room; two WebSocket clients receive the server-confirmed position. The Hibernation API (`ctx.acceptWebSocket`) is used, without server intervals. Client ping/pong is handled through `setWebSocketAutoResponse`.

Free limits according to official documentation on the verification date:

- Workers: 100,000 requests per day, 10 ms CPU per invocation.
- Durable Objects: 100,000 counted requests per day, 13,000 GB-s of active duration per day.
- DO SQLite: 5 million rows read and 100,000 rows written per day, 5 GB total storage.
- For request accounting, incoming WebSocket messages count at a 20:1 ratio; outgoing messages are not billed as requests. Connecting requires a separate request.
- Once a free limit is exhausted, the corresponding operations start returning errors; there is no automatic upgrade to a paid plan. Account limits are shared with other projects.

This is a suitable starting architecture for a turn-based game, but concurrent game capacity must be assessed from actual load. Additional D1, R2, a separate VPS and mctl are unnecessary for this mode. Static resources use Workers Static Assets; Worker-first routing is limited to `/api/rooms` and `/api/rooms/*`.

Sources:

- https://developers.cloudflare.com/workers/platform/pricing/
- https://developers.cloudflare.com/durable-objects/platform/pricing/
- https://developers.cloudflare.com/durable-objects/best-practices/websockets/
- https://developers.cloudflare.com/durable-objects/examples/websocket-hibernation-server/
- https://developers.cloudflare.com/workers/static-assets/routing/worker-script/

## First-version scope

- Lobby → create a room with the selected rules → share the link → the second player automatically takes the free seat when opening the invitation. A saved key returns a player to their previous seat; a full room does not issue new seats.
- While the second seat is free, the board is blurred with “Waiting for a player” and “View board.” Viewing removes the blur, but moves are available only after a friend joins. The invite button disappears once the second seat is taken and does not return if a player temporarily disconnects.
- The creator is yellow; the second player is red. Yellow moves first. All portraits face the viewing player; the red player sees a rotated board.
- No registration, chat, directory, passwords, clocks or spectator connections. When both seats are occupied, a third player cannot sit at the board.
- Passwords and a public directory are a separate future stage. Room links do not contain private seat keys.
- The server issues a random seat key; the browser stores it separately for each room. The object stores only its SHA-256 hash. A WebSocket authenticates the seat with its first auth message; the key never appears in the URL.
- Reloading the same browser uses the same seat. A new tab with the same key replaces the old connection. Automatic seat recovery is impossible after browser data is deleted.
- The shared engine validates moves on the server. The client does not update the position optimistically. A monotonic revision rejects stale actions.
- Undo rolls back the initiator's own last move and every reply after it, with the opponent's consent. A new game also requires consent and preserves sides and the rules snapshot. A player may resign independently.
- The room and its current game remain on the server for up to 7 days without gameplay actions. Joining the second player and accepted actions extend the expiry; heartbeats do not. An alarm deletes the room and closes connections.
- Completed games and records interrupted by an agreed new game enter the participants' local archives. Server room history is only for synchronization/undo; there is no room training or analytics. Local and bot modes do not send moves to rooms. Separate voluntary submission of completed bot games is described in [../bot-reports.md](../bot-reports.md).

## Local verification

```sh
npm install
npm run dev
npm test
npm run test:rooms
```

Game: http://localhost:8080/. `npm run dev` starts the Node source server and local Wrangler on 8787. Node proxies `/api/rooms*` and WebSocket upgrades. If 8080 is already running separately, start only `npm run dev:rooms`.

`npm run test:rooms` requires a running local server. Using real WebSocket clients, it checks creation, joining, synchronization, turns, agreed undo, recovery, resignation, new games and the absence of keys in public snapshots.

To test with two browsers on one computer, use different profiles or origins: creator on `localhost:8080`, guest on `127.0.0.1:8080` with the same `room` in the URL. Two tabs on the same origin share a seat key and count as one player.

To test local play on another device on the same network, that device needs access to the computer's IP on 8080; replace `localhost` in the invitation with that IP. Production links use the current HTTPS domain and do not require this replacement.

## Publishing

Normal workflow: local verification → approval → push → existing Cloudflare Workers Build. `wrangler.jsonc` adds the Worker entrypoint, ROOMS binding and SQLite migration `game-rooms-v1` (`new_sqlite_classes`). Do not change the class name/tag of a published migration or use legacy KV storage on Free. Billing, DNS and the domain remain unchanged.

`wrangler deploy --dry-run` was run: the Worker bundles and GameRoom and ASSETS are recognized. This does not confirm an actual deployment to the account.
