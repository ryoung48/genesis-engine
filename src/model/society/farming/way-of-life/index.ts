import { MATH } from "@/model/shared/math/core"
import { FARMING_GROUND } from "@/model/society/farming/ground"
import { FARMING_LIVING } from "@/model/society/farming/living"
import type {
	AdvantageParams,
	ModeOfParams,
	WayOfLife,
	WayOfLifeField,
	WayOfLifeFieldParams,
	WayOfLifePeople,
	WayOfLifeShares,
} from "@/model/society/farming/types"
import type {
	PotentialParams,
	PreparedAtParams,
	PreparedPotential,
	ReaderParams,
	WayOfLifeReader,
} from "@/model/society/farming/way-of-life/types"

const ADVANTAGE_RAMP = { edge0: 1, edge1: 2 }

function advantage({ capacity, forage }: AdvantageParams): number {
	return MATH.smoothstep({
		...ADVANTAGE_RAMP,
		x: forage > 0 ? capacity / forage : ADVANTAGE_RAMP.edge1,
	})
}

function prepare({ farming, techLevel }: ReaderParams): PreparedPotential {
	const count = farming.settledYear.length
	const prepared = {
		farm: new Float64Array(count),
		herd: new Float64Array(count),
		capacity: new Float64Array(count),
	}
	const yieldFactor = FARMING_LIVING.yieldFactor({ techLevel })
	const terrace = FARMING_GROUND.terraceShare({ techLevel })
	for (let province = 0; province < count; province++) {
		const forage = farming.forageDensity[province]
		const potential = ({ fit, capacity }: PotentialParams) =>
			fit > 0
				? fit ** (1 / yieldFactor) *
					advantage({ capacity: capacity * yieldFactor, forage })
				: 0
		let farmPotential = potential({
			fit: farming.farmFit[province] + terrace * farming.terraceFit[province],
			capacity: farming.farmCapacity[province],
		})
		let herdPotential =
			farming.herdColonial[province] === 1
				? farming.herdCapacity[province] > forage
					? farming.herdFit[province]
					: 0
				: potential({
						fit: farming.herdFit[province],
						capacity: farming.herdCapacity[province],
					})
		const overflow = farmPotential + herdPotential
		if (overflow > 1) {
			farmPotential /= overflow
			herdPotential /= overflow
		}
		prepared.farm[province] = farmPotential
		prepared.herd[province] = herdPotential
		prepared.capacity[province] = FARMING_LIVING.farmDensity({
			capacity: farming.farmCapacity[province],
		})
	}
	return prepared
}

function landAt({
	farming,
	province,
	year,
	potential,
}: PreparedAtParams): WayOfLifeShares {
	if (farming.settledYear[province] > year)
		return { forage: 0, farm: 0, herd: 0 }
	const farmYears = year - farming.adoptionYear[province]
	const herdYears = year - farming.herdAdoptionYear[province]
	const farm =
		farmYears >= 0
			? potential.farm[province] *
				(farming.farmModern[province] === 1
					? FARMING_LIVING.colonialRamp({ years: farmYears })
					: FARMING_LIVING.expansion({ years: farmYears }))
			: 0
	const colonial = farming.herdColonial[province] === 1
	const herd =
		herdYears >= 0
			? potential.herd[province] *
				(colonial
					? FARMING_LIVING.colonialRamp({ years: herdYears })
					: FARMING_LIVING.expansion({ years: herdYears }))
			: 0
	return { forage: Math.max(0, 1 - farm - herd), farm, herd }
}

function densitiesAt({
	farming,
	province,
	year,
	potential,
}: PreparedAtParams): WayOfLifePeople {
	const forage = farming.forageDensity[province]
	return {
		forage,
		farm: (farming.farmModern[province] === 1
			? FARMING_LIVING.colonialDensity
			: FARMING_LIVING.density)({
			forage,
			capacity: potential.capacity[province],
			years: year - farming.adoptionYear[province],
		}),
		herd: (farming.herdColonial[province] === 1
			? FARMING_LIVING.colonialDensity
			: FARMING_LIVING.density)({
			forage,
			capacity: farming.herdCapacity[province],
			years: year - farming.herdAdoptionYear[province],
		}),
	}
}

function reader({ farming, techLevel }: ReaderParams): WayOfLifeReader {
	const potential = prepare({ farming, techLevel })
	return ({ province, year }) => {
		const at = { farming, province, year, potential }
		const land = landAt(at)
		const perPractice = densitiesAt(at)
		const forage = land.forage * perPractice.forage
		const farm = land.farm * perPractice.farm
		const herd = land.herd * perPractice.herd
		const density = forage + farm + herd
		if (!(density > 0)) return { forage: 0, farm: 0, herd: 0, density: 0 }
		return {
			forage: Math.fround(forage / density),
			farm: Math.fround(farm / density),
			herd: Math.fround(herd / density),
			density: Math.fround(density),
		}
	}
}

function wayOfLife({
	farming,
	graph,
	year,
	techLevel,
}: WayOfLifeFieldParams): WayOfLifeField {
	const read = reader({ farming, techLevel })
	const field: WayOfLifeField = {
		forage: new Float32Array(graph.count),
		farm: new Float32Array(graph.count),
		herd: new Float32Array(graph.count),
		density: new Float32Array(graph.count),
	}
	for (let province = 0; province < graph.count; province++) {
		if (graph.desolate[province]) continue
		const at = read({ province, year })
		field.forage[province] = at.forage
		field.farm[province] = at.farm
		field.herd[province] = at.herd
		field.density[province] = at.density
	}
	return field
}

// Most of a province's people forage: the test behind forager TL caps and the
// rule that foraging provinces hold no towns.
const FORAGER_MAJORITY = 0.5

function foraging({ field, province }: ModeOfParams): boolean {
	return field.forage[province] > FORAGER_MAJORITY
}

function modeOf({ field, province }: ModeOfParams): WayOfLife {
	const forage = field.forage[province]
	const farm = field.farm[province]
	const herd = field.herd[province]
	if (forage + farm + herd <= 0) return "uninhabited"
	if (farm >= forage && farm >= herd) return "farm"
	if (herd >= forage) return "herd"
	return "forage"
}

export const FARMING_WAY_OF_LIFE = {
	foraging,
	modeOf,
	wayOfLife,
	reader,
}
