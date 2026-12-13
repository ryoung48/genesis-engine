import type { EconomyTuning } from "@/model/society/economy/economy-tuning/types"

// plans/urban-manufactures.md DP5/DP6. Money is in ducats (1 ducat = 50 kg of
// silver, docs/terrestrial/population/output-and-taxation.md): a rural point of
// 1,000 people yields 1,000 × 300 g = 6 ducats a year at productivity 1, which
// fixes the FMG value-unit conversion at 6 ÷ 67.9. Categories are ordered food,
// utilities, construction, military, luxury. materialsShare: on average half a
// made good's value is its ingredients (each recipe scaled by its EU5 cost
// share), below the ~60-70% intermediate share of modern manufacturing (BEA)
// because crafts were labour-heavy. needShares: a person's
// needs cost these shares of a rural point's income at value prices of goods
// available at TL 3.15 (High Middle Ages); food is largest, as in Allen et al.
// (2011)'s bare-bones basket, and 0.4 keeps food supply near need.
// plans/simple-economy.md DP1, DP4 and DP5 give the five two-pass constants.
// madeWorkforceShare: the share of an urban workforce in made-good slots. The
// retired solver settled at 51-57% of urban workers on raw goods
// (urbanRawShare 0.568 and 0.509 on seeds 14963991 and 777), so 0.45 keeps the
// made-goods labour share at the solver's level and outputs stay comparable.
// priceExponent: price = value × clamp((demand ÷ supply)^k, 0.2, 5) with k =
// 1.5. Gregory King's law of grain prices (Davenant 1699) gives k = ln 1.3 ÷
// ln(1/0.9) = 2.49 for grain: a harvest defect of 1/10 raises the price by 3/10.
// Grain is a staple with inelastic demand and k is the inverse of the price
// elasticity of demand, so k = 2.5 is elasticity 0.4. Goods with close
// substitutes are nearer unit elasticity, k = 1. One rule covers all goods, so
// k = 1.5 (elasticity about 0.67) sits between them as a documented compromise,
// not a fitted value. minPriceShare 0.2 = 1 ÷ maxPriceShare 5, so the bounds
// are symmetric in log space: a glut lowers a price as far as an equal shortage
// raises it. The inherited 0.02 let 10% of market-goods sit at 2% of value.
// variety: goods are weighted by (value ÷ coverage)^-2.8 in the reference
// basket that prices need units, so cheap coverage dominates the reference cost.
// It is the retired solver's substitution exponent, kept so need units stay as
// they were. The assignment of need to goods does not use it: a cheap-first
// assignment pushed made goods below 0.2% of non-luxury demand, cut food needs
// met from 0.91 to 0.73 and doubled unsold output (2026-12-13).
// distanceElasticity θ = 1: a calibration motivated by the
// mean distance elasticity of about 0.9 in Disdier and Head (2008), "The
// Puzzling Persistence of the Distance Effect on Bilateral Trade"; there it is
// on kilometres, here on (1 + carriage cost ÷ value), which is flatter on short
// routes. allocationRounds: 8 residual rounds of the gravity allocation (Wilson
// 1970; Furness 1965 balancing), a calibration checked by the headroom left
// after the last round. reachMultiple: a source serves a sink only while path
// carriage is at most 4 × value, because prices are clamped at 5 × value, so a
// delivery costing more than value + 4 × value could never be paid for.
export const ECONOMY_TUNING: EconomyTuning = {
	workforceShare: 0.32,
	madeWorkforceShare: 0.45,
	ruralValuePerPoint: 6,
	ducatsPerFmgValue: 6 / 67.9,
	materialsShare: 0.5,
	urbanRawValuePerWorker: 18.75,
	urbanValuePerWorker: 28.125,
	minPriceShare: 0.2,
	maxPriceShare: 5,
	priceExponent: 1.5,
	variety: 2.8,
	distanceElasticity: 1,
	allocationRounds: 8,
	reachMultiple: 4,
	needShares: [0.4, 0.1, 0.08, 0.04, 0.06],
	needReferenceTechLevel: 3.15,
	needElasticity: [0.3, 1, 1, 1, 1],
	peoplePerPoint: 1_000,
}
