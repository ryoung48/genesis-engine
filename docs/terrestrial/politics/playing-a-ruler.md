# Playing a ruler

Scope: `:history`.

On a generated world, **Play a ruler** turns one realm's ruler over to the player. Earth imports replay stored history and cannot be played. Code: `src/model/history/sim/engine/play` (`PLAY`), `src/model/history/sim/engine/player` (`PLAYER`) and `src/ui/genesis/play`.

## What the simulation leaves to the player

`state.player` is null unless someone is playing, and the simulation then behaves as before. For the player's realms it no longer declares or presses wars, forms or drops alliances and vassalage, arranges marriages, raids, accepts submissions on their behalf, or makes negotiated and bought peaces. Battles, sieges, succession, rebellions, disease and the economy run as usual.

## Time

The clock advances a month at a time. Anything that happens to the player stops it: a war declared on them or ending, a new ruler, a new or lost liege, or a character event. Answering an event starts the clock again.

## Actions

The numbers below are game rules chosen for play. None is calibrated against history.

| Action | Rule |
| --- | --- |
| Declare war | Independent realms only, against a neighbor in reach with no treaty or truce |
| Offer peace | The war's usual negotiated terms; 50% plus the war score's size in percent |
| Propose marriage | The usual royal-marriage conditions; chance scales with attitude (Rival 0, Suspicious 0.2, Neutral 0.5, Friendly 0.8, Trusted 1) |
| Send gift | A quarter of a year's revenue; attitude up one step |
| Stir revolt | A quarter of a year's revenue; 50% to move a great vassal to rise |
| Murder ruler | Half a year's revenue; 30% to succeed |
| Renounce liege | A vassal breaks away and the liege goes to war |

A failed plot may be traced (revolt 30%, murder 50%), which makes the two realms rivals. Any proposal or plot against a realm can be repeated after a year.

## Character events

Each month has a 1 in 18 chance of an event: a choice that moves the treasury, a neighbor's attitude, or risks a great vassal rising. The same event does not come twice running.

## Family

The panel shows the living family from [people generated on demand](../people/overview.md). Family members do not yet act in the game.

## Dynasty

The player follows their dynasty. When their realm passes to another house they move to the largest realm their house still rules, and the game ends when it rules none.
