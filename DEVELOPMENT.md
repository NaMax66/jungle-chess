# Development guide

**English** | [Русский](DEVELOPMENT.ru.md) · [About the game](README.md)

## Local development

Spread two fingers to expand the board from normal view. Both touches must begin inside the board and remain within it; the distance must grow by at least 18% and 24 CSS pixels, starting at least 40 pixels apart. Pinch-in, rotation and gestures on an already expanded board do nothing. `public/board-expand-gesture.js` uses interact.js normalized touch events, including Safari fallback, independently of piece dragging. A second touch cancels a held piece, and trailing clicks are suppressed so the shortcut cannot commit a move. Collapse remains a button/Escape action.

One shared controls panel serves normal and expanded views. In normal view, a CSS container query measures the game column (`.game`), rather than the browser window: at 600 CSS pixels or less, the five game actions occupy the first row, with wide Expand and Support buttons below. This also covers a narrow board beside the introduction on iPad. Expanded view uses a side panel on larger screens and two rows below the board on portrait screens up to 600 pixels wide, including the music control. All controls share the same complete, thin border and interaction styling; New game retains its prominent dark background. Layout styles live in `public/board-view.css`.

Select pieces by clicking or drag them with a mouse, touch or pen. Dragging shows a floating piece and highlights the destination square; an unavailable square has a dashed outline. Releasing outside a legal destination leaves the position unchanged. On touchscreens, the piece copy is raised above the finger. The gesture is cancelled when the position, turn or board orientation changes, on focus loss, or on Escape. `public/piece-drag.js` uses the same move validation and execution path as clicking.

The lobby and all game modes have an RU / EN switch in the header. On the first visit, the primary browser language is used: Russian for `ru`, English for all others. A manual choice takes precedence and is stored separately from games (`jungle-chess-language`); switching languages reloads the presentation and restores the current position/seat through existing saves. `public/i18n.js`, `public/language.js` and `public/locales/en.js` translate only the interface, including animal and theme cards. Rules versions, records and Russian link-preview metadata remain unchanged. `?lang=en` / `?lang=ru` let you check a specific page's language.

**Contact support** is available in the footer of the lobby and all game modes; the shared game controls also have a **Support** button. The contact form prepares an email to `support@selfkit.org` with the player's message and a short diagnostic summary. Technical details start collapsed. The browser compresses the report into a JC1 code and inserts it into the email body; no file attachment is needed. Copying the full request is also available. Up to 160 gesture/view events and eight distinct JS errors stay in memory until reload. Repeated errors use counters; only error type and source location are stored, without messages, stacks, rejected values, room links, seat keys or saved games. The encoded mail link is capped at 2,000 characters; older movement samples are removed first, with omissions recorded in the code. If the message itself is too long, copy and paste the complete request. Format and local decoder: [docs/support-code.md](docs/support-code.md). Nothing is sent automatically.

Requires Node.js 22 or newer and `npm install`. Wrangler is a development dependency for local online rooms; no libraries have been added to the client.

```sh
npm install
npm run dev
npm test
npm run build
npm run preview
```

Development: http://localhost:8080. Set `PORT` to change the port. `dev` serves sources from `public/` and starts the local room Worker on 8787; `preview` serves the built `dist/` (run `npm run dev:rooms` separately for rooms).

Same-device play lives at `/local/` (`public/local/index.html`), with its own Russian link-preview metadata. The root `/` is the lobby with mode, rules and difficulty selection. Bot play lives at `/bot/`; invite-link online play at `/online/`. Cloudflare and the local server use the redirect rules in `public/_redirects`.

On iPad/iPhone, the expanded board stays inside the page to avoid the browser’s swipe-to-exit fullscreen gesture. Touch movement on the board blocks native scrolling; ordinary scrolling outside the board remains available. View changes cancel active drags and movement animations, and an animation timeout prevents a missing browser completion event from locking play.

The footer on every page shows the short Git commit and links to its full commit. `npm run build` stamps HTML, CSS/JS URLs, module imports and the bot Worker with the same build version. Local uncommitted changes add `-local`; the source server refreshes the stamp on page requests. Source archives without Git metadata can set `BUILD_COMMIT` to the full commit hash. Support codes include the loaded page version and commit.

A standalone classic `startup.js` captures startup errors before game modules load. If loading fails, a reload/support notice and an independent RU/EN support form remain available; compressed diagnostics do not depend on the engine or i18n module. Only bounded error metadata is retained. A classic end-of-body bootstrap catches dynamic import rejections explicitly; its eight-second watchdog starts before DOMContentLoaded. An early-opened support form waits for completion or timeout, then snapshots the updated result rather than sending an empty loading report. Diagnostics include the startup stage, elapsed time and up to six local JS resource basenames/statuses/durations, without URLs.

## GitHub → Cloudflare

Workflow: changes → local review at http://localhost:8080 → owner approval → checks → commit → push to `main`. Changes stay local until approved, avoiding a wait for Cloudflare publishing on every iteration. The owner configures the repository connection and domain. Direct deployment from the local environment is not used.

Configuration follows the existing `word-cards` and `gateway-worker` projects: Wrangler and Workers Static Assets. Same-device and bot modes need no server. Online rooms use a Worker and SQLite-backed Durable Objects on Workers Free, without an external database or secrets.

For **Cloudflare Workers Builds**:

| Setting | Value |
| --- | --- |
| Repository | `NaMax66/jungle-chess` |
| Branch | `main` |
| Root | `/` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Worker name | `jungle-chess` |
| Static files | `dist` (set in `wrangler.jsonc`) |
| Domain | `jungle-chess.selfkit.org` |

