import { COLONY } from "@/model/starreach/colonies"
import { EMPIRE_GROWTH } from "@/model/starreach/empire-growth"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import type { ResourceStock } from "@/model/starreach/economy/types"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { GOVERNMENT } from "@/model/starreach/government"
import { LEADERS } from "@/model/starreach/leaders"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { POPS } from "@/model/starreach/pops"
import { ARMIES } from "@/model/starreach/armies"
import { ROSTER } from "@/model/starreach/armies/roster"
import type {
	ColoniesRef,
	CreateParams,
	EthicWeightsParams,
	FoundingGovernmentParams,
	FoundingParams,
	MoveParams,
	ShareParams,
	TakeStockParams,
} from "@/model/starreach/revolts/breakaway/types"
import { SECTORS } from "@/model/starreach/sectors"
import { SPECIES } from "@/model/starreach/species"
import type { Species } from "@/model/starreach/species/types"
import type { Government } from "@/model/starreach/government/types"
import { STATE } from "@/model/starreach/state"
import { OCCUPATION } from "@/model/starreach/territory/occupation"
import { TRANSFER } from "@/model/starreach/territory/transfer"

const BREAKAWAY_CAPITAL_TIER = 1
const MACHINE_ARCHETYPE = "machine"
const MACHINE_AUTHORITY = "machine-mind"
const MACHINE_ETHIC_WEIGHTS = { collective: 1 }

function majoritySpecies({ state, colonies }: ColoniesRef): number {
	const counts = new Map<number, number>()
	for (const colony of colonies) {
		for (const group of colony.groups) counts.set(group.speciesId, (counts.get(group.speciesId) ?? 0) + group.count)
	}
	const ranked = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])
	return (ranked.find(([id]) => state.species[id]!.archetype !== "robot") ?? ranked[0]!)[0]
}

function ethicWeights({ colonies }: EthicWeightsParams): Record<string, number> {
	const weights: Record<string, number> = {}
	for (const colony of colonies) {
		for (const group of colony.groups) if (group.ethic !== "") weights[group.ethic] = (weights[group.ethic] ?? 0) + group.count
	}
	return weights
}

function popShare({ state, from, colonies }: ShareParams): number {
	const total = state.colonies.filter((colony) => colony.empire === from).reduce((sum, colony) => sum + COLONY.totalPops({ groups: colony.groups }), 0)
	const moving = colonies.reduce((sum, colony) => sum + COLONY.totalPops({ groups: colony.groups }), 0)
	return total > 0 ? Math.min(1, moving / total) : 0
}

function takeStock({ state, from, fraction }: TakeStockParams): ResourceStock {
	const resources = state.stockpiles[from]!.resources
	const share = RESOURCE_STOCK.zero()
	for (const resource of RESOURCE_STOCK.RESOURCES) {
		share[resource] = resources[resource] * fraction
		resources[resource] -= share[resource]
	}
	return share
}

function moveSystems({ state, empire, systems }: MoveParams): void {
	for (const system of systems) {
		OCCUPATION.clear({ state, system })
		TRANSFER.system({ state, system, to: empire })
	}
	const moved = new Set(systems)
	for (const colony of state.colonies) {
		if (!moved.has(colony.system)) continue
		colony.occupier = COLONY.NO_OCCUPIER
		for (const army of ARMIES.at({ state, colony: colony.id })) if (army.kind === "defense") army.empire = empire
		ROSTER.destroy({ state, armies: ARMIES.at({ state, colony: colony.id }).filter((army) => army.kind === "assault") })
	}
}

function foundingSpecies({ state, founder, rule }: FoundingParams): Species {
	const source = state.species[founder]!
	if (rule === "split") return { ...source, traits: [...source.traits], parents: [] }
	const traits = source.traits.filter((id) => SPECIES.traitById(id)?.archetypes.includes(MACHINE_ARCHETYPE))
	return { ...source, archetype: MACHINE_ARCHETYPE, speciesClass: SPECIES.defaultClass({ archetype: MACHINE_ARCHETYPE }), traits, parents: [], form: "natural" }
}

function foundingGovernment({ state, from, rule, species, colonies }: FoundingGovernmentParams): Government {
	const rng = STATE.rng({ state })
	if (rule === "machine") return GOVERNMENT.derive({ rng, archetype: species.archetype, speciesClass: species.speciesClass, ethicWeights: MACHINE_ETHIC_WEIGHTS, authority: MACHINE_AUTHORITY, civics: "rolled" })
	return GOVERNMENT.derive({ rng, archetype: species.archetype, speciesClass: species.speciesClass, ethicWeights: ethicWeights({ colonies }), authority: state.governments[from]!.authority, civics: "rolled" })
}

function create({ state, from, systems, founder, rule }: CreateParams): number {
	const empire = state.galaxy.homes.length
	const colonies = state.colonies.filter((colony) => systems.includes(colony.system))
	const fraction = popShare({ state, from, colonies })
	const species = foundingSpecies({ state, founder, rule })
	const converted = colonies.flatMap((colony) => colony.groups.filter((group) => group.speciesId === founder))
	const rng = STATE.rng({ state })
	const government = foundingGovernment({ state, from, rule, species, colonies })
	const share = takeStock({ state, from, fraction })
	EMPIRE_GROWTH.add({ state, species, government, home: systems[0]!, share, techs: state.techs[from]!, knowledgeFrom: from, origin: null })
	SHIPYARDS.addYard({ state, empire, system: systems[0]! })
	for (const group of converted) {
		group.speciesId = empire
		if (rule === "machine") group.ethic = GOVERNMENT.baseEthic({ id: government.ethics[0] ?? "" })
	}
	moveSystems({ state, empire, systems })
	for (const colony of colonies) for (const group of colony.groups) POPS.ensureRights({ state, empire, species: group.speciesId })
	for (const group of converted) group.stratum = POPS.rightsOf({ state, empire, species: empire })!.citizenship
	const capital = colonies.reduce((best, colony) => (COLONY.totalPops({ groups: colony.groups }) > COLONY.totalPops({ groups: best.groups }) ? colony : best))
	capital.capitalTier = Math.max(capital.capitalTier, BREAKAWAY_CAPITAL_TIER)
	SECTORS.rebuild({ state })
	LEADERS.seedEmpire({ state, empire, rng })
	RELATIONS.meet({ state, a: empire, b: from })
	MODIFIERS.invalidate()
	return empire
}

export const BREAKAWAY = { create, majoritySpecies }
