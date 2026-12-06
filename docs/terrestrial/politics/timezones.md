# Timezones

The timezone map gives every land province a UTC offset in minutes from its nation, and every ocean region a nominal 15° band. Hover shows the offset as `UTC+5:30`, and the swatch matches the map colour under the cursor.

Code lives in `src/model/society/timezone`: `assignment` picks offsets, `palette` picks colours, and the `TIMEZONE` namespace is the entry point. Offsets are computed once per world and cached on its `nations` object.

## Availability

The Timezones map mode only appears when the world's leading tech level, the "Tech level" generation parameter (`targetTechLevel`), is at least 5 ("Industrial Revolution" on the descriptor scale). Standard time answers railways and the telegraph: British railways kept London time from the 1840s, North American railroads adopted four zones in 1883, and the International Meridian Conference met in 1884. Before that, towns keep local solar time. If the mode is active when a world below TL 5 is shown, the map returns to Political.

## Rules

Offsets lean east of solar time, as real governments choose later sunsets. Every longitude below becomes a whole-hour offset as `floor(lon / 15 + 0.4 + 0.5)`, and the eastward bias is 0.4 h.

- **Nation centre.** The area-weighted mean position of its provinces, so it is correct across ±180°. A nation's span is twice the largest longitude gap between a province and its centre.
- **Single zone by default.** A nation spanning 45° (three solar zones) or less uses one zone for all its provinces.
- **Wide nations split.** A nation spanning more than 45° splits by province, except 15% that stay single, a seeded draw per nation. China is the one real exception among about seven such nations. A split province takes its own centroid longitude, so borders follow province lines.
- **Capital anchor.** A split province within 7.5° of the capital's centroid, or above 70° latitude, takes the capital's zone.
- **Half-hour zones.** A single-zone nation whose biased centre is within 0.1 h of a zone midpoint takes the half-hour zone 40% of the time, about 8% of nations. They are drawn as a stripe over the whole nation, the colours of the two neighbouring hours alternating every 1.5° of longitude plus latitude. That is more than three times the default region spacing (about 0.45° at 204000 points).
- **Neighbour tie-break.** A single-zone nation whose biased centre is within 0.15 h of a midpoint, and which did not take a half hour, follows the offset most common among the provinces it borders, between its two candidate hours. Ties keep its own value. This is one pass over the unaligned offsets.
- **Colonies.** A colony uses its own longitude. The overlord is never read.
- **Ocean.** `floor(lon / 15 + 0.5)` hours with no bias, clamped to ±12.
- **Colours.** Four colours cycle by hour, so adjacent hours differ. Land is the saturated, darker variant of the water colours.

The seeded draws use the world seed, so a given world always gets the same zones.

## Calibration

The eastward bias is the mean of real standard offset minus solar offset over this table. Each row is an approximate country centroid longitude and its standard offset, to be checked against the [IANA time zone database](https://www.iana.org/time-zones) and [Natural Earth](https://www.naturalearthdata.com/) when extended.

| Country | Lon | UTC |
|---|---|---|
| France | 2.5 | +1 |
| Spain | -3.6 | +1 |
| Germany | 10.4 | +1 |
| United Kingdom | -2 | 0 |
| Poland | 19 | +1 |
| Italy | 12.6 | +1 |
| Portugal | -8 | 0 |
| China | 103.8 | +8 |
| India | 78.9 | +5.5 |
| Japan | 138 | +9 |
| Iran | 53.7 | +3.5 |
| Argentina | -64 | -3 |
| Nigeria | 8.1 | +1 |
| Egypt | 30 | +2 |
| Turkey | 35 | +3 |
| Saudi Arabia | 45 | +3 |
| Thailand | 100.9 | +7 |
| Vietnam | 108 | +7 |
| Kenya | 37.9 | +3 |
| Chile | -71 | -4 |
| Myanmar | 96 | +6.5 |

The mean residual is about 0.37 h, rounded to 0.4. `src/test/society/timezone.smoke.test.ts` checks that the model beats plain nearest-15° rounding on this table.

## Not modelled

Quarter-hour zones, exclaves that take a neighbour's zone, zones before standard time, and graph-colouring of adjacent zones. Earth imports use the same rules, not real zones.
