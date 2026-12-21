import { LEADER_EFFECTS } from "@/model/starreach/leaders/effects"
import { LEADER_GATES } from "@/model/starreach/leaders/gates"
import type {
	AdoptParams,
	AgeParams,
	AllowedParams,
	AwardParams,
	ChoicesParams,
	CostParams,
	DeathParams,
	DestinyOfferParams,
	DrawTraitsParams,
	HeldParams,
	LifespanParams,
	LevelParams,
	OfferParams,
	PickParams,
	TierParams,
	TierRowsParams,
	UpgradeRowsParams,
} from "@/model/starreach/leaders/progression/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TABLES } from "@/model/starreach/tables"
import type { LeaderTrait, LeaderTraitTier } from "@/model/starreach/tables/types"

const DAYS_PER_YEAR = 360
const TRAIT_CHOICES = 3
const CONSTANTS = TABLES.leaderClasses().constants[0]
const XP_THRESHOLDS = thresholds()
const TRAITS = TABLES.leaderTraits().traits
const TRAIT_BY_ID = new Map(TRAITS.map((trait) => [trait.id, trait]))
const UPGRADED_FROM = new Map<string, string[]>()
for (const trait of TRAITS) for (const base of trait.replaces) UPGRADED_FROM.set(base, [...(UPGRADED_FROM.get(base) ?? []), trait.id])

function thresholds(): number[] {
	const { leaderExperienceRequirementBaseValue: base, leaderExperienceRequirementScaleValue: scale, leaderBaseSkillCap } = CONSTANTS
	let required = 0
	let total = 0
	return Array.from({ length: leaderBaseSkillCap - 1 }, (_, index) => {
		required += base + scale * (index + 1)
		total += required
		return total
	})
}

function held({ traits, tier }: HeldParams): number {
	return traits.filter((id) => TRAIT_BY_ID.get(id)?.tier === tier).length
}

function allowed({ scope, row }: AllowedParams): boolean {
	const { subject } = scope
	const owned = subject.traits
	if (!row.classes.includes(subject.class) || owned.includes(row.id)) return false
	if (row.opposites.some((opposite) => owned.includes(opposite))) return false
	if (owned.some((id) => TRAIT_BY_ID.get(id)?.opposites.includes(row.id))) return false
	if (row.replaces.length > 0 && !row.replaces.some((base) => owned.includes(base))) return false
	if ((UPGRADED_FROM.get(row.id) ?? []).some((next) => owned.includes(next))) return false
	return LEADER_GATES.holds({ scope, predicate: row.potential })
}

function tierRows({ scope, tier }: TierRowsParams): LeaderTrait[] {
	return TRAITS.filter((row) => row.tier === tier && row.replaces.length === 0 && allowed({ scope, row }))
}

function upgradeRows({ scope }: UpgradeRowsParams): LeaderTrait[] {
	return TRAITS.filter((row) => row.tier !== "negative" && row.replaces.length > 0 && allowed({ scope, row }))
}

function pick({ scope, rows, rng, count }: PickParams): string[] {
	const options = rows.map((row) => ({ v: row.id, w: LEADER_GATES.weight({ scope, weight: row.weight }) }))
	return rng.weightedSample(
		options.filter((option) => option.w > 0),
		count,
	)
}

function drawTraits({ state, empire, subject, tier, rng, count }: DrawTraitsParams): string[] {
	const scope = LEADER_GATES.scope({ state, empire, subject, pool: true })
	return pick({ scope, rows: tierRows({ scope, tier }), rng, count })
}

function age({ state, leader }: AgeParams): number {
	return (state.day - leader.birthDay) / DAYS_PER_YEAR
}

function cost({ level }: CostParams): number {
	const steps = level - 1
	return CONSTANTS.leaderCostBase + CONSTANTS.leaderCostSquared * steps * steps + CONSTANTS.leaderCostLinear * steps
}

function levelOf({ xp }: LevelParams): number {
	let level = 1
	while (level < CONSTANTS.leaderBaseSkillCap && xp >= XP_THRESHOLDS[level - 1]!) level += 1
	return level
}

