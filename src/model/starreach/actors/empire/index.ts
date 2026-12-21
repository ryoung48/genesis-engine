import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { POLICIES } from "@/model/starreach/politics/policies"
import type { ActorSpeciesParams, CreateActorParams, GrantAncestryParams, EmpireRef, HomeBodyParams, SurveyParams } from "@/model/starreach/actors/empire/types"
import type { ActorKind } from "@/model/starreach/actors/types"
import { COLONY } from "@/model/starreach/colonies"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import type { ResourceStock } from "@/model/starreach/economy/types"
import { EMPIRE_GROWTH } from "@/model/starreach/empire-growth"
import { BODIES } from "@/model/starreach/generation/bodies"
import { GOVERNMENT } from "@/model/starreach/government"
import { LEADERS } from "@/model/starreach/leaders"
import { RESEARCH } from "@/model/starreach/research"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"
import { TREE } from "@/model/starreach/research/tree"
import { SPECIES } from "@/model/starreach/species"
import type { Species } from "@/model/starreach/species/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.actors().constants[0]
const STOCK_CAPS = TABLES.economy().constants[0].stockpileCaps
const COLONIZABLE = new Set(TABLES.habitability().preferences.map((row) => row.idealClass))
const FIRST_CAPITAL_TIER = 1
const FALLEN_POINTS = new Map(TABLES.actors().fallenTypes.map((row) => [row.id, row.extraTraitPoints]))
const CLAN_TRAITS = new Map(TABLES.actors().marauderClans.map((row) => [row.id, row.traits]))
const NO_ORIGIN = "none" // fauna, guardian, pirate and crisis countries of the 4.6.2 observer saves carry no origin
const ORIGINS: Partial<Record<ActorKind, string>> = { fallen: "fallen-empire", enclave: "default", caravaneer: "default" } // save 2300: both fallen_empire countries hold origin_fallen_empire, the five enclaves and caravaneer_home origin_default
const CARAVANEER_TRAITS = ["thrifty"] // caravaneer_scripted_effects.txt:2163
const UNCLAIMED: ReadonlySet<ActorKind> = new Set(["guardian", "fauna"]) // leviathans_system_initializers.txt 1633-1672, 2470-2485: guardian and fauna countries get only a fleet, never a starbase or system

function homeBody({ state, system }: HomeBodyParams): number {
	const { bodies } = state.worlds
	return BODIES.ofSystem({ state, system }).find((body) => !BODIES.isStar({ state, body }) && COLONIZABLE.has(bodies.classId[body]!) && !state.colonies.some((colony) => colony.body === body)) ?? -1
}

function techsUpTo({ tier }: { tier: number }): string[] {
	const wanted = TREE.techs.filter((tech) => tech.tier <= tier && !tech.dangerous && !tech.rare)
	const held = new Set(TREE.startTechs.map((tech) => tech.id))
	for (let changed = true; changed; ) {
		changed = false
		for (const tech of wanted) {
			if (held.has(tech.id) || !tech.prerequisites.every((id) => held.has(id))) continue
			held.add(tech.id)
			changed = true
		}
	}
	return [...held]
}

function grantRepeatables({ state, empire }: EmpireRef): void {
	const levels = state.research[empire]!.repeatables
	for (const row of TREE.repeatables) levels[row.id] = row.levels < 0 ? C.fallenEmpireRepeatableTechs : Math.min(row.levels, C.fallenEmpireRepeatableTechs) // M55 every repeatable at 10 levels, capped at its own level limit: both fallen empires of save 2202 hold them so
}

function survey({ state, empire, systems }: SurveyParams): void {
	const { systemCount } = state.galaxy
	const row = state.knowledge.surveyed
	if (systems === "all") row.fill(1, empire * systemCount, (empire + 1) * systemCount)
	else for (const system of systems) row[empire * systemCount + system] = 1
}

