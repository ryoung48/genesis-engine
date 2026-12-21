import { FLEETS } from "@/model/starreach/fleets"
import type {
	AreaEffectParams,
	ClassEffectParams,
	ColonyEffectParams,
	EmpireEffectParams,
	FleetEffectParams,
	HoldsParams,
	LeaderEffectParams,
	PerLevelParams,
	SkillParams,
	TraitGroupsParams,
} from "@/model/starreach/leaders/effects/types"
import { LEADER_GATES } from "@/model/starreach/leaders/gates"
import { GOVERNMENT } from "@/model/starreach/government"
import type { Leader } from "@/model/starreach/leaders/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { ModifierGroup } from "@/model/starreach/tables/types"

const COMMANDER_FIRE_RATE_PER_LEVEL = 0.02
const GOVERNOR_OUTPUT_PER_LEVEL = 0.01
const RULER_OUTPUT_PER_LEVEL = 0.01
const TECH_RESEARCH_NO_LEADER_PENALTY = TABLES.technology().constants[0].techResearchNoLeaderPenalty
const RESEARCH_POSITIONS = TABLES.leaderClasses().constants[0].researchPositions
const TRAIT_BY_ID = new Map(TABLES.leaderTraits().traits.map((trait) => [trait.id, trait]))

function resolved({ state, empire, leader, pick }: TraitGroupsParams): ModifierSet {
	const groups = leader.traits.flatMap((id) => pick({ id }))
	return LEADER_GATES.resolve({ scope: LEADER_GATES.scope({ state, empire, subject: leader, pool: false }), groups })
}

function selfMods({ state, empire, leader }: LeaderEffectParams): ModifierSet {
	return resolved({ state, empire, leader, pick: ({ id }) => [TRAIT_BY_ID.get(id)?.self].filter((group): group is ModifierGroup => group !== undefined) })
}

function classMods({ state, empire, leader, class: leaderClass, group }: ClassEffectParams): ModifierSet {
	return resolved({
		state,
		empire,
		leader,
		pick: ({ id }) => TRAIT_BY_ID.get(id)?.effects.filter((effect) => effect.class === leaderClass).map((effect) => effect[group]) ?? [],
	})
}

function councilMods({ state, empire, leader }: LeaderEffectParams): ModifierSet {
	return resolved({ state, empire, leader, pick: ({ id }) => [TRAIT_BY_ID.get(id)?.council].filter((group): group is ModifierGroup => group !== undefined) })
}

function levelled({ level, key, perLevel }: PerLevelParams): ModifierSet {
	return { [key]: perLevel * level } as ModifierSet
}

function skill({ state, empire, leader, bonus }: SkillParams): number {
	return leader.level + bonus + (selfMods({ state, empire, leader })["leader-skill-add"] ?? 0)
}

function empireSkillBonus({ state, empire }: EmpireEffectParams): number {
	return MODIFIERS.of({ state, scope: { kind: "empire", empire } })["leader-skill-add"] ?? 0
}

function holder({ state, empire, kind, id }: HoldsParams): Leader | undefined {
	return state.leaders[empire]?.roster.find(
		(leader) => (leader.assignment.kind === "sector" || leader.assignment.kind === "fleet") && leader.assignment.kind === kind && leader.assignment.id === id,
	)
}

function ruler({ state, empire }: EmpireEffectParams): ModifierSet {
	const leader = state.leaders[empire]?.roster.find((candidate) => candidate.isRuler)
	const government = state.governments[empire]
	if (!leader || !government) return {}
	const governed = GOVERNMENT.modifiers({ government })
	const bonus = (governed["ruler-level"] ?? 0) + (governed["leader-skill-add"] ?? 0)
	return MODIFIERS.merge({
		sets: [councilMods({ state, empire, leader }), levelled({ level: skill({ state, empire, leader, bonus }), key: "job-output:all", perLevel: RULER_OUTPUT_PER_LEVEL })],
	})
}

function vacantResearch({ state, empire, area }: AreaEffectParams): ModifierSet {
	const headed = state.leaders[empire]?.roster.some((leader) => RESEARCH_POSITIONS.includes(leader.council)) ?? false
	return headed ? {} : ({ [`research-speed:${area}`]: TECH_RESEARCH_NO_LEADER_PENALTY } as ModifierSet)
}

function governor({ state, colony }: ColonyEffectParams): ModifierSet {
	const entry = state.colonies[colony]
	const sectorId = entry ? state.sectors.systemSector[entry.system] : undefined
	const leader = entry && sectorId !== undefined && sectorId >= 0 ? holder({ state, empire: entry.empire, kind: "sector", id: sectorId }) : undefined
	const sector = sectorId === undefined ? undefined : state.sectors.list.find((candidate) => candidate.id === sectorId)
	if (!entry || !leader || !sector) return {}
	const level = skill({ state, empire: entry.empire, leader, bonus: empireSkillBonus({ state, empire: entry.empire }) })
	const own = colony === sector.capital
	return MODIFIERS.merge({
		sets: [
			levelled({ level, key: "job-output:all", perLevel: GOVERNOR_OUTPUT_PER_LEVEL }),
			classMods({ state, empire: entry.empire, leader, class: leader.class, group: own ? "planet" : "sector" }),
		],
	})
}

function commander({ state, fleet }: FleetEffectParams): ModifierSet {
	const entry = FLEETS.find({ state, id: fleet })
	const leader = entry ? holder({ state, empire: entry.empire, kind: "fleet", id: fleet }) : undefined
	if (!leader || !entry) return {}
	if (leader.class === "scientist") return classMods({ state, empire: entry.empire, leader, class: "scientist", group: "modifiers" })
	if (leader.class !== "commander") return {}
	const level = skill({ state, empire: entry.empire, leader, bonus: empireSkillBonus({ state, empire: entry.empire }) })
	return MODIFIERS.merge({
		sets: [levelled({ level, key: "ship-fire-rate", perLevel: COMMANDER_FIRE_RATE_PER_LEVEL }), classMods({ state, empire: entry.empire, leader, class: "commander", group: "modifiers" })],
	})
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	switch (scope.kind) {
		case "empire":
			return ruler({ state, empire: scope.empire })
		case "area":
			return MODIFIERS.merge({ sets: [ruler({ state, empire: scope.empire }), vacantResearch({ state, empire: scope.empire, area: scope.area })] })
		case "colony":
			return governor({ state, colony: scope.colony })
		case "fleet":
			return commander({ state, fleet: scope.fleet })
		default:
			return {}
	}
}

export const LEADER_EFFECTS = { modifierSource, selfMods, councilMods, skill, empireSkillBonus }
