interact.js 1.10.29 — https://interactjs.io/ — MIT (interact-LICENSE.txt).

interact-1.10.29.min.js is copied from the exact interactjs npm development
dependency, dist/interact.min.js, with its sourceMappingURL removed.
It is committed so the source server and static build need no CDN or extra
bundling step. When updating, keep package.json/package-lock.json, filename,
app.js import and this notice in sync; preserve the license notice.

Only input recognition comes from the library. piece-drag.js owns the preview,
legal-cell feedback, cancellation and drop; the shared game engine validates
the move. Board CSS disables selection/callout and reserves its 7:9 geometry
before any JavaScript has run.
