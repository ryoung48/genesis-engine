import { CONDITIONS } from "@/model/starreach/conditions"
import type { EmpireContext } from "@/model/starreach/conditions/types"
import { GALACTIC } from "@/model/starreach/diplomacy/community/galactic"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { GOVERNMENT } from "@/model/starreach/government"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type {
	AreaQuery,
	DrawQuery,
	EmpireQuery,
	TierGateParams,
	TierWeightQuery,
	WeightQuery,
} from "@/model/starreach/research/offers/types"
import { POOR_TARGETS } from "@/model/starreach/research/poor-targets"
import { TREE } from "@/model/starreach/research/tree"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const DAYS_PER_YEAR = 360
const PERSONALITIES = new Map<string, string[]>([TABLES.diplomacy().fallbackPersonality[0], ...TABLES.diplomacy().personalities].map((row) => [row.id, row.behaviours]))

const SHIP_ROLES = new Map<string | undefined, string[]>(TABLES.ships().doctrines.map((row) => [row.id, row.roles.flatMap(({ hull, shares }) => shares.map(({ role }) => `${hull}:${role}`))]))

function ownedShare({ state, empire }: EmpireQuery): number {
	const owners = state.galaxy.systemOwner
	let owned = 0
	for (let system = 0; system < owners.length; system++) if (owners[system] === empire) owned++
	return owned / Math.max(1, owners.length)
}

function context({ state, empire }: EmpireQuery): EmpireContext {
	return MODIFIERS.memo({ key: `offer-context:${empire}`, compute: () => build({ state, empire }) })
}

function build({ state, empire }: EmpireQuery): EmpireContext {
	const base = EMPIRE_TYPES.context({
		species: state.species[empire]!,
		government: state.governments[empire]!,
		origin: state.empireTypes[empire]!.origin,
	})
	const traditions = state.traditions[empire]
	const preferences = state.designs[empire]?.preferences
	const poor = POOR_TARGETS.of({ state, empire }) // M50
	const roster = state.leaders[empire]?.roster ?? []
	const ruler = roster.find((leader) => leader.isRuler)
	const council = roster.filter((leader) => leader.isRuler || leader.council !== "")
	const held = state.governments[empire]?.ethics.map((id) => GOVERNMENT.baseEthic({ id })) ?? []
	return {
		...base,
		techs: state.techs[empire] ?? [],
		traditions: traditions?.marks ?? [],
		ascensionPerks: traditions?.perks ?? [],
		policyFlags: state.policies[empire]?.flags ?? [],
		hasFederation: state.federations.list.some((federation) => federation.members.includes(empire)),
		rulerEthic: ruler?.ethic ?? "",
		councilEthics: council.map((leader) => leader.ethic),
		councilTraits: council.flatMap((leader) => leader.traits),
		rulerInEmpire: ruler === undefined || held.includes(ruler.ethic),
		builtMegastructure: state.megastructures.sites.some((site) => site.empire === empire && site.stage !== ""),
		poorHabitabilityBorder: poor.border, // M50
		poorHabitabilityOwned: poor.owned,
		inCommunity: state.community.members.includes(empire),
		communityFormed: state.community.formed,
		onCouncil: state.community.council.includes(empire),
		activeResolutions: state.community.active.map((entry) => entry.id),
		resolutionFlags: state.community.flags.filter((flag) => flag.empire === empire).map((flag) => flag.flag),
		galactic: GALACTIC.context({ state, empire, base }),
		personality: state.relations.personalities[empire] ?? "",
		weaponPreference: preferences?.weapon ?? "",
		shipRoles: SHIP_ROLES.get(preferences?.doctrine) ?? [],
		armorRatio: preferences?.armorRatio ?? 0,
		shieldsRatio: preferences?.shieldsRatio ?? 0,
		behaviours: PERSONALITIES.get(state.relations.personalities[empire] ?? "") ?? [],
		yearsPassed: Math.floor(state.day / DAYS_PER_YEAR),
		galaxyPercentage: ownedShare({ state, empire }), // M41
		relics: (state.relics.holdings[empire]?.held ?? []).map((entry) => entry.relic), // M29b
		flags: state.flags[empire] ?? {},
	}
}

