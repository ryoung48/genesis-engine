import type { Federation } from "@/model/starreach/diplomacy/federations/types"
import type { PerkEffectRef, PerkModifierRef, PerkScope, PerkSetRef } from "@/model/starreach/diplomacy/federations/perks/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet, Stamped } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { FederationPerkRow, FederationTypeRow } from "@/model/starreach/tables/types"

const TABLE = TABLES.federations()
const CONSTANTS = TABLE.constants[0]
const TYPES = new Map<string, FederationTypeRow>(TABLE.types.map((row) => [row.id, row]))
const PERKS = new Map<string, FederationPerkRow>(TABLE.perks.map((row) => [row.id, row]))
const MEMBER_EFFECTS = new WeakMap<object, Stamped>()
const LEADER_EFFECTS = new WeakMap<object, Stamped>()
const EFFECT_CACHES: Record<PerkScope, WeakMap<object, Stamped>> = { members: MEMBER_EFFECTS, leader: LEADER_EFFECTS }

function typeOf({ federation }: PerkSetRef): FederationTypeRow {
	const row = TYPES.get(federation.type)
	if (row === undefined) throw new Error(`no federation type ${federation.type}`)
	return row
}

function thresholds({ federation }: PerkSetRef): number[] {
	return typeOf({ federation }).levels.flatMap((row) => (row.experience === null ? [] : [row.experience]))
}

function level({ federation }: PerkSetRef): number {
	return 1 + thresholds({ federation }).filter((needed) => federation.experience >= needed).length
}

function maxExperience({ federation }: PerkSetRef): number {
	const needed = thresholds({ federation })
	return needed[needed.length - 1]! + CONSTANTS.federationExperienceBuffer
}

function active({ federation }: PerkSetRef): FederationPerkRow[] {
	const reached = level({ federation })
	return typeOf({ federation })
		.levels.filter((row) => row.level <= reached)
		.flatMap((row) => row.perks.map((id) => PERKS.get(id)))
		.filter((perk): perk is FederationPerkRow => perk !== undefined)
}

function federationValue({ federation, key }: PerkModifierRef): number {
	return active({ federation })
		.flatMap((perk) => perk.federation)
		.filter((entry) => entry.key === key)
		.reduce((sum, entry) => sum + entry.value, 0)
}

function effects({ federation, scope }: PerkEffectRef): ModifierSet {
	return MODIFIERS.stamped({
		cache: EFFECT_CACHES[scope],
		owner: federation,
		stamp: [federation.type, level({ federation })],
		compute: () => TABLES.sumModifiers(active({ federation }).flatMap((perk) => perk[scope])) as ModifierSet,
	})
}

function membership(federation: Federation, empire: number): boolean {
	return federation.members.includes(empire)
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const federation = state.federations.list.find((candidate) => membership(candidate, scope.empire))
	if (federation === undefined) return {}
	const members = effects({ federation, scope: "members" })
	return federation.president === scope.empire ? MODIFIERS.merge({ sets: [members, effects({ federation, scope: "leader" })] }) : members
}

export const FEDERATION_PERKS = { level, maxExperience, active, federationValue, modifierSource }
