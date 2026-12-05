# Jungle Chess: accepted rules for our variant

**English** | [Русский](RULES.ru.md)

## Rats, water and the shoreline

Status: accepted on October 29, 2026. Matches the current game engine.

**For a rat, water and land form one continuous playing area: the shoreline does not prevent either movement or capture.**

1. Only rats can enter water and remain on a water square.
2. A rat moves and captures one adjacent square vertically or horizontally. Diagonal attacks are not allowed.
3. Opposing rats can capture each other in any combination of land and water. The first to make a legal capture occupies the opponent's square.
4. A rat can leave the water by capturing an elephant on land.
5. Elephants and other animals cannot capture a rat in water: capturing requires occupying its square, and they cannot enter water.
6. On land, elephants and rats can capture each other. The effect of an opponent's trap applies before the rat's special elephant capture: a rat with strength 0 cannot capture a full-strength elephant.
7. Either player's rat in water blocks a lion or tiger jump if it is on the jump's path.

### Capture table

| Attacker | Target | Allowed |
| --- | --- | --- |
| Rat on land | Rat on land | Yes |
| Rat in water | Rat in water | Yes |
| Rat on land | Rat in water | Yes |
| Rat in water | Rat on land | Yes |
| Rat in water | Elephant on an adjacent land square | Yes |
| Rat on land | Elephant on an adjacent land square | Yes, subject to traps |
| Elephant on land | Rat on an adjacent land square | Yes, subject to traps |
| Any animal except a rat | Rat in water | No |

This table applies to opposing pieces and ordinary one-square captures. General strength and trap restrictions still apply.

### Relationship to other variants

This is a deliberate rule of our Jungle Chess variant (Russian name: «Битва зверей»). Under the [Yellow Mountain Imports rules](https://www.ymimports.com/pages/how-to-play-jungle), rats may fight when both are in water or both are on land; shoreline captures and attacking an elephant from water are prohibited. Our variant allows rats to make all these shoreline captures.

The [Leiden University description](https://liacs.leidenuniv.nl/~visjk/doushouqi/about.html) notes that different Dou Shou Qi variants exist. Further development follows the rules accepted here.

## Versioned rulesets (October 30, 2026)

The choice is fixed for the entire game and used by the shared engine for both human and bot players. The accepted rules above are `battle@1`, “Battle of Beasts.”

The second ruleset is `classic-ymi@1`, “Classic · YMI,” based on the [Yellow Mountain Imports variant](https://www.ymimports.com/pages/how-to-play-jungle): dog 4, wolf 3; elephants cannot capture full-strength rats; rats cannot capture across the shoreline. Rats can capture each other in water or on land when both are in the same environment. A rat on land can capture an elephant. Capturing a weakened enemy in your own trap remains allowed.

For both rulesets in the web app, yellow moves first, and the existing win conditions, threefold repetition and 100 half-moves without a capture are retained. These are explicit shared app conditions, not a claim that the YMI article specifies the same draws or first player.

New experiments receive a separate identifier/version in `public/rulesets.js`. Never change the mechanics of a published version: saves, archives and the bot must reproduce the original rules.

## Repetition: version 2 (October 30, 2026)

New games in both modes use `battle@2` / `classic-ymi@2`. An automatic draw occurs only on the **fifth occurrence of the same position with the same side to move**. The full arrangement of animals and the side to move count, rather than repetition of a single move. The first occurrence, including the initial position, is one of the five. Occurrences need not be consecutive. Winning by entering the den, capturing all pieces or leaving the opponent without legal moves takes priority. The limit of 100 half-moves without a capture is unchanged.

Version 1 and old saves without explicit rules retain the previous threshold of 3 for reproducibility. Start a new game to use a threshold of 5; an already declared draw is not automatically reversed.

No verified universal Dou Shou Qi federation regulations were found during the check. [Endgame Analysis of Dou Shou Qi, ICGA Journal (2014), page 121](https://liacs.leidenuniv.nl/~visjk/icga2014a.pdf) describes threefold repetition as a rule of some variants. The threshold of 5 is our app's chosen rule; we do not attribute it to a federation or the YMI variant.
