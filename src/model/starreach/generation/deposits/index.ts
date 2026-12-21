import { CONDITIONS } from "@/model/starreach/conditions"
import type { PlanetContext } from "@/model/starreach/conditions/types"
import type {
	ApplyParams,
	BodyDeposits,
	ColonizableRollParams,
	DepositCandidate,
	DepositTable,
	DrawParams,
	OrbitalRollParams,
	RollBodyParams,
	RollIntoParams,
	RollDepositsParams,
	RollState,
	AddCityParams,
	AddDepositParams,
	ClearDepositsParams, // M32
	SwapParams,
	SlotsParams,
	BaseSlotsParams,
} from "@/model/starreach/generation/deposits/types"
import { STARTING_DEPOSITS } from "@/model/starreach/generation/deposits/starting"
import { SYSTEM_TEMPLATES } from "@/model/starreach/generation/systems"
import { TABLES } from "@/model/starreach/tables"

const ECONOMY = TABLES.economy().constants[0]
const HOMEWORLD_RURAL_CAPS: Record<string, number> = { generator: 3, mining: 4, farming: 4 }

type Pools = {
	districts: DepositCandidate[]
	blockers: DepositCandidate[]
	nullRow: DepositCandidate
	orbital: DepositCandidate[]
}

const BLOCKER_CAP_ADD = new Map<string, number>(TABLES.blockers().blockers.map((blocker) => [blocker.id, blocker.districtCapAdd]))

let poolCache: Pools | null = null

function pools(): Pools {
	if (poolCache) return poolCache
	const table = TABLES.deposits()
	const districts: DepositCandidate[] = []
	const orbital: DepositCandidate[] = []
	let nullRow: DepositCandidate | null = null
	for (const deposit of table.deposits) {
		const candidate: DepositCandidate = {
			id: deposit.id,
			weight: deposit.weight,
			potential: deposit.potential,
			category: deposit.category,
			blocker: false,
			nullRow: deposit.kind === "null",
			cityCapAdd: 0,
			districtMax: deposit.districtMax,
		}
		if (candidate.nullRow) nullRow = candidate
		else if (deposit.colonizable) districts.push(candidate)
		else orbital.push(candidate)
	}
	const blockers: DepositCandidate[] = TABLES.blockers().blockers.map((blocker) => ({
		id: blocker.id,
		weight: blocker.weight,
		potential: blocker.potential,
		category: "blocker",
		blocker: true,
		nullRow: false,
		cityCapAdd: blocker.districtCapAdd,
		districtMax: {},
	}))
	poolCache = { districts, blockers, nullRow: nullRow!, orbital }
	return poolCache
}

function addCity({ city, add }: AddCityParams): number {
	return Math.max(0, city + add)
}

function baseSlots({ size }: BaseSlotsParams): number {
	return ECONOMY.districtsBase + ECONOMY.districtsPerPlanetSize * size
}

function slots({ size, blockers }: SlotsParams): number {
	return blockers.reduce((city, id) => addCity({ city, add: BLOCKER_CAP_ADD.get(id) ?? 0 }), baseSlots({ size }))
}

function draw({ candidates, context, state, rng }: DrawParams): DepositCandidate | null {
	const constants = TABLES.deposits().constants[0]
	const weights = candidates.map((candidate) => {
		if (state.ids.includes(candidate.id)) return 0
		if (!CONDITIONS.evaluate({ predicate: candidate.potential, context })) return 0
		const view = candidate.blocker
			? { ...context, freeDistricts: { ...context.freeDistricts, city: state.city + candidate.cityCapAdd } }
			: context
		let weight = CONDITIONS.weight({ weight: candidate.weight, context: view })
		if (!candidate.blocker && !candidate.nullRow) weight *= constants.resourceAbundanceDefault
		if (state.categories.has(candidate.category)) weight *= constants.depositUsedCategoryWeight
		return Math.max(0, weight)
	})
	const index = rng.weightedIndex({ length: candidates.length, weightAt: (i) => weights[i]! })
	return index < 0 ? null : candidates[index]!
}

