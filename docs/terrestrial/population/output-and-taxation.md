# Economic output, taxation and state maintenance

Scope: `:history`.

Population and tech level determine gross output. Realm extraction and administrative costs determine civilian surplus, which supplies the [military budget](../politics/armies-and-wars.md). See [population and development](growth-cities-and-tech.md) for those inputs.

Code: `src/model/history/sim/engine/economy`.

## Economic output and treasury income

The current economy calculates each province's **annual gross output** from its total population, its own tech level (TL) and the mean price of its [trade goods](../economy/goods.md#income):

`province output = (rural population + urban population) × 300 g × productivity(TL) × mean price of its goods × K`

K is one number for the whole world. It is set so that the world's total output equals the sum of `population × 300 g × productivity(TL)`: goods move income between provinces and never add any. `ECONOMY.refreshGoods` recomputes K and the prices at the start and at every census, since people move and prices follow the world's leading tech level.

300 g of silver per person per year is a design value, the middle of the earlier 150–700 g development range. The calculation uses the fixed conversion of **1 ducat = 50,000 g of silver**, so 300 g is 0.006 ducats. Productivity is the leader ratio from the [TL tables](growth-cities-and-tech.md#tables): 1 up to TL 4.1, 1.79 at 5.0, 4.3 at 6.1, 6.5 at 7.0, 8.6 at 7.15 and 23.7 at 7.8, interpolated. Development no longer scales output; it only distributes TL between provinces. Rural and urban residents weigh the same, and province area does not enter the formula.

The treasury does not collect all gross output. The model sums output across the provinces of a sovereign's internal realm, then applies the extraction rate read at the **capital province's TL**, never an average over the realm: 0.015 at TL 0, 0.05 at 2.5, 0.02 at 3.15, 0.03 at 4.1, 0.10 at 5.0, 0.13 at 6.1, 0.30 at 7.0 and 0.34 at 7.8 (the full table is in [growth, cities and tech level](growth-cities-and-tech.md#tables), sources in its appendix). Every government collects the full extraction rate. The result is the realm's annual tax revenue. State maintenance sums 35% of each province's revenue with a distance-from-capital multiplier. The remainder is civilian surplus before integrated levy and regular maintenance and other treasury changes.

For example, 100,000 residents at TL 4.1 produce `100,000 × 0.006 × 1 = 600` ducats of gross annual output if their goods' mean price is the world average, and 720 if it is a fifth above. On 600, with a capital at TL 4.1, it collects `600 × 3% = 18` ducats in taxes; at the capital, state maintenance is 6.3 ducats, leaving 11.7 before army costs. Province TL controls that province's productivity, while the capital's TL controls the extraction rate.

## State maintenance

Every government collects provincial output times the realm's TL-based extraction rate. Administration costs 35% of each province's collected revenue multiplied by `1 + 0.15 × (travel days / 30)^0.7`. Travel days are great-circle distance from the capital divided by `30 km/day × mobility`, where mobility is read at the capital's TL: 1 through TL 5.0 and 9 from TL 6.1 (rail; see the [TL tables](growth-cities-and-tech.md#tables)). At TL 6.1 the distance surcharge is about a fifth of its walking-pace value. Civilian surplus is revenue less state maintenance.

Army upkeep, fiscal exhaustion, one-off expenses and cash leakage are described in [army budgets](../politics/armies-and-wars.md#state-maintenance-and-treasury). Coronation prices belong to [government and succession](../politics/government-and-succession.md#coronation).
