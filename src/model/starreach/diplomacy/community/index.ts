import { COMMUNITY_COMMANDS } from "@/model/starreach/diplomacy/community/commands"
import { MEMBERSHIP } from "@/model/starreach/diplomacy/community/membership"
import { RESOLUTIONS } from "@/model/starreach/diplomacy/community/resolutions"
import { SESSION } from "@/model/starreach/diplomacy/community/session"
import type { ResolutionRef, StateRef } from "@/model/starreach/diplomacy/community/types"
import { DIPLOMATIC_WEIGHT } from "@/model/starreach/diplomacy/community/weight"
import { CONDITIONS } from "@/model/starreach/conditions"
import { ENACTMENT } from "@/model/starreach/diplomacy/community/effects"
import { FORMATION } from "@/model/starreach/diplomacy/community/formation"
import { GALACTIC_FOCUS } from "@/model/starreach/diplomacy/community/focus"
import { GALACTIC } from "@/model/starreach/diplomacy/community/galactic"
import { OFFICES } from "@/model/starreach/diplomacy/community/offices"
import { EMPEROR } from "@/model/starreach/diplomacy/community/emperor"
import { PRIVILEGES } from "@/model/starreach/diplomacy/community/emperor/privileges"
import { CRISIS_STAGE } from "@/model/starreach/diplomacy/community/crisis-stage"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import type { EmpireRef } from "@/model/starreach/diplomacy/community/types"
import { COMMUNITY_SCOPES } from "@/model/starreach/diplomacy/community/scopes"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet, Stamped } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const RESOLUTION_EFFECTS = new WeakMap<object, Stamped>()
const WEIGHT_KEY = "diplomatic-weight"
const TRIGGER_REFRESH_DAYS = 30

function resolutionActive({ state, id }: ResolutionRef): boolean {
	return RESOLUTIONS.isActive({ state, id })
}

function activeEffects({ state }: StateRef): ModifierSet {
	const { community } = state
	return MODIFIERS.stamped({
		cache: RESOLUTION_EFFECTS,
		owner: community,
		stamp: [community.revision],
		compute: () => TABLES.sumModifiers(community.active.flatMap((entry) => RESOLUTIONS.row({ id: entry.id })?.modifiers ?? [])) as ModifierSet,
	})
}

const TRIGGERED_EFFECTS = new WeakMap<object, Map<number, { stamp: number; set: ModifierSet }>>()

function triggeredEffects({ state, empire }: EmpireRef): ModifierSet {
	const { community } = state
	if (!community.active.some((entry) => (RESOLUTIONS.row({ id: entry.id })?.triggered.length ?? 0) > 0)) return {}
	const stamp = community.revision * 1000000 + Math.floor(state.day / TRIGGER_REFRESH_DAYS)
	const cache = TRIGGERED_EFFECTS.get(community) ?? new Map<number, { stamp: number; set: ModifierSet }>()
	TRIGGERED_EFFECTS.set(community, cache)
	const held = cache.get(empire)
	if (held !== undefined && held.stamp === stamp) return held.set
	const context = COMMUNITY_SCOPES.light({ state, empire })
	const entries = community.active.flatMap((entry) => RESOLUTIONS.row({ id: entry.id })?.triggered ?? []).filter((trigger) => CONDITIONS.evaluate({ predicate: trigger.when, context })).flatMap((trigger) => trigger.modifiers)
	const set = TABLES.sumModifiers(entries) as ModifierSet
	cache.set(empire, { stamp, set })
	return set
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const { community } = state
	const timed = community.weightEffects.filter((effect) => effect.empire === scope.empire).reduce((sum, effect) => sum + effect.value, 0)
	const office = OFFICES.isCustodian({ state, empire: scope.empire }) ? (TABLES.sumModifiers(OFFICES.modifiers) as ModifierSet) : {}
	const privileges = PRIVILEGES.modifiersOf({ state, empire: scope.empire }).map((entries) => TABLES.sumModifiers(entries) as ModifierSet)
	const own: ModifierSet = MODIFIERS.merge({ sets: [timed === 0 ? {} : { [WEIGHT_KEY]: timed }, office, ...privileges] })
	if (!community.members.includes(scope.empire) || community.active.length === 0) return own
	return MODIFIERS.merge({ sets: [activeEffects({ state }), triggeredEffects({ state, empire: scope.empire }), own] })
}

function lapse({ state }: StateRef): void {
	const { community } = state
	const context = CONDITIONS.empire({ galactic: GALACTIC.world({ state }) })
	const kept = community.active.filter((entry) => {
		const row = RESOLUTIONS.row({ id: entry.id })
		return row === undefined || CONDITIONS.evaluate({ predicate: row.active, context })
	})
	if (kept.length === community.active.length) return
	community.active = kept
	community.revision += 1
}

function expire({ state }: StateRef): void {
	const { community } = state
	GALACTIC_FLAGS.expire({ state })
	ENACTMENT.expire({ state })
	lapse({ state })
	community.flags = community.flags.filter((flag) => flag.until > state.day)
	community.weightEffects = community.weightEffects.filter((effect) => effect.until > state.day)
}

function breach({ state }: StateRef): void {
	const { community } = state
	const watched = community.active.some((entry) => RESOLUTIONS.row({ id: entry.id })?.hasBreach === true)
	const found = watched ? community.members.map((empire) => ({ empire, ids: GALACTIC.breachesOf({ state, empire, base: COMMUNITY_SCOPES.own({ state, empire }) }) })).filter((entry) => entry.ids.length > 0) : []
	if (JSON.stringify(found) === JSON.stringify(community.breaches)) return
	community.breaches = found
	community.revision += 1
}

function month({ state }: StepParams): void {
	expire({ state })
	FORMATION.month({ state })
	CRISIS_STAGE.month({ state })
	if (!state.community.formed) return
	OFFICES.month({ state })
	EMPEROR.month({ state })
	GALACTIC_FOCUS.month({ state })
	breach({ state })
	MEMBERSHIP.expireDepartures({ state })
	MEMBERSHIP.syncFellows({ state })
	SESSION.advance({ state })
	SESSION.refreshCouncil({ state })
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Galactic community", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [],
}

export const COMMUNITY = {
	registration,
	validate: COMMUNITY_COMMANDS.validate,
	apply: COMMUNITY_COMMANDS.apply,
	resolutionActive,
	isMember: MEMBERSHIP.isMember,
	willing: MEMBERSHIP.willing,
	weight: DIPLOMATIC_WEIGHT.of,
	month,
}