Alternative for **Cloudflare Pages**: the same build command, output directory `dist`, production branch `main`. No separate deploy command is needed. Connect the domain in the Cloudflare dashboard. Routes and an account ID are intentionally absent from the configuration.

GitHub Actions checks the engine and build; the owner-configured Cloudflare integration handles publishing.

Documentation: [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/).

## Structure and rules

The accepted details of our variant are documented in [RULES.md](RULES.md), including every land/water combination for rat captures. Future ideas are recorded in [IDEAS.md](IDEAS.md).

- `public/engine.js` — independent game engine.
- `public/app.js` — interface and game persistence in localStorage.
- `public/style.css` — responsive styling.
- `public/board-theme.css` — board palette and styling based on references.
- `public/terrain-art.js` — vector seals, rivers and water animation settings.
- `public/terrain-guide.js` — river, trap and den cards with shared game rules.
- `public/themes/` — separate theme modules with cultural descriptions and artwork. `html[data-board-theme="classic"]` associates the current design with the classic theme; unknown themes receive only general rules, without jade-seal descriptions. The navigation offers Classic and Winter themes.
- `public/piece-motion.js` — smooth moves, jumps, captures and undo; respects the system's reduced-motion setting.
- `public/board-view.js` and `public/board-view.css` — expanded board view with visible turn status and compact controls. On desktop, the panel is on the right; on narrow portrait screens, below. Return with “Collapse” or Escape.
- `public/music.js` — quiet background music enabled by a header button, with no autoplay or download before activation. Source, license and attribution requirements: [docs/music.md](docs/music.md).
- `test/engine.test.js` — rule checks.
- `scripts/build.mjs` — static asset build.
- `scripts/optimize-art.py` — WebP preparation from original PNGs (Python + Pillow): 128/256 pixels for pieces and the list, 768 pixels for cards. Generated variants are stored in the repository; builds do not require Pillow. Large portraits load only when a card opens.
- `server.mjs` — local server only; Cloudflare serves files itself.

Supported features include legal moves, captures, jumps, traps, dens, history, undo, board rotation, resignation and new games.

Rules: elephants and rats capture each other; rats attack across the shoreline in both directions; an opponent's trap takes effect first; lions and tigers jump in both directions; rats block jumps; wolves outrank dogs. New games draw after five repetitions or 100 half-moves without a capture; v1 saves retain threefold repetition. Local, bot and online modes are available.

## Bot, rules and local records

- `public/rulesets.js`: `battle@1` preserves the accepted rules; `classic-ymi@1` uses YMI differences in ranks and captures. In both, yellow starts and the existing win/draw conditions apply. A full rules snapshot is saved with each game; unknown versions are not interpreted as new rules.
- `public/bot-search.js`: negamax / alpha-beta with iterative deepening, evaluating material, advancement, mobility and threats. Easy / medium / hard limits: 2 / 4 / 6 half-moves, 1,800 / 14,000 / 60,000 nodes, 180 / 650 / 1,500 ms. Stops at the first limit reached, using the last fully completed depth. These are initial levels, not strength ratings.
- `public/bot-worker.js`, `public/bot-client.js`: a separate Web Worker, stale request cancellation, shared-engine validation of returned moves, and retry on error. The human plays yellow; undo returns to the position before the human's turn, including the bot's reply. Reloading on red's turn resumes the search.
- `public/bot/weights-v2.json`: current local weights (`baseline-2`), compatible with both v1/v2 rulesets. Published `weights-v1.json` is preserved. Format, ranges and ruleset compatibility are checked; a built-in fallback is available. Weights are fixed for each game. MCTL, training, remote latest.json and telemetry collection are not connected yet.
- `public/game-records.js`: a shared localStorage archive of up to 50 completed games and games interrupted by starting a new one; JSON export is available inside the move history, collapsed by default. JSON includes rules, engine/weights versions, moves and result. `replayRecord` replays and validates moves for a future improvement factory; a replay viewer has not yet been added.
- Continuations are stored separately: `jungle-chess-v1` for same-device play and `jungle-chess-bot-v1` for the bot. Old local saves without rules receive `battle@1`. Selecting different settings in the lobby prompts the player to start a new game rather than automatically erasing the current one.

New games use `battle@2` / `classic-ymi@2`: an automatic draw after the fifth occurrence of the same position with the same side to move. The initial position counts as the first occurrence. Old games and v1 archives retain a threshold of 3; migrating an old save without a ruleset explicitly selects `battle@1`. The limit of 100 half-moves without a capture is unchanged.

## Online with a friend

Create a room from the lobby, click “Invite a friend” and send the link. No registration is required; a free seat is taken automatically. The browser remembers the private seat key separately from the link. Moves synchronize through the server; reloading restores the role. Undo and new games require agreement; resignation is supported. Rooms expire after 7 days without activity. A room directory and passwords are not yet implemented.

Architecture, the verified Free plan, limits, local setup and publishing: [docs/network/cloudflare-rooms.md](docs/network/cloudflare-rooms.md). `npm run test:rooms` runs integration checks against the running local server. Server rooms are not used for bot training; ordinary local and bot games remain in the browser. A completed bot game can be explicitly sent to the developer from the result dialog with an optional comment. Separate storage, private export and `npm run test:reports`: [docs/bot-reports.md](docs/bot-reports.md). There is no automatic collection.

Winter theme assets and generation prompts: [docs/winter-theme.md](docs/winter-theme.md).
