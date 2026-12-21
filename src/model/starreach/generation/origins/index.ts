import { RNG } from "@/model/shared/random/rng"
import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { COLONY } from "@/model/starreach/colonies"
import type { Stratum } from "@/model/starreach/colonies/types"
import { CONDITIONS } from "@/model/starreach/conditions"
import { ECONOMY } from "@/model/starreach/economy"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import type {
	ActiveParams,
	CountRef,
	EmpireStartParams,
	FounderParams,
	FounderResult,
	OpKind,
	OpOf,
	SecondaryParams,
} from "@/model/starreach/generation/origins/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { POPS } from "@/model/starreach/pops"
import { RESEARCH } from "@/model/starreach/research"
import { OFFERS } from "@/model/starreach/research/offers"
import { TREE } from "@/model/starreach/research/tree"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { SPECIES } from "@/model/starreach/species"
import { TABLES } from "@/model/starreach/tables"

function originRow(origin: string) {
	return TABLES.origins().origins.find((row) => row.id === origin)
}

function active<K extends OpKind>({
	state,
	empire,
	kind,
}: ActiveParams<K>): OpOf<K>[] {
	const row = originRow(state.empireTypes[empire]!.origin)
	if (row === undefined) return []
	const context = EMPIRE_TYPES.context({
		species: state.species[empire]!,
		government: state.governments[empire]!,
		origin: row.id,
	})
	return row.start.filter(
		(op): op is OpOf<K> =>
			op.kind === kind && CONDITIONS.evaluate({ predicate: op.when, context }),
	)
}

function founder({
	rng,
	species,
	government,
	origin,
}: FounderParams): FounderResult {
	const context = EMPIRE_TYPES.context({ species, government, origin })
	const candidate = { ...species, traits: [...species.traits] }
	const granted: string[] = []
	let homeTemplate = ""
	for (const op of originRow(origin)?.start ?? []) {
		if (!CONDITIONS.evaluate({ predicate: op.when, context })) continue
		if (op.kind === "home-class") candidate.idealClass = op.class
		else if (
			op.kind === "founder-trait" &&
			!op.soft
		) {
			if (!candidate.traits.includes(op.trait)) candidate.traits.push(op.trait)
			granted.push(op.trait)
		} else if (op.kind === "home-template") homeTemplate = op.template
	}
	const barred = SPECIES.barredTraits({ species: candidate, context })
	const extraPicks = originRow(origin)?.modifiers.filter((entry) => entry.key === "trait-picks").reduce((sum, entry) => sum + entry.value, 0) ?? 0 // M36 one more trait slot, not a point
	if (!SPECIES.complete({ species: candidate, extraPicks }) || candidate.traits.some((id) => barred.includes(id))) {
		const traits = SPECIES.assignTraits({ rng, species: candidate, granted, barred, extraPoints: 0, extraPicks, drawbacks: true })
		if (traits === undefined) return { homeTemplate: "", fits: false }
		candidate.traits = traits
	}
	species.idealClass = candidate.idealClass
	species.traits = candidate.traits
	return { homeTemplate, fits: true }
}

function world({ state, empire }: EmpireStartParams): void {
	const body = ECONOMY.homeBody({ state, empire })
	const type = state.empireTypes[empire]!
	if (type.origin === "default" && type.kind !== "machine") {
		const blockers = [
			type.kind === "hive" ? "collapsed-burrows" : "decrepit-dwellings",
			"failing-infrastructure",
			"failing-infrastructure",
		]
		const { deposits, bodies } = state.worlds
		deposits.blockers[body] = blockers
		deposits.districtSlots[body] = DEPOSITS.slots({
			size: bodies.size[body]!,
			blockers,
		})
	}
	for (const op of active({ state, empire, kind: "home-size" }))
		state.worlds.bodies.size[body] = op.size
	for (const op of active({ state, empire, kind: "deposit" }))
		DEPOSITS.add({ deposits: state.worlds.deposits, body, id: op.id })
}

