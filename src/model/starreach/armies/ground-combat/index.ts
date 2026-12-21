import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { ROSTER } from "@/model/starreach/armies/roster"
import type { ModsCache } from "@/model/starreach/armies/roster/types"
import type { Army } from "@/model/starreach/armies/types"
import type {
	ApplyStrikesParams,
	DamageParams,
	EngagedParams,
	FoesParams,
	MoraleParams,
	PresentParams,
	RollParams,
	Strike,
	StrikesParams,
	FrontParams,
	CollateralParams,
	WidthParams,
} from "@/model/starreach/armies/ground-combat/types"
import { COLONY } from "@/model/starreach/colonies"
import { COMBAT } from "@/model/starreach/combat"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.armies().constants[0]

function moraleFactor({ army, mods }: MoraleParams): number {
	if (!ROSTER.row({ kind: army.kind }).hasMorale) return 1
	if (army.morale <= 0) return CONSTANTS.brokenMoraleEffect
	if (army.morale < ROSTER.maxMorale({ kind: army.kind, mods }) * CONSTANTS.lowMoraleThreshold) return CONSTANTS.lowMoraleEffect
	return 1
}

function expected({ army, mods }: DamageParams): number {
	return ROSTER.meanDamage({ kind: army.kind, mods }) * moraleFactor({ army, mods })
}

function roll({ army, mods, rng }: RollParams): number {
	return rng.uniform(CONSTANTS.baseDamageMin, CONSTANTS.baseDamageMax) * ROSTER.damageMult({ kind: army.kind, mods }) * moraleFactor({ army, mods })
}

function present({ state, colony }: PresentParams): Army[] {
	return state.armies.armies.filter((army) => army.colony === colony && (army.place === "garrison" || army.place === "landed"))
}

function foesOf({ state, army, armies }: FoesParams): Army[] {
	return armies.filter((other) => other.empire !== army.empire && COMBAT.hostile({ state, a: army.empire, b: other.empire }))
}

function width({ state, colony }: WidthParams): number {
	const size = state.worlds.bodies.size[state.colonies[colony]!.body]!
	return Math.max(CONSTANTS.planetCombatWidthMinimum, Math.floor(CONSTANTS.planetCombatWidthBase + CONSTANTS.planetCombatWidthFromSize * size))
}

function front({ state, colony, armies }: FrontParams): Army[] {
	const limit = width({ state, colony })
	const taken = new Map<number, number>()
	return [...armies]
		.sort((a, b) => a.id - b.id)
		.filter((army) => {
			const count = taken.get(army.empire) ?? 0
			taken.set(army.empire, count + 1)
			return count < limit
		})
}

function strikes({ state, present: armies, cache, rng }: StrikesParams): Strike[] {
	const result: Strike[] = []
	for (const attacker of armies) {
		const foes = foesOf({ army: attacker, armies, state })
		if (foes.length === 0) continue
		const weighted = foes.map((foe) => {
			const frail = foe.health < ROSTER.maxHealth({ kind: foe.kind, mods: ROSTER.mods({ state, empire: foe.empire, cache }) }) * CONSTANTS.groundCombatLowHealthThreshold
			return { v: foe, w: frail ? CONSTANTS.groundCombatLowHealthTargetingWeight : 1 }
		})
		const target = rng.weightedChoice(weighted)!
		const attackerMods = ROSTER.mods({ state, empire: attacker.empire, cache })
		const damage = roll({ army: attacker, mods: attackerMods, rng })
		result.push({ attacker, target, damage, moraleMult: Math.max(0, 1 + (attackerMods["army-morale-damage"] ?? 0)) })
	}
	return result
}

function applyStrikes({ strikes: list }: ApplyStrikesParams): void {
	for (const { attacker, target, damage, moraleMult } of list) {
		target.health -= damage
		if (!ROSTER.row({ kind: target.kind }).hasMorale) continue
		target.morale = Math.max(0, target.morale - damage * CONSTANTS.moraleDamageMult * ROSTER.row({ kind: attacker.kind }).moraleDamage * moraleMult)
	}
}

function collateral({ state, colony, strikes: list, cache, rng }: CollateralParams): void {
	const holder = COLONY.holder({ colony: state.colonies[colony]! })
	const sides = new Map<number, number>()
	for (const { attacker } of list) {
		const kind = ROSTER.row({ kind: attacker.kind })
		if (kind.collateralDamage <= 0 || rng.random() >= CONSTANTS.collateralDamageChance) continue
		const mods = ROSTER.mods({ state, empire: attacker.empire, cache })
		const scale = CONSTANTS.collateralDamageBaseScale * CONSTANTS.planetHealthMax * kind.collateralDamage * Math.max(0, 1 + (mods["army-collateral"] ?? 0))
		sides.set(attacker.empire, (sides.get(attacker.empire) ?? 0) + scale * (attacker.empire === holder ? CONSTANTS.collateralDamageDefenderMult : 1))
	}
	let total = 0
	for (const amount of sides.values()) total += Math.min(amount, CONSTANTS.collateralDamageMaxPerDay * CONSTANTS.planetHealthMax)
	if (total <= 0) return
	DEVASTATION.damage({ state, colony, amount: total })
	const entry = state.colonies[colony]!
	DEVASTATION.ruin({ state, colony: entry, rng })
	DEVASTATION.collateralKill({ state, colony: entry, damage: total, rng })
}

function landedColonies({ state }: EngagedParams): number[] {
	const found = new Set<number>()
	for (const army of state.armies.armies) {
		if (army.place === "landed") found.add(army.colony)
	}
	return [...found]
}

function engaged({ state }: EngagedParams): Set<number> {
	const result = new Set<number>()
	for (const colony of landedColonies({ state })) {
		const armies = present({ state, colony })
		if (armies.some((army) => foesOf({ army, armies, state }).length > 0)) result.add(colony)
	}
	return result
}

function day({ state }: EngagedParams): void {
	const colonies = landedColonies({ state })
	if (colonies.length === 0) return
	const rng = STATE.rng({ state })
	const cache: ModsCache = new Map()
	for (const colony of colonies) {
		const armies = present({ state, colony })
		const list = strikes({ state, present: front({ state, colony, armies }), cache, rng })
		applyStrikes({ strikes: list })
		collateral({ state, colony, strikes: list, cache, rng })
		ROSTER.destroy({ state, armies: armies.filter((army) => army.health <= 0) })
	}
}

export const GROUND_COMBAT = { moraleFactor, expected, roll, engaged, width, day }
