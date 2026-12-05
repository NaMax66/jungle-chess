# Voluntary bot game reports

**English** | [Русский](bot-reports.ru.md)

The bot game result dialog (win, loss or draw) includes “Share game.” The form offers an optional comment of up to 1,000 characters and explains what the developer will receive. Only the “Send to developer” button triggers a request. There is no background submission, automatic retry or submission of local/online games.

Comments are saved in a separate local list of up to 50 drafts/submission statuses. If the browser blocks localStorage, input remains in the open form, but persistence after closing it is not guaranteed. A failed network request can be retried. Success is shown only after the server responds. The game ID provides idempotency: the first accepted record and comment are retained; duplicates overwrite nothing.

## Data and storage

- POST `/api/bot-reports`: `{schemaVersion:1, record, comment}`.
- The server accepts only completed bot games: ID, dates, versioned rules, difficulty, weights and search versions (`negamax-1`), moves and result.
- Unknown fields are removed using an allowlist. The client does not send the full browser save, seat key, tokens, final position, names or device ID; the server also discards extra fields.
- Separate SQLite Durable Object `BotReports`, binding `BOT_REPORTS`, object `inbox-v1`. This storage is independent of `GameRoom`, does not expire after seven days and has no public listing or public links. MCTL is not connected.
- Limits: 100,000 bytes per HTTP body (including streams without Content-Length), 1,200 half-moves, 10 new records per IP per hour, 200 per day overall, 2,000 overall. Submissions stop when storage is full; records are not automatically deleted. Counters store an hourly hash of the address, not the IP itself; old counters are removed during submissions.
- The size cap is below the Durable Object KV value limit. See the [official Cloudflare limits](https://developers.cloudflare.com/durable-objects/platform/limits/).
- The structure and a known, unchanged rules version are checked. At submission time, the server does not verify that the entire game/result is plausible: these are unverified player examples. Replay moves through `replayRecord` before analysis; do not treat the submitted result as a reliable training label.

## Private export

GET `/api/bot-reports?after=0` returns up to 50 records with a monotonic `sequence` and a `next` cursor. It requires `Authorization: Bearer …`. No secret appears in public JS or URLs. If no secret is configured, reading is blocked (403); submission continues to work.

Before first reading published records, set the **Worker secret** `BOT_REPORTS_ADMIN_TOKEN` (a random value at least 32 characters long) in Cloudflare settings. This is a separate operational step: this work does not change production secrets or deploy the Worker directly. Local `.dev.vars` uses a separate value and is excluded from Git.

To export, set `BOT_REPORTS_ADMIN_TOKEN` in the process environment, then run `npm run export:reports`. The script reads pages and saves JSON in ignored `outputs/`. The default source is `https://jungle-chess.selfkit.org`; for a local check, set `BOT_REPORTS_ORIGIN=http://localhost:8080`. The script does not print the secret or comments and does not delete server records. Never pass the secret as a command-line argument, in a link or in the repository.

## Verification and publishing

`npm run dev` starts the source server on 8080 and the local Worker on 8787. `npm run test:reports` uses only localhost/127.0.0.1 and checks persistence, concurrent duplicates, format, a different Origin and private reads. When a local `BOT_REPORTS_ADMIN_TOKEN` is present in `.dev.vars`, it also checks export and cursor handling.

Additional checks: `npm test`, `npm run test:rooms`, `npm run build`, `wrangler deploy --dry-run`. The `bot-reports-v1` migration only adds a separate SQLite class; the existing room migration is preserved. Publishing uses the normal approved GitHub push → Cloudflare workflow, without a direct deploy.
