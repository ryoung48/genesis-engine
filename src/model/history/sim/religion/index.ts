import { GRAPH_PARTITION } from "@/model/history/sim/graph-partition"
import type {
	AssignReligionTypesParams,
	ComputeReligionFamiliesParams,
	ComputeReligionsParams,
	DrawTypeParams,
	TypeWeightsParams,
} from "@/model/history/sim/religion/types"
import { MATH } from "@/model/shared/math/core"
import { WEIGHTED_SAMPLING } from "@/model/shared/random/weighted-sampling"
import type { GenesisPartition } from "@/model/society/types"

const religionTypeNames = [
	"Animistic",
	"Polytheistic",
	"Dualistic",
	"Monotheistic",
	"Non-theistic",
] as const

const religionTypeColors: readonly (readonly [number, number, number])[] = [
	[0.401, 0.839, 0.401], // 0: animistic
	[1.0, 0.691, 0.42], // 1: polytheistic
	[0.336, 0.732, 0.864], // 2: dualistic
	[0.478, 0.61, 0.782], // 3: monotheistic
	[0.908, 0.848, 0.652], // 4: non-theistic
]

const TYPE_WEIGHT_LEVELS = [0.5, 1, 1.5, 2, 3, 4, 5, 7.8]

const TYPE_WEIGHTS = [
	[60, 34, 1, 4, 1],
	[35, 52, 2, 9, 2],
	[22, 55, 3, 16, 4],
	[14, 52, 4, 23, 7],
	[8, 33, 4, 42, 13],
	[5, 21, 4, 49, 21],
	[0, 17, 3, 46, 34],
	[0, 8, 2, 45, 45],
]

function typeWeights({ techLevel }: TypeWeightsParams): number[] {
	return TYPE_WEIGHTS[0].map((_, type) =>
		MATH.piecewise({
			domain: TYPE_WEIGHT_LEVELS,
			range: TYPE_WEIGHTS.map((row) => row[type]),
			x: techLevel,
		}),
	)
}

function drawType({ techLevel, unit }: DrawTypeParams): number {
	return WEIGHTED_SAMPLING.pick({
		weights: Number.isFinite(techLevel)
			? typeWeights({ techLevel })
			: TYPE_WEIGHTS[0],
		roll: unit,
	})
}

const CULTURES_PER_RELIGION = 6
const RELIGIONS_PER_FAMILY = 3
const ANIMISTIC = religionTypeNames.indexOf("Animistic")

function computeReligions({
	cultures,
	seed,
}: ComputeReligionsParams): GenesisPartition {
	const active = new Uint8Array(cultures.count)
	let activeCount = 0
	for (let i = 0; i < cultures.count; i++) {
		if (cultures.size[i] > 0) {
			active[i] = 1
			activeCount++
		}
	}
	// Border-bleed stripes are computed at province level (not here, over the
	// culture graph) once religionTypes is known -- see derive-province-society,
	// which has provinces.adjOffset/adjList available. Blending over this
	// culture-graph partition would bleed entire culture regions into a
	// neighboring religion instead of just the border provinces.
	return GRAPH_PARTITION.computeGraphPartition({
		nodeCount: cultures.count,
		adjOffset: cultures.adjOffset,
		adjList: cultures.adjList,
		active,
		targetCount: Math.max(1, Math.floor(activeCount / CULTURES_PER_RELIGION)),
		seed: seed + 4104,
	})
}

function computeReligionFamilies({
	religions,
	seed,
}: ComputeReligionFamiliesParams): GenesisPartition {
	const active = new Uint8Array(religions.count)
	let activeCount = 0
	for (let religion = 0; religion < religions.count; religion++) {
		if (religions.size[religion] > 0) {
			active[religion] = 1
			activeCount++
		}
	}
	return GRAPH_PARTITION.computeGraphPartition({
		nodeCount: religions.count,
		adjOffset: religions.adjOffset,
		adjList: religions.adjList,
		active,
		targetCount: Math.max(1, Math.floor(activeCount / RELIGIONS_PER_FAMILY)),
		seed: seed + 6281,
	})
}

function assignReligionTypes(params: AssignReligionTypesParams): Uint8Array {
	const {
		religionFamilies,
		familySourceProvinces,
		provincePopulation,
		agrarianShare,
		provinceTechLevel,
		seed,
	} = params
	const familyTypes = Uint8Array.from(
		familySourceProvinces,
		(source, family) => {
			if (
				(provincePopulation?.[source] ?? 0) > 0 &&
				(agrarianShare?.[source] ?? 0.5) < 0.5
			)
				return ANIMISTIC
			let familySeed = ((seed + 9337) ^ (family * 2654435761)) >>> 0
			familySeed ^= familySeed >>> 16
			familySeed = Math.imul(familySeed, 0x45d9f3b)
			familySeed ^= familySeed >>> 16
			return drawType({
				techLevel: provinceTechLevel?.[source] ?? Number.NaN,
				unit: (familySeed >>> 0) / 0x100000000,
			})
		},
	)

	return Uint8Array.from(
		religionFamilies,
		(family) => familyTypes[family] ?? ANIMISTIC,
	)
}

export const RELIGION = {
	religionTypeNames,
	religionTypeColors,
	computeReligions,
	computeReligionFamilies,
	assignReligionTypes,
	drawType,
	typeWeights,
}
