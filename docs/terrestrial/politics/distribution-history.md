# Nation size calibration

These reference profiles inform detailed-history nation placement.

## Measured targets

Country percentages are country-count shares. Sizes represent approximately 10,000 km² per generated province. Sum stored country area first, then round `max(1, floor(area / 10000 + 0.5))`; do not use EU4 province counts as generated sizes.

The early 3000 BCE profile uses country shares of 80%, 10%, 5%, 2% and 3% in the first five buckets. The 2000 BCE profile uses 60%, 25%, 8%, 4% and 3%. Their conditional means are 1, 2.5, 6, 12, 30, 55 and 101 equivalents. These distributions are design assumptions, not a census: they favor small states while allowing a few larger ones. [Seshat](https://www.seshat-db.com/sc/polity_territorys_all/?orderby=year_from&polity_id_x=32) lists Early Dynastic Mesopotamian territories between 1,200 and 20,200 km² and Egyptian territory of 267,000 km² in 2800–2701 BCE; [Heldring's review](https://www.nber.org/system/files/working_papers/w34370/w34370.pdf) gives a lower range for early Egypt. The 3% share is a modeling choice that can yield an Egypt-sized state among roughly 30 states; it is not a measured frequency. Actual early states could be far smaller than one generated province; the 10,000 km² floor limits their representation. Later pre-2 CE profiles retain their existing assumptions.

Source: `public/earth-data/earth-real-population-eu4.json` (`provinceAreasKm2` joined through `rawProvinceIds`) and `public/earth-history/events/provinces.json`. Exclude wasteland and REB/PIR/NAT/---. Checkpoint source dates are 2.1.1, 476.9.4, 1066.9.15, 1500.1.1, 1600.1.1, 1701.9.1, 1914.7.28 and 2025.1.1. Every subject, including a colony or chartered-company holding, is its own tag and is never added to its overlord (see [Colonies as separate tags](#colonies-as-separate-tags)); HRE members also remain separate. `python scripts/measure-eu4-size-rows.py` reproduces the rows. These are stored-data reference distributions, not a historical census. The one-province minimum distorts very small countries.

| Checkpoint | 1 | 2–4 | 5–9 | 10–24 | 25–49 | 50–100 | 101–ceiling |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2 — mature ancient | 15.0649% | 43.1169% | 24.4156% | 11.6883% | 3.3766% | 1.2987% | 1.0390% |
| 476 — fragmentation | 17.9028% | 41.1765% | 21.7391% | 9.9744% | 5.1151% | 2.3018% | 1.7903% |
| 1066 — medieval | 25.5898% | 32.6679% | 19.2377% | 15.2450% | 4.1742% | 1.6334% | 1.4519% |
| 1500 — early colonial | 28.7651% | 32.5301% | 16.2651% | 15.3614% | 3.7651% | 2.1084% | 1.2048% |
| 1600 — chartered companies | 27.7674% | 29.8311% | 17.4484% | 16.1351% | 5.0657% | 1.5009% | 2.2514% |
| 1701 — early modern | 27.7083% | 28.9583% | 19.1667% | 14.1667% | 5.2083% | 2.2917% | 2.5000% |
| 1914 — imperial | 22.2222% | 23.0769% | 9.8291% | 17.5214% | 6.4103% | 8.9744% | 11.9658% |
| 2025 — modern | 18.7500% | 15.3846% | 12.0192% | 16.3462% | 12.0192% | 12.5000% | 12.9808% |

Exact country-count numerators (in the same bucket order):

| Checkpoint | Total | 1 | 2–4 | 5–9 | 10–24 | 25–49 | 50–100 | 101+ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 2 | 385 | 58 | 166 | 94 | 45 | 13 | 5 | 4 |
| 476 | 391 | 70 | 161 | 85 | 39 | 20 | 9 | 7 |
| 1066 | 551 | 141 | 180 | 106 | 84 | 23 | 9 | 8 |
| 1500 | 664 | 191 | 216 | 108 | 102 | 25 | 14 | 8 |
| 1600 | 533 | 148 | 159 | 93 | 86 | 27 | 8 | 12 |
| 1701 | 480 | 133 | 139 | 92 | 68 | 25 | 11 | 12 |
| 1914 | 234 | 52 | 54 | 23 | 41 | 15 | 21 | 28 |
| 2025 | 208 | 39 | 32 | 25 | 34 | 25 | 26 | 27 |

Country shares alone cannot determine count or concentration. Use these measured conditional mean sizes for the same buckets:

| Checkpoint | 1 | 2–4 | 5–9 | 10–24 | 25–49 | 50–100 | 101–ceiling |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2 | 1.0000 | 2.7410 | 6.2234 | 14.0222 | 35.1538 | 58.0000 | 317.2500 |
| 476 | 1.0000 | 2.7950 | 6.3176 | 14.6923 | 32.2000 | 63.5556 | 190.5714 |
| 1066 | 1.0000 | 2.8111 | 6.4906 | 15.8214 | 35.2609 | 65.1111 | 162.5000 |
| 1500 | 1.0000 | 2.6667 | 6.6204 | 15.8137 | 32.6400 | 72.7857 | 197.1250 |
| 1600 | 1.0000 | 2.6792 | 6.3763 | 15.0000 | 34.1111 | 65.5000 | 275.3333 |
| 1701 | 1.0000 | 2.6547 | 6.4130 | 14.7059 | 34.0000 | 70.6364 | 374.4167 |
| 1914 | 1.0000 | 2.5926 | 6.3043 | 15.4634 | 35.7333 | 68.7143 | 347.9643 |
| 2025 | 1.0000 | 2.5312 | 6.4000 | 15.4706 | 35.8400 | 71.2692 | 349.5185 |


Means have four decimal places; weights use the exact count ratios. AD 2's reference mean is 3745/385 provinces, within the precision of the stored conditional means. Interpolate shares and means linearly by year. Never interpolate ceilings or extrapolate beyond 2025.


## Colonies as separate tags

The source events give a colony its overlord's tag. `scripts/earth_history_colonies.py` retags those provinces in the stored owner and controller events from 1402 on, one `co_` tag per colonial government or chartered company, and records each as a colony dependency of the overlord. Which provinces are held does not change. A full rebuild applies it; running the script directly applies it to the committed events.

- **Split:** viceroyalties and captaincies, the British North American and Australian colonies, the East India Company presidencies (British India from 1858), the Dutch East India Company (one tag for all its holdings, which Batavia governed; its former Cape, Ceylon and Indian lands become crown colonies from its end in 1799), the Dutch West India Company colonies (one tag each), the Hudson's Bay and Russian-American Companies, African and Pacific colonies, mandates, the occupied East Indies (1942–1945), and the overseas holdings of Venice and Genoa in Candia, Cyprus, Negroponte, Corsica and Lesbos.
- **Left with the overlord:** contiguous empires, other land inside Europe, the Atlantic islands and North African garrison towns of Spain and Portugal, Alaska and Hawaii from statehood, French overseas departments from 1946, and Japan's and New Zealand's own islands. Dominions and Indian princely states already had their own tags.
- **Government:** a colony has one of two reforms, `chartered_company` or `colonial_nation`; crown colonies, viceroyalties, proprietary and charter colonies, former protectorates and mandates are all colonial nations. Chartered companies are republics, and colonial nations take the overlord's regime at that date. A company taken over by the state changes reform on that date. The original `EIC` and `VOC` tags use `chartered_company` too. `scripts/earth_history_colony_governments.py` holds the company and protectorate periods.
- **Subject type:** the overlord tie is a `protectorate` subject during a protectorate period (including the Anglo-Egyptian Sudan) and a `colony` subject otherwise. Protectorate is only a subject type, never a government.
- **Accuracy:** boundaries, company and protectorate periods and dates come from general historical knowledge, assigned by EU4 province, area or region. They are approximate and were not checked against a source colony by colony.

## Numerical projection

For each bucket use a bounded law proportional to `size^(-alpha)`. Clamp requested means to truncated support. Endpoint means require point masses. For interior means begin with [-64,64], double endpoints until bracketed, then bisect for at most 64 iterations to absolute mean error at most 0.0001 province. Evaluate log weights relative to the favored endpoint. If bisection cannot meet tolerance, mix the bracketing PMFs to preserve the specified first moment; numerical fallbacks and clamping are reported.

Project the available state-held area before placement without RNG. Clip support by the lesser of component capacity and the period ceiling, discard unsupported bucket weights, and normalize the rest. Let `mu` be the fitted mean; select the nearest feasible integer count to `capacity/mu`, ties toward the smaller count. Midpoint quantiles produce immutable country ordinals. Balance total mass by single-province moves; each move minimizes the next objective, ties toward the smaller old size and then the lowest ordinal.

The objective sums three equally weighted squared errors: bucket country counts, bucket province masses and exact-size counts. Each term divides by its expected count/mass plus 1, a one-observation regularizer. This is a deterministic greedy projection, not a global optimum. Placement can deviate from the resulting target because provinces are indivisible and geography constrains growth.