function secondary({ state, empire, colony, op }: SecondaryParams): void {
	const entry = state.colonies[colony]!
	const founderGroups = entry.groups.filter(
		(group) => group.speciesId === empire,
	)
	let species: number
	if (op.archetype === "robot") species = POPS.robotSpecies({ state, empire })
	else {
		const rng = RNG.createStringRng({ seed: `${state.seed}:secondary-species:${empire}` })
		const rolled = { ...SPECIES.roll({ rng, archetype: state.species[empire]!.archetype, extraPoints: 0, drawbacks: true }), idealClass: state.species[empire]!.idealClass }
		const candidate = { ...rolled, traits: [...op.traits] }
		const context = EMPIRE_TYPES.context({ species: candidate, government: state.governments[empire]!, origin: state.empireTypes[empire]!.origin })
		const barred = SPECIES.barredTraits({ species: candidate, context })
		const traits = SPECIES.assignTraits({ rng, species: candidate, granted: op.traits, barred, extraPoints: 0, extraPicks: 0, drawbacks: true })
		state.species.push({
			...rolled,
			name: SPECIES.rollName({ rng, taken: new Set(state.species.map((entry) => entry.name)) }),
			traits: traits ?? candidate.traits,
		})
		species = state.species.length - 1
	}
	if (op.stratum !== "default")
		POPS.ensureRights({ state, empire, species }).citizenship =
			op.stratum as Stratum
	let remaining = op.pops
	for (const group of founderGroups) {
		const moved = Math.min(remaining, group.count)
		group.count -= moved
		remaining -= moved
		if (moved > 0)
			POPS.addGroup({
				state,
				colony,
				speciesId: species,
				ethic: group.ethic,
				count: moved,
			})
	}
}

function colony({ state, empire }: EmpireStartParams): void {
	const home = state.colonies.find((candidate) => candidate.empire === empire)
	if (home === undefined) return
	const stock = state.stockpiles[empire]!.resources
	const records = SECTOR_RECORDS.ofColony({ state, colony: home.id })!
	for (const op of active({ state, empire, kind: "districts" }))
		home.districts[op.district] = Math.max(
			0,
			home.districts[op.district] + op.delta,
		)
	for (const op of active({ state, empire, kind: "pops" }))
		home.groups[0]!.count += op.delta
	for (const op of active({ state, empire, kind: "building" })) {
		if (op.onlyIfAbsent && home.buildings.some((built) => built.id === op.id))
			continue
		home.buildings.push({ slot: op.slot as keyof typeof home.zones, id: op.id })
	}
	for (const op of active({ state, empire, kind: "stockpile" }))
		stock[op.resource as keyof typeof stock] += op.amount
	for (const op of active({ state, empire, kind: "devastation" })) DEVASTATION.add({ state, colony: home.id, amount: op.amount })
	for (const op of active({ state, empire, kind: "capital-modifier" }))
		records.modifiers.push({
			id: op.id,
			expires: op.days < 0 ? -1 : state.day + op.days,
		})
	for (const op of active({ state, empire, kind: "flag" }))
		state.originFlags[empire]!.push(op.id)
	for (const op of active({ state, empire, kind: "secondary-species" }))
		secondary({ state, empire, colony: home.id, op })
	const owned = state.techs[empire]
	if (owned !== undefined) {
		const granted = active({ state, empire, kind: "tech" }).filter(
			(op) => TREE.tech({ id: op.id }) && !owned.includes(op.id),
		)
		for (const op of granted) owned.push(op.id)
		if (granted.length > 0)
			for (const area of RESEARCH.AREAS) OFFERS.redraw({ state, empire, area })
	}
	home.report.pops = COLONY.totalPops({ groups: home.groups })
}

function applyWorld({ state, count }: CountRef): void {
	for (let empire = 0; empire < count; empire++) world({ state, empire })
}

function applyColonies({ state, count }: CountRef): void {
	SECTOR_RECORDS.sync({ state })
	for (let empire = 0; empire < count; empire++) {
		state.originFlags[empire] = []
		colony({ state, empire })
	}
	MODIFIERS.invalidate()
}

export const ORIGIN_START = { founder, applyWorld, applyColonies }
