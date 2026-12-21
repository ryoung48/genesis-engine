import { CONDITIONS } from "@/model/starreach/conditions"
import type {
	CandidatesParams,
	FeatureTable,
	RollBodyFeaturesParams,
	RollFeaturesParams,
	StartCandidate,
	StartCandidateParams,
} from "@/model/starreach/generation/features/types"
import { SYSTEM_TEMPLATES } from "@/model/starreach/generation/systems"
import { TABLES } from "@/model/starreach/tables"

function rollBody({ contents, deposits, body, rng }: RollBodyFeaturesParams): string[] {
	const context = SYSTEM_TEMPLATES.contextOf({ contents, body })
	if (context.isStar || contents.bodies.noFeatures[body] === 1) return []
	context.deposits = [...deposits.deposits[body]!, ...deposits.blockers[body]!]
	context.freeDistricts = {
		city: deposits.districtSlots[body]!,
		generator: deposits.generatorCap[body]!,
		mining: deposits.miningCap[body]!,
		farming: deposits.farmingCap[body]!,
	}
	const rows = TABLES.worlds().features
	const max = TABLES.worlds().constants[0].featureMax
	while (context.features.length < max) {
		const index = rng.weightedIndex({
			length: rows.length,
			weightAt: (i) => Math.max(0, CONDITIONS.weight({ weight: rows[i]!.weight, context })),
		})
		const row = index < 0 ? undefined : rows[index]
		if (!row || row.isNull) break
		context.features.push(row.id)
	}
	return context.features
}

const CANDIDATES = new Map(TABLES.worlds().constants[0].candidates.map((row) => [row.modifier, row.feature]))

function candidatesOf({ contents, body }: CandidatesParams): string[] {
	const found: string[] = []
	for (const modifier of contents.systems.specialOps[body]?.modifiers ?? []) {
		const feature = CANDIDATES.get(modifier)
		if (feature) found.push(feature)
	}
	return found
}

function empty(): FeatureTable {
	return { features: [] }
}

const START_EXCLUDED_STARS: readonly string[] = ["black-hole", "neutron-star", "pulsar"] // events/game_start.txt:838-842
const START_BLOCKING_DEPOSIT = "nanites-deposit" // events/game_start.txt:851
const START_MIN_SIZE = 10 // planet_size > 9, events/game_start.txt:855
const START_MAX_SIZE = 30 // planet_size < 31, events/game_start.txt:856
const START_SKIP_WEIGHT = 100 // the empty random_list entry, events/game_start.txt:859
const START_CANDIDATES: readonly StartCandidate[] = [
	{ classes: ["barren", "barren-cold"], feature: "terraforming-candidate", weight: 1 }, // events/game_start.txt:845-869
	{ classes: ["frozen"], feature: "frozen-terraforming-candidate", weight: 1 }, // events/game_start.txt:874-896
	{ classes: ["toxic"], feature: "toxic-terraforming-candidate", weight: 15 }, // events/game_start.txt:902-928
]

function startCandidate({ contents, deposits, body, rng, held }: StartCandidateParams): string | null {
	const { bodies, systems } = contents
	const row = START_CANDIDATES.find((candidate) => candidate.classes.includes(bodies.classId[body]!))
	if (row === undefined || held.includes(row.feature)) return null
	const size = bodies.size[body]!
	if (size < START_MIN_SIZE || size > START_MAX_SIZE) return null
	if (START_EXCLUDED_STARS.includes(systems.starClass[bodies.system[body]!]!)) return null
	if (deposits.deposits[body]!.includes(START_BLOCKING_DEPOSIT) || (systems.specialOps[body]?.anomaly ?? "") !== "") return null
	return rng.random() * (START_SKIP_WEIGHT + row.weight) < row.weight ? row.feature : null
}

function roll({ contents, deposits, rng }: RollFeaturesParams): FeatureTable {
	const features: string[][] = []
	for (let body = 0; body < contents.bodies.count; body++) features.push(rollOne({ contents, deposits, body, rng }))
	for (let body = 0; body < contents.bodies.count; body++) {
		const feature = startCandidate({ contents, deposits, body, rng, held: features[body]! })
		if (feature !== null) features[body]!.push(feature)
	}
	return { features }
}

function rollOne({ contents, deposits, body, rng }: RollBodyFeaturesParams): string[] {
	return [...rollBody({ contents, deposits, body, rng }), ...candidatesOf({ contents, body })] // M50
}

export const PLANET_FEATURES = { roll, rollOne, empty }
