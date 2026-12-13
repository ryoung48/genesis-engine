import type { SettlementTier } from "@/model/society/economy/settlement-tier/types"

// Static in every era: 1,000 is the MARKETS centre and road-endpoint threshold;
// 10,000 is de Vries (1984)'s city threshold; 100,000 is the large-city lists'
// threshold (Chandler 1987; Modelski 2003). Slot counts are the owner's.
const TIERS: readonly SettlementTier[] = [
	"village",
	"town",
	"city",
	"metropolis",
]
const MIN_URBAN_POPULATION: readonly number[] = [0, 1_000, 10_000, 100_000]
const SLOTS: readonly number[] = [0, 1, 3, 6]
const MAX_SLOTS = 6

function index(urbanPopulation: number): number {
	let tier = 0
	for (let i = 1; i < MIN_URBAN_POPULATION.length; i++)
		if (urbanPopulation >= MIN_URBAN_POPULATION[i]) tier = i
	return tier
}

function name(tierIndex: number): SettlementTier {
	return TIERS[tierIndex]
}

function slots(tierIndex: number): number {
	return SLOTS[tierIndex]
}

export const SETTLEMENT_TIER = { index, name, slots, maxSlots: MAX_SLOTS }
