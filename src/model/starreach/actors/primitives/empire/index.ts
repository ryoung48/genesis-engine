import type { EmbedParams, SpeciesIdParams } from "@/model/starreach/actors/primitives/types"
import type { ReachParams } from "@/model/starreach/actors/primitives/empire/types"
import { COLONY } from "@/model/starreach/colonies"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { EMPIRE_GROWTH } from "@/model/starreach/empire-growth"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { GOVERNMENT } from "@/model/starreach/government"
import { LEADERS } from "@/model/starreach/leaders"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { POPS } from "@/model/starreach/pops"
import { TREE } from "@/model/starreach/research/tree"
import { SECTORS } from "@/model/starreach/sectors"
import type { Species } from "@/model/starreach/species/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { OCCUPATION } from "@/model/starreach/territory/occupation"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"
import { TRANSFER } from "@/model/starreach/territory/transfer"

const START_STOCK = TABLES.economy().constants[0].startingCapital.stockpile
const CAPITAL_TIER = 1

function speciesId({ state, native }: SpeciesIdParams): number {
	const identity = (species: Species) => [species.name, species.speciesClass, species.appearance, [...species.traits].sort().join(",")].join("|")
	const found = state.species.findIndex((species) => identity(species) === identity(native.species))
	if (found >= 0) return found
	state.species.push({ ...native.species, traits: [...native.species.traits], parents: [] })
	return state.species.length - 1
}

function embed({ state, native, empire, status, share }: EmbedParams): void {
	if (state.galaxy.systemOwner[native.system] === -1) OUTPOSTS.claim({ state, empire, system: native.system })
	const colony = COLONY.found({ state, empire, body: native.body, pops: 0 })
	colony.groups = []
	const species = speciesId({ state, native })
	POPS.addGroup({ state, colony: colony.id, speciesId: species, ethic: "", count: Math.max(1, Math.round(native.pops * share)) })
	native.status = status
	native.owner = empire
	MODIFIERS.invalidate()
}

function emerge({ state, native }: SpeciesIdParams): number {
	const rng = STATE.rng({ state })
	const species: Species = { ...native.species, traits: [...native.species.traits], parents: [] }
	const government = GOVERNMENT.derive({ rng, archetype: species.archetype, speciesClass: species.speciesClass, ethicWeights: {}, authority: "", civics: "rolled" })
	const share = { ...RESOURCE_STOCK.zero(), ...START_STOCK }
	const previous = state.galaxy.systemOwner[native.system]!
	const empire = EMPIRE_GROWTH.add({ state, species, government, home: native.system, share, techs: TREE.startTechs.map((tech) => tech.id), knowledgeFrom: 0, origin: null })
	state.knowledge.surveyed.fill(0, empire * state.galaxy.systemCount, (empire + 1) * state.galaxy.systemCount)
	state.knowledge.surveyed[empire * state.galaxy.systemCount + native.system] = 1
	if (previous === -1) OUTPOSTS.claim({ state, empire, system: native.system })
	else {
		OCCUPATION.clear({ state, system: native.system })
		TRANSFER.system({ state, system: native.system, to: empire })
	}
	const colony = COLONY.found({ state, empire, body: native.body, pops: native.pops })
	colony.capitalTier = CAPITAL_TIER
	state.worlds.bodies.homeEmpire[native.body] = empire
	SHIPYARDS.addYard({ state, empire, system: native.system })
	LEADERS.seedEmpire({ state, empire, rng })
	if (previous >= 0) RELATIONS.meet({ state, a: empire, b: previous })
	SECTORS.rebuild({ state })
	native.status = "empire"
	native.owner = empire
	MODIFIERS.invalidate()
	return empire
}

function reachFtl({ state, native }: ReachParams): void {
	const owner = state.galaxy.systemOwner[native.system]!
	if (owner >= 0 && (native.enlightened === owner || !native.posts.some((post) => post.empire === owner))) {
		embed({ state, native, empire: owner, status: "integrated", share: 1 })
		return
	}
	emerge({ state, native })
}

export const NATIVE_EMPIRE = { speciesId, embed, emerge, reachFtl }