function syncFree({ context, state }: { context: PlanetContext; state: RollState }): void {
	context.freeDistricts = { city: state.city, ...state.rural }
}

function apply({ candidate, context, state }: ApplyParams): void {
	if (candidate.nullRow) return
	state.ids.push(candidate.id)
	if (candidate.blocker) {
		state.blockers.push(candidate.id)
		state.city = addCity({ city: state.city, add: candidate.cityCapAdd })
	} else {
		state.categories.add(candidate.category)
		for (const [district, value] of Object.entries(candidate.districtMax)) {
			state.rural[district] = (state.rural[district] ?? 0) + value
		}
	}
	syncFree({ context, state })
}

function clampRural({ state, homeworld }: { state: RollState; homeworld: boolean }): BodyDeposits {
	const caps: Record<string, number> = {}
	for (const cap of TABLES.deposits().districtCaps) {
		let value = Math.min(cap.max, Math.max(cap.min, state.rural[cap.id] ?? 0))
		if (homeworld) value = Math.max(value, HOMEWORLD_RURAL_CAPS[cap.id] ?? 0)
		caps[cap.id] = value
	}
	return {
		deposits: state.ids.filter((id) => !state.blockers.includes(id)),
		blockers: state.blockers,
		city: state.city,
		generator: caps.generator ?? 0,
		mining: caps.mining ?? 0,
		farming: caps.farming ?? 0,
	}
}

function rollColonizable({
	context,
	noBlockers,
	homeworld,
	size,
	rng,
}: ColonizableRollParams): BodyDeposits {
	const constants = TABLES.deposits().constants[0]
	const { districts, blockers, nullRow } = pools()
	const state: RollState = {
		ids: [],
		blockers: [],
		city: baseSlots({ size }),
		rural: {},
		categories: new Set(),
	}
	context.deposits = state.ids
	syncFree({ context, state })
	const mixed = noBlockers ? districts : [...districts, ...blockers]
	const fixed = Math.floor(constants.colonyDepositsFixedBase + constants.colonyDepositsFixedFromSize * size)
	const random = Math.floor(constants.colonyDepositsRandomBase + constants.colonyDepositsRandomFromSize * size)
	for (let i = 0; i < fixed; i++) {
		const picked = draw({ candidates: mixed, context, state, rng })
		if (picked) apply({ candidate: picked, context, state })
	}
	const withNull = [...mixed, nullRow]
	for (let i = 0; i < random; i++) {
		const picked = draw({ candidates: withNull, context, state, rng })
		if (picked) apply({ candidate: picked, context, state })
	}
	while (!noBlockers && state.blockers.length < constants.minBlockedDeposits) {
		const picked = draw({ candidates: blockers, context, state, rng })
		if (!picked) break
		apply({ candidate: picked, context, state })
	}
	while (state.ids.length - state.blockers.length < constants.minUnblockedDeposits) {
		const picked = draw({ candidates: districts, context, state, rng })
		if (!picked) break
		apply({ candidate: picked, context, state })
	}
	return clampRural({ state, homeworld })
}

function rollOrbital({ context, size, rng }: OrbitalRollParams): BodyDeposits {
	const constants = TABLES.deposits().constants[0]
	const { orbital, nullRow } = pools()
	const state: RollState = { ids: [], blockers: [], city: 0, rural: {}, categories: new Set() }
	context.deposits = state.ids
	const rolls = Math.floor(
		constants.nonColonyDepositsFixedBase +
			constants.nonColonyDepositsRandomBase +
			(constants.nonColonyDepositsFixedFromSize + constants.nonColonyDepositsRandomFromSize) * size,
	)
	for (let i = 0; i < rolls; i++) {
		const picked = draw({ candidates: [...orbital, nullRow], context, state, rng })
		if (picked) apply({ candidate: picked, context, state })
	}
	return { deposits: state.ids, blockers: [], city: 0, generator: 0, mining: 0, farming: 0 }
}

