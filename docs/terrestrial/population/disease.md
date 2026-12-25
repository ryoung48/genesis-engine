# Disease

Scope: `:history`. Procedural worlds run province-level outbreaks of three diseases. They spread between provinces, remove population, and are recorded so any date can be replayed. The Disease overlay shows the outbreaks active at the selected date. Earth imports carry no outbreaks.

Person-level disease is not modeled; see [health and ageing](../people/health-and-ageing.md).

## Diseases

| Disease | Mean introduction interval (yr) | Duration (months) | Province mortality | Monthly transmission, adjacent | Monthly transmission, route | Immunity (yr) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Plague | 120 | 6 | 0.25 | 0.06 | 0.12 | 10 |
| Pox | 40 | 4 | 0.08 | 0.07 | 0.07 | 20 |
| Flux | 15 | 3 | 0.03 | 0.035 | 0.035 | 2 |

The values describe a Major outbreak.

- Plague: Benedictow (2004) gives about 5–6 months per town and 30–60% urban mortality; the province average is set below that range because rural provinces lose less. Alfani & Murphy (2017) show a given European city reinfected about every 10–15 years.
- Pox: Fenner et al. (1988) give a variola major case fatality of about 30% and an attack rate of 30–50% in unprotected populations, so about 0.10; the table uses 0.08. Survivors are protected for life, and births replenish susceptibles over about a generation.
- Flux: dysentery case fatality of 1–5% (Alfani & Murphy 2017). Protection is strain-specific, so immunity is short.
- Introduction intervals are model choices: plague a rare, large event, pox a few per century, flux routine. They are global, not per province.
- Transmission is set from the expected number of new provinces one infected province produces, `R ≈ 5 × (1 − (1 − transmission × tier)^months)` for about five neighbors. Plague is about 0.8, 1.5 and 2.4 for Minor, Major and Apocalyptic; pox about 0.6, 1.3 and 2.1; flux about 0.2, 0.5 and 0.9, so flux never spreads far. An earlier draft used 0.25, 0.15 and 0.10: every disease then had R above 1, flux's 2-year immunity let a wave re-infect behind itself, and a 500-year run recorded about 142,000 infections and ended at 4% of the no-disease population.
- Plague's route transmission is twice its adjacent value because the Black Death moved far faster by ship and trade corridor than overland (Benedictow 2004). The factor is a model choice. Pox and flux get no route bonus.

## Intensity tiers

Each introduction draws one tier. Every province infected from it keeps that tier. A tier multiplies the Major values above.

| Tier | Draw weight | Mortality × | Transmission × | Duration × | Peak severity |
| --- | ---: | ---: | ---: | ---: | ---: |
| Minor | 0.60 | 0.4 | 0.6 | 0.75 | 0.6 |
| Major | 0.30 | 1.0 | 1.0 | 1.0 | 0.8 |
| Apocalyptic | 0.10 | 1.6 | 1.4 | 1.25 | 1.0 |

Plague epidemics were heavy-tailed, with many local and mild outbreaks and a few pandemic ones (Alfani & Murphy 2017); Crusader Kings III uses the same Minor, Major and Apocalyptic split (Dev Diary 146, "It Started With a Cough..."). The weights and multipliers are model choices. Apocalyptic plague kills 0.25 × 1.6 = 0.40 of a province, inside Benedictow's urban range. The mean mortality multiplier is 0.70. Duration is the disease's months times the tier multiplier, rounded to whole months, at least 1.

## Introduction, spread and end

- Once a year, each disease is introduced with probability `1 − exp(−1/meanInterval)`. The origin province is drawn weighted by urban population among provinces that are not desolate, have residents, are not infected and are not immune.
- A monthly `DISEASE` event runs while any outbreak is active. Each infected province tries every adjacent province and the far end of every established route that touches it, sea routes included. A target is infected with probability `min(1, transmission × tier transmission)`, using the route value for route ends. If a target is reached both ways, the larger value is used once. A province infected this month starts spreading next month.
- Spread does not depend on the target's population density. Disease travels along contact, not crowding: epidemics crossed sparsely settled land in the Americas along trade and contact networks, often ahead of the Europeans who brought them (Crosby 1972). The only requirements are that the target is not desolate and has residents.
- Each month an infected province loses `1 − (1 − mortality × tier mortality)^(share)` of its rural and urban residents, where `share` is the part of the outbreak's duration the month covers. Over the whole outbreak the province loses exactly `mortality × tier mortality`. The loss goes through the same population setters as battle casualties, so census keyframes record it.
- When an outbreak ends, the province is immune to that disease for the disease's immunity years. A province hosts at most one outbreak of each disease, and can host several diseases at once.
- Routes are read from the routes the simulation holds, refreshed when a route batch finishes.

