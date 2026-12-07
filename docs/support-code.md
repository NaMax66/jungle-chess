# Support diagnostic code

**English** | [Русский](support-code.ru.md)

Contact support is available in the footer and shared game controls. A player reviews the form and explicitly opens or copies an email to `support@selfkit.org`. There are no background uploads, new server endpoints or automatic sends.

## JC1 format

`JC1:` followed by unpadded Base64url of a gzip-compressed UTF-8 JSON object. Email blocks wrap the Base64url at 76 characters and end with `:JC1`. Whitespace in a code is ignored by the decoder. This is reversible encoding, not encryption or an authentication token.

Payload fields:

- `v`: format version, currently `1`.
- `t`: base Unix timestamp in milliseconds; event/error `dt` and error `lastDt` are relative to it.
- `environment`: allowlisted mode, theme, language, browser, viewport, build version/commit, startup status/stage/elapsed time and view/animation flags. While startup is incomplete, up to six local script basenames, response statuses and load durations are included; full resource URLs and query strings are excluded.
- `events`: up to 160 geometry and view events.
- `errors`: up to eight distinct JS errors with type, source location, repeat count and an optional allowlisted classification code (module load/export/syntax/runtime failure or startup timeout). Messages, stacks and rejected values are excluded.
- `omitted`: optional counts of omitted events and errors.

Full game state, room URLs and private seat credentials are never included. Reports stay in memory until reload or explicit clearing. Raw technical details are available in a collapsed section.

The browser precomputes compressed variants before enabling the email action, so opening the mail app remains a direct user click. The full percent-encoded `mailto` URL is limited to 2,000 characters as an application compatibility budget, not a universal mail-client guarantee. Variants remove movement samples first, then older view events and errors. The player's message and encoded gzip stream are never cut to fit the URL. When no variant fits, the link opens a blank addressed draft; the form asks the player to copy and paste the full request. Copying always retains the full bounded report.

If CompressionStream is unavailable or compression fails, the form still supports contacting support without diagnostics. If clipboard access fails, the complete request is shown as selectable text. No file attachment is needed.

## Local decoding

An independent classic startup script and end-of-body bootstrap keep support available when game modules fail to load. The eight-second watchdog starts without waiting for DOMContentLoaded. A support form opened during loading waits for completion or timeout before taking its report snapshot. An empty event list can therefore mean gameplay never started; resource statuses and startup stages are diagnostic clues, not proof of a particular browser or cache fault.

Requires the project's Node.js 22+ runtime. Save a received email body or code as a text file, then run:

```sh
node scripts/decode-support.mjs path/to/request.txt
```

The decoder also accepts stdin. Output is a readable JSON report with absolute timestamps restored. It works locally without network access. Input size and decompressed size are capped; invalid versions and corrupt gzip data are rejected. Do not commit received reports or paste their contents into shell command arguments.