function rollBody({ contents, body, rng }: RollBodyParams): BodyDeposits {
	const context = SYSTEM_TEMPLATES.contextOf({ contents, body })
	if (!context.colonizable) return rollOrbital({ context, size: context.size, rng })
	return rollColonizable({
		context,
		noBlockers: contents.bodies.noBlockers[body] === 1,
		homeworld: contents.bodies.homeEmpire[body]! >= 0,
		size: context.size,
		rng,
	})
}

function sized(count: number): DepositTable {
	return {
		deposits: new Array<string[]>(count),
		blockers: new Array<string[]>(count),
		districtSlots: new Uint8Array(count),
		generatorCap: new Uint8Array(count),
		miningCap: new Uint8Array(count),
		farmingCap: new Uint8Array(count),
	}
}

function empty(): DepositTable {
	return sized(0)
}

function add({ deposits, body, id }: AddDepositParams): void {
	deposits.deposits[body]!.push(id)
	const max = pools().districts.find((candidate) => candidate.id === id)?.districtMax ?? {}
	const caps = { generator: deposits.generatorCap, mining: deposits.miningCap, farming: deposits.farmingCap }
	for (const cap of TABLES.deposits().districtCaps) {
		const column = caps[cap.id as keyof typeof caps]
		if (column) column[body] = Math.min(cap.max, column[body]! + (max[cap.id] ?? 0))
	}
}

function clear({ deposits, body }: ClearDepositsParams): void { // M32
	deposits.deposits[body] = []
	deposits.blockers[body] = []
	deposits.districtSlots[body] = 0
	deposits.generatorCap[body] = 0
	deposits.miningCap[body] = 0
	deposits.farmingCap[body] = 0
}

function swapIn({ contents, deposits, body, rng, allowed }: SwapParams): void {
	const { districts } = pools()
	const context = SYSTEM_TEMPLATES.contextOf({ contents, body })
	const held = [...deposits.deposits[body]!, ...deposits.blockers[body]!]
	const state: RollState = {
		ids: held,
		blockers: deposits.blockers[body]!,
		city: deposits.districtSlots[body]!,
		rural: {},
		categories: new Set(districts.filter((candidate) => held.includes(candidate.id)).map((candidate) => candidate.category)),
	}
	for (const candidate of districts) {
		if (!held.includes(candidate.id)) continue
		for (const [district, value] of Object.entries(candidate.districtMax)) state.rural[district] = (state.rural[district] ?? 0) + value
	}
	context.deposits = held
	syncFree({ context, state })
	const candidates = allowed.length ? districts.filter((row) => allowed.includes(row.id)) : districts
	const picked = draw({ candidates, context, state, rng })
	if (picked) add({ deposits, body, id: picked.id })
}

function rollInto({ contents, deposits, body, rng }: RollIntoParams): void {
	const rolled = rollBody({ contents, body, rng })
	deposits.deposits[body] = rolled.deposits
	deposits.blockers[body] = rolled.blockers
	deposits.districtSlots[body] = rolled.city
	deposits.generatorCap[body] = rolled.generator
	deposits.miningCap[body] = rolled.mining
	deposits.farmingCap[body] = rolled.farming
}

function roll({ contents, rng }: RollDepositsParams): DepositTable {
	const count = contents.bodies.count
	const table = sized(count)
	for (let body = 0; body < count; body++) {
		const result = rollBody({ contents, body, rng })
		table.deposits[body] = result.deposits
		table.blockers[body] = result.blockers
		table.districtSlots[body] = result.city
		table.generatorCap[body] = result.generator
		table.miningCap[body] = result.mining
		table.farmingCap[body] = result.farming
	}
	STARTING_DEPOSITS.apply({ contents, deposits: table, rng })
	return table
}

export const DEPOSITS = { roll, rollInto, empty, slots, add, clear, swapIn }