function actorSpecies({ rng, kind, type, archetype }: ActorSpeciesParams): Species {
	const species = SPECIES.roll({ rng, archetype, extraPoints: FALLEN_POINTS.get(type) ?? 0, drawbacks: kind !== "fallen" })
	const fixed = kind === "caravaneer" ? CARAVANEER_TRAITS : CLAN_TRAITS.get(type)
	return fixed === undefined ? species : { ...species, traits: [...fixed] }
}

function create({ state, kind, type, system, archetype, ethicWeights, authority, civics, techTier, resources, pops, cluster, personality }: CreateActorParams): number {
	const rng = STATE.rng({ state })
	const species = actorSpecies({ rng, kind, type, archetype })
	const body = pops > 0 ? homeBody({ state, system }) : -1
	if (body >= 0 && COLONIZABLE.has(state.worlds.bodies.classId[body]!)) species.idealClass = state.worlds.bodies.classId[body]!
	const government = kind === "nomad" ? GOVERNMENT.rollNomad({ rng, archetype, speciesClass: species.speciesClass }) : GOVERNMENT.derive({ rng, archetype, speciesClass: species.speciesClass, ethicWeights, authority, civics }) // M37
	const share: ResourceStock = { ...RESOURCE_STOCK.zero() }
	for (const [resource, amount] of Object.entries(resources)) if (resource in share) share[resource as keyof ResourceStock] = amount
	const empire = EMPIRE_GROWTH.add({ state, species, government, home: system, share, techs: techsUpTo({ tier: techTier }), knowledgeFrom: 0, origin: kind === "nomad" ? null : ORIGINS[kind] ?? NO_ORIGIN })
	state.actors.records.push({ empire, kind, type, cluster, awakenedDay: -1, decadence: 0, nextDay: state.day })
	POLICIES.reseed({ state, empire })
	state.galaxy.empireNames[empire] = ACTOR_ROSTER.name({ kind, type, generated: state.galaxy.empireNames[empire]! })
	if (kind === "fallen") grantRepeatables({ state, empire })
	if (personality !== "") PERSONALITY.assign({ state, empire, id: personality })
	state.knowledge.surveyed.fill(0, empire * state.galaxy.systemCount, (empire + 1) * state.galaxy.systemCount)
	survey({ state, empire, systems: [system] })
	if (!UNCLAIMED.has(kind)) OUTPOSTS.claim({ state, empire, system })
	if (body >= 0) {
		const colony = COLONY.found({ state, empire, body, pops })
		colony.capitalTier = FIRST_CAPITAL_TIER
		state.worlds.bodies.homeEmpire[body] = empire
	}
	LEADERS.seedEmpire({ state, empire, rng })
	return empire
}

function topUp({ state, empire }: EmpireRef): void {
	const stock = state.stockpiles[empire]!.resources
	for (const resource of Object.keys(stock) as (keyof typeof stock)[]) {
		const floor = Math.min(resource === "influence" ? RESOURCE_STOCK.INFLUENCE_CAP : C.actorStockFloor, STOCK_CAPS[resource] ?? Number.POSITIVE_INFINITY) // M29b: minor artifacts cap at 2000
		if (!(stock[resource] >= floor)) stock[resource] = floor
	}
}

function release({ state, empire }: EmpireRef): void {
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner === empire) state.galaxy.systemOwner[system] = -1
	})
	const held = state.territory.outposts.filter((outpost) => outpost.empire === empire).length
	state.territory.outposts = state.territory.outposts.filter((outpost) => outpost.empire !== empire)
	state.stockpiles[empire]!.outposts -= held
}

function grantAncestry({ state, empire, roots }: GrantAncestryParams): void {
	const held = new Set(state.techs[empire]!)
	const queue = [...roots]
	for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
		if (held.has(id)) continue
		const tech = TREE.tech({ id })
		if (tech === undefined) continue
		held.add(id)
		queue.push(...tech.prerequisites)
	}
	RESEARCH.addEmpire({ state, empire, techs: [...held] }) // M37b
}

export const ACTOR_EMPIRES = { create, topUp, release, survey, homeBody, grantAncestry }