Disease draws use their own generator seeded `seed + 4177`, so they consume none of the engine's other randomness. A world with no outbreak is identical to one without the model, until population loss feeds back.

## Record and frame

Each infected province emits an `outbreak` note. The translator stores it as `OutbreakRecord { epidemicId, provinceId, diseaseId, tier, mortality, startMs, endMs }` in `record.events.outbreaks`, in start order. `mortality` is the effective value after the tier multiplier. `epidemicId` is shared by every province infected from the same introduction. `buildFrame` adds the fields below to `WorldFrame`, a `diseases` list (empty for Earth records) and an `epidemics` list of the epidemics shown at that date, each with its disease, tier and origin province:

| Field | Meaning |
| --- | --- |
| `provinceDisease` | Disease id of the active outbreak, −1 for none. With several, the highest effective mortality wins. |
| `provinceEpidemic` | Epidemic id of that outbreak, −1 for none. |
| `provinceDiseaseTier` | Tier index of that outbreak. |
| `provinceDiseaseProgress` | Elapsed share of that outbreak, 0 to 1. |
| `provinceDiseaseAftermath` | Fading mark after a severe outbreak, 0 to 1. |

The aftermath of an outbreak that ended with effective mortality of at least 0.10 starts at 1 and falls linearly to 0 over 5 years. It is 0 while any outbreak is active in the province. Flux at any tier and Pox below Apocalyptic never leave a mark; every Plague tier and Apocalyptic Pox do. The 0.10 threshold is where the loss reads as depopulation; the 5 years is a display choice, half the plague immunity so a mark never overlaps a repeat plague.

## Map overlay

Disease is a switch in the Demographics layer settings, off by default. Once on, it stays drawn over whichever map mode is open, on the globe, the flat map and map exports. It is offered when the frame has disease rows, which means procedural worlds with the detailed simulation. The look follows the epidemic map of Crusader Kings III.

- An infected province is tinted by disease: teal for plague, rose for pox, ochre for flux. Healthy land and sea keep the colours of the map mode.
- Severity is `peak × (0.2 + 0.8 × sin(π × progress))`, where `peak` comes from the tier. It builds up to the middle of the outbreak and fades as the province recovers. The tint covers 65% of the map below at severity 0 and 90% at severity 1, so a newly infected province is already visible.
- Severity also drives the blood: dark red seeps along the edges of an irregular cell pattern, thin where the outbreak is weak and closing over the cells where it is strong. Severity is smoothed between neighbouring regions and stops at the edge of the sick land. The pattern gets finer as the map is zoomed in.
- A thin orange outline surrounds each epidemic's land and thins out when the map is zoomed out.
- Each epidemic carries one curved name over its largest group of outbreaks; groups up to five regions apart count as one. The name joins the culture of the origin province at the selected date and the disease, such as "Varnic Plague", with "Great" in front for an Apocalyptic one.
- A province in aftermath blends toward dark grey by `0.3 × aftermath`. Even the faintest active outbreak is drawn more strongly than a fresh aftermath.
- Hover adds a row with the epidemic's name, tier and whole months left (for example "Varnic Plague · Major · 3 months left"), or "Depopulated by a recent outbreak" during aftermath.
- There is no legend.

## Limits

- No virgin-soil effect: a first-ever outbreak in a province is no deadlier than a repeat one.
- Armies do not carry disease.
- No person-level illness or per-province infection percentages.

## Code

`src/model/society/disease` (`DISEASE_CATALOG`: diseases, tiers, duration and mortality rules), `src/model/history/sim/engine/events/disease` (`DISEASE`: introductions, tick), `src/model/history/record/disease` (`OUTBREAK_FRAME`: frame fields), `src/ui/genesis/shared/disease-display` (`DISEASE_DISPLAY`: map tint, names and hover), `src/ui/genesis/renderer/disease-overlay` (`DISEASE_OVERLAY`: blood pattern; `DISEASE_LABELS`: curved names), `src/ui/genesis/renderer/genesis-scene/overlay-controllers/disease.ts` (outline and scene objects). Tests: `src/test/history-run/disease.smoke.test.ts`.