function annualDeathChance({ age: years, lifespanBonus }: DeathParams): number {
	const deathAge = CONSTANTS.leaderLifespanDeathChanceAge + lifespanBonus
	if (years <= deathAge) return 0
	const highAge = CONSTANTS.leaderLifespanHighDeathChanceAge * deathAge
	const base = CONSTANTS.leaderLifespanDeathChanceInc * (Math.min(years, highAge) - deathAge)
	return base + (years > highAge ? CONSTANTS.leaderLifespanHighDeathChanceInc * (years - highAge) : 0)
}

function openTier({ scope }: TierParams): LeaderTraitTier | null {
	const { traits, level } = scope.subject
	if (held({ traits, tier: "basic" }) < CONSTANTS.maxBasicTraits) return "basic"
	if (held({ traits, tier: "subclass" }) === 0 && level >= CONSTANTS.leaderSubclassChoiceLevel && tierRows({ scope, tier: "subclass" }).length > 0) return "subclass"
	if (held({ traits, tier: "destiny" }) === 0 && level >= CONSTANTS.leaderDestinyChoiceLevel && tierRows({ scope, tier: "destiny" }).length > 0) return "destiny" // M42
	if (level >= CONSTANTS.leaderSubclassChoiceLevel && held({ traits, tier: "veteran" }) < CONSTANTS.maxVeteranTraits) return "veteran"
	return null
}

function lifespanBonus({ state, empire, leader }: LifespanParams): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	return (mods["leader-lifespan"] ?? 0) + (LEADER_EFFECTS.selfMods({ state, empire, leader })["leader-lifespan"] ?? 0) + CONSTANTS.leaderLifespanDeathChanceAge * (mods["leader-lifespan-mult"] ?? 0)
}

function choices({ state, empire }: ChoicesParams): number {
	return TRAIT_CHOICES + Math.round(MODIFIERS.of({ state, scope: { kind: "empire", empire } })["leader-trait-options"] ?? 0)
}

function subclassOffer({ scope }: TierParams): string[] {
	return tierRows({ scope, tier: "subclass" })
		.map((row) => ({ id: row.id, weight: LEADER_GATES.weight({ scope, weight: row.weight }) }))
		.sort((a, b) => b.weight - a.weight)
		.map((entry) => entry.id)
}

function destinyOffer({ scope, rng }: DestinyOfferParams): string[] {
	const rows = tierRows({ scope, tier: "destiny" })
	const ethic = pick({ scope, rows: rows.filter((row) => row.ethicDestiny), rng, count: 1 })
	return [...ethic, ...pick({ scope, rows: rows.filter((row) => !ethic.includes(row.id)), rng, count: CONSTANTS.numDestinyTraitOptions - ethic.length })]
}

function makeOffer({ state, empire, leader, choices: count, rng }: OfferParams): void {
	if (leader.offer.length > 0) return
	const scope = LEADER_GATES.scope({ state, empire, subject: leader, pool: false })
	const tier = openTier({ scope })
	if (tier === "subclass") {
		leader.offer = subclassOffer({ scope })
		return
	}
	if (tier === "destiny") {
		leader.offer = destinyOffer({ scope, rng }) // M42
		return
	}
	const rows = [...upgradeRows({ scope }), ...(tier === null ? [] : tierRows({ scope, tier }))]
	leader.offer = pick({ scope, rows, rng, count })
}

function adopt({ leader, trait }: AdoptParams): void {
	const row = TRAIT_BY_ID.get(trait)
	leader.traits = leader.traits.filter((id) => !(row?.replaces.includes(id) ?? false))
	leader.traits.push(trait)
}

function award({ state, empire, leader, amount, choices: count, rng }: AwardParams): void {
	leader.xp += amount
	const level = levelOf({ xp: leader.xp })
	for (let next = leader.level + 1; next <= level; next++) {
		leader.level = next
		makeOffer({ state, empire, leader, choices: count, rng })
	}
}

export const PROGRESSION = { DAYS_PER_YEAR, XP_THRESHOLDS, TRAIT_CHOICES, TRAIT_BY_ID, choices, age, cost, levelOf, annualDeathChance, lifespanBonus, award, drawTraits, adopt, allowed, pick }
