# Discovery coverage

The reference is the local Stellaris 4.6.2 installation. [Conditional reward tables](discovery-rewards.md) describe the source graph. The runtime implements a subset.

| Source | Starreach behavior |
| --- | --- |
| common/anomalies | 327 categories and 406 weighted success entries. 373 entries contain compiled operations. Empty entries include unresolved effects. Generic extraction retains a base or weight modifiers for 140 categories before expansion overrides. Script-only categories do not need a random weight. |
| common/archaeological_site_types | 108 of 124 definitions contribute 408 of 478 chapters. The 40 survey and 68 scripted definitions form separate pools. Astral Planes, Cosmic Storms and Force of Will remain excluded from these pools. |
| common/defines/00_defines.txt | Anomaly chance and increment, signed scientist gap, dig phase length, dice and completion XP. |
| events/ancient_relics_site_spawn_event.txt | Site selection uses relative weights. The recent-find penalty is applied once. |
| common/scripted_effects/archaeology_event_effects.txt | Standard clue and XP thresholds and artifact reward bundles. Special failed-roll incidents remain incomplete. |

## What the numbers mean

The events-1 whole-galaxy test observed 703 anomalies over 10,452 bodies and 21 sites. This single seeded sweep queues discoveries before resolving rewards. It does not estimate the live probability after claims, eligibility and scientist bonuses. Timing tests cover the signed gap table and modified work. The first-surveyor ledger is global by design. No paired save replay has established identical spawn or payout distributions.

## Limits

- Automated regular empires intentionally receive human eligibility. Unsupported gates may exclude categories, and some nested conditions and weighted branches are approximated.
- Generated chapters preserve mechanical dependencies and limited finales. Matching a previous difficulty value to a range approximates conditional transitions. Special access restrictions, delayed callbacks, failed-roll incidents and scripted interruptions are incomplete.
- Supported operations include resources, research, artifacts, deposits, modifiers, experience, specimens, relics, sites, projects, flags and selected ship and planet changes. Some projects and effects lack a matching runtime definition. The two special salvage rewards use existing battleship and cruiser designs. Exact damage, repairs and unique loadouts are absent.
- Receipts include base work XP and operations reported by the effect handler. Other systems may apply bonuses or downstream effects separately. An XP-only line does not prove the source award is empty.
