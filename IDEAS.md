# Ideas for Jungle Chess

**English** | [Русский](IDEAS.ru.md)

## Multiple visual styles

Status: a future idea, not implemented yet.

Let players choose the visual style:

- **Classic** — Chinese printed graphics, paper, ink, characters and traditional pieces; based on photographs of the physical game.
- **Wild / natural** — natural materials and jungle motifs: wood, stone, vegetation and water.

Themes change the appearance while keeping the same rules and game mechanics. Details and the theme selection method remain to be discussed.

## Unlocking styles through achievements

Status: a future idea, not implemented yet.

New styles unlock as rewards for effort in the game. For example, unlocking the next style could require playing three games or winning three games in the classic style.

These are alternative examples, not a final rule. Decide later how to track progress for players sharing one device and which conditions each style should use. Rewards provide only new visuals and do not affect piece strength or rules.

## Animal cards on tap

Status: cards in the animal list are implemented — portrait, strength, gameplay features, historical notes and sources; some cards include museum illustrations. On phones, the portrait spans the full width above the text; on desktop, it sits to the left. Opening a card directly from the board remains an idea.

Tapping an animal should open its card with:

- Gameplay features and abilities: strength, movement, captures, water, jumps and trap interactions; clear examples for the chosen rules version.
- Historical background: the animal's role in the game and Chinese culture, symbolism and the origins of its depiction.
- Photographs and illustrations with captions, original-source links and credits.
- Links to verified sources for further reading.

Discuss how to open a card from the board while keeping ordinary taps convenient for selecting pieces and making moves. One option is a separate information button after selecting a piece, or tapping the animal in the strength list.

## Switching rules variants

Status: “Battle of Beasts” and “Classic · YMI” are implemented, with the choice fixed for each game. The original idea follows; new experimental variants remain future work.

Add a rules variant choice before starting a game:

- **“Battle of Beasts”** — our accepted rules in `RULES.md`, including rat attacks across the shoreline and capturing elephants from water.
- **Yellow Mountain Imports rules** — a separate reference set for comparison: [original rules](https://www.ymimports.com/pages/how-to-play-jungle).

Dou Shou Qi has different variants, so name the specific source for the reference set. Before implementation, check all differences, including elephant/rat interactions and wolf/dog strength order, rather than water alone.

Show the chosen variant and its differences, and save it with the game. The choice applies to a new game; online players must share the same rules.

## Bot development and an improvement factory

Decision of October 30, 2026: the current client-side bot is satisfactory. For now, just play and save games locally. Further strength improvements, training and server infrastructure are deferred; the following are ideas, not current tasks.

Already available: three difficulty levels, Web Worker search, rules and weights fixed per game. The current game is saved automatically; a local archive of up to 50 completed/interrupted games and JSON export are available in move history. Since October 31, players can voluntarily send a completed bot game with a comment from the result dialog to separate Cloudflare storage; there is no automatic submission. See [docs/bot-reports.md](docs/bot-reports.md).

Future possibilities:

- **Strength evaluation and difficulty tuning.** A set of test positions: den defense, exchanges, traps, rivers and jumps. Compare versions in bot-versus-bot matches, test looping and phone performance. Reproducible games with a fixed seed for error analysis.
- **An mctl factory.** A separate process generates games, tunes evaluation weights and compares a candidate with the current version. Publish only verified improvements and provide rollback. The factory need not run continuously.
- **Versioned JSON settings.** Check a `latest.json` pointer when starting a new game using Cache-Control/ETag; cache immutable versioned weight files for a long time. Publish weights first, then the pointer. Weights do not change mid-game; keep built-in and last-known-working versions.
- **Rules compatibility.** Test and improve settings separately for each rules identifier and version. The shared engine determines move legality for both human play and bot search.
- **Analysis of submitted games.** Basic voluntary submission of completed bot games is implemented. Later, add marking of a specific erroneous move, search depth/time diagnostics and an in-game bug report button. Automatic collection and training remain separate tasks.
- **Bot generations.** The MCTL factory prepares a candidate roughly once per day but publishes only after den-defense checks, rule checks and matches against the main bot. Offer the main bot and up to three experimental opponents; bot version and difficulty are selected separately. The chosen version is fixed per game; old artifacts remain necessary to reproduce records even after removal from the visible list.
- **Teacher analysis of games.** Do not automatically treat player moves as correct: strong search evaluates positions and alternatives, including mistakes in lost games.
- **Distillation.** Long searches or an existing strong engine create training evaluations; a small network learns to evaluate positions or choose promising continuations. Training runs outside the browser, and client-side search uses the result; the engine still validates legal moves. Check strength and speed before release, and evaluate again after rules changes.
- **An existing engine for comparison.** Consider MistyJungle as a teacher or test opponent. Check its rules and usage terms before integration. Heavy neural-network/GPU self-play is a separate experiment after assessing resources.
- **Replay viewing.** Add convenient move-by-move playback of archived games and import of validated JSON records. The format and programmatic replay validation are already prepared.

## Public online rooms

Status: after the basic invite-link room mode.

Add a directory of rooms waiting for a second player to the lobby. Directory visibility and passwords are independent settings: invite-only or public, with or without a password. Default to invite-only creation without a password. Do not require registration. Until this stage, rooms are not listed in a directory. Discuss names/avatars and preset reactions instead of free-form chat later as well.