function count({ state, empire, area }: AreaQuery): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "area", empire, area } }) as Record<string, number | undefined>
	return TREE.constants.numTechAlternatives + Math.floor(mods["tech-alternatives"] ?? 0)
}

function tierUnlocked({ researched, area, tier }: TierGateParams): boolean {
	const needed = TREE.tier(tier).previouslyUnlocked
	return needed === 0 || TREE.countInArea({ researched, area, tier: tier - 1 }) >= needed
}

function tierWeight({ state, empire, tier }: TierWeightQuery): number {
	const row = TREE.tier(tier)
	if (row.boost.source === "tier") {
		const researched = state.techs[empire] ?? []
		return row.weightBase + row.boost.mult * TREE.countOfTier({ researched, tier: row.boost.tier })
	}
	if (row.boost.source === "repeatables") {
		const levels = Object.values(state.research[empire]?.repeatables ?? {})
		return row.weightBase + row.boost.mult * levels.reduce((sum, value) => sum + value, 0)
	}
	return row.weightBase
}

function weightOf({ state, empire, id }: WeightQuery): number {
	const row = TREE.tech({ id }) ?? TREE.repeatable({ id })
	if (row === undefined) return 0
	const base = CONDITIONS.weight({ weight: row.weight, context: context({ state, empire }) })
	const mods = MODIFIERS.of({ state, scope: { kind: "area", empire, area: row.area } })
	const bonus = (mods[`draw-chance:${row.category}`] ?? 0) + ("rare" in row && row.rare ? mods["rare-tech-draw-chance"] ?? 0 : 0)
	return Math.max(0, base) * Math.max(0, 1 + bonus) * tierWeight({ state, empire, tier: row.tier })
}

function eligible({ state, empire, area }: AreaQuery): string[] {
	const researched = state.techs[empire] ?? []
	const known = new Set(researched)
	const ctx = context({ state, empire })
	const found: string[] = []
	for (const row of [...TREE.techs, ...TREE.repeatables]) {
		if (row.area !== area || known.has(row.id)) continue
		if (!row.prerequisites.every((id) => known.has(id))) continue
		if (!tierUnlocked({ researched, area, tier: row.tier })) continue
		if (!CONDITIONS.evaluate({ predicate: row.potential, context: ctx })) continue
		if (CONDITIONS.weight({ weight: row.weight, context: ctx }) <= 0) continue
		found.push(row.id)
	}
	return found
}

function injected({ state, empire, area }: AreaQuery): string[] {
	const known = new Set(state.techs[empire] ?? [])
	return (state.research[empire]?.options ?? []).filter((id) => {
		const row = TREE.tech({ id })
		return row !== undefined && row.area === area && !known.has(id) && row.prerequisites.every((need) => known.has(need))
	})
}

function draw({ state, empire, area, count: wanted, exclude, previous }: DrawQuery): string[] {
	const pool = eligible({ state, empire, area })
		.filter((id) => !exclude.includes(id))
		.map((id) => ({ v: id, w: weightOf({ state, empire, id }) * (previous.includes(id) ? TREE.constants.techWeightPreviousOption : 1) }))
		.filter((entry) => entry.w > 0)
	return STATE.rng({ state }).weightedSample(pool, wanted)
}

function redraw({ state, empire, area }: AreaQuery): void {
	const progress = state.research[empire]!.areas[area]
	const extra = injected({ state, empire, area })
	progress.offers = [...extra, ...draw({ state, empire, area, count: count({ state, empire, area }), exclude: extra, previous: progress.offers })]
}

function topUp({ state, empire, area }: AreaQuery): void {
	const progress = state.research[empire]!.areas[area]
	const extra = injected({ state, empire, area })
	const missing = count({ state, empire, area }) - progress.offers.filter((id) => !extra.includes(id)).length
	for (const id of extra) if (!progress.offers.includes(id)) progress.offers.push(id)
	if (missing <= 0) return
	progress.offers.push(...draw({ state, empire, area, count: missing, exclude: progress.offers, previous: [] }))
}

export const OFFERS = { context, count, eligible, injected, weightOf, draw, redraw, topUp, tierUnlocked }
