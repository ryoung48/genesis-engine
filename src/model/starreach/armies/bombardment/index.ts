import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { ActorKind } from "@/model/starreach/actors/types"
import { GROUND_COMBAT } from "@/model/starreach/armies/ground-combat"
import { FLAGS } from "@/model/starreach/flags"
import { ORBIT } from "@/model/starreach/armies/orbit"
import { ROSTER } from "@/model/starreach/armies/roster"
import type { Army, PlanetStatus } from "@/model/starreach/armies/types"
import type {
	ArmyHitParams,
	Bombarded,
	BombardStep,
	Bombardier,
	CollectParams,
	ColonyRef,
	EfficiencyParams,
	FleetPowerParams,
	FractionParams,
	KillPopsParams,
	PlanetHitParams,
	RecoverParams,
	ShipStrengthParams,
	StanceParams,
	StrikeParams,
} from "@/model/starreach/armies/bombardment/types"
import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { COLONY } from "@/model/starreach/colonies"
import { COMBAT } from "@/model/starreach/combat"
import { COMPONENTS } from "@/model/starreach/designs/components"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { VOIDWORM_ACTOR } from "@/model/starreach/voidworms/actor" // M39b
import { VOIDWORM_KILLS } from "@/model/starreach/voidworms/kills" // M39b
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { StanceRow } from "@/model/starreach/tables/types"

const TABLE = TABLES.armies()
const CONSTANTS = TABLE.constants[0]
const STANCES = new Map(TABLE.stances.map((row) => [row.id, row]))
const POPS_PER_JOB = TABLES.economy().constants[0].popsPerJob
const RAIDER_KINDS: readonly ActorKind[] = ["marauder", "crisis"]
const ACTOR_STANCES = new Map<ActorKind | "regular", StanceRow["id"]>([
	["marauder", "indiscriminate"], // bombardment_stances/00_bombardment_stances.txt ai_weight: indiscriminate 5 beats selective 1 for a non-default country
	["crisis", "armageddon"], // same file: armageddon (is_crisis_faction) ai_weight 10
])
const POLICY_GROUP = "orbital-bombardment"
const STANCE_PREFIX = "orbital-bombardment-"
const FIRST_STANCE = TABLE.stances[0]!
const VOIDWORM_STANCE = "voidworm-invasion" // M39b bombardment_stances/00_bombardment_stances.txt 360
const VOIDWORM_CRISIS_STANCE = "voidworm-invasion-crisis" // M39b same file 405
const VOIDWORM_RESISTANCE_MODIFIER = "voidworms-bombard-damage" // M39b the purge approach lowers the damage voidworms do to its owner (modifier voidworms_planet_orbital_bombardment_damage)

function stanceOf({ state, empire }: StanceParams): StanceRow {
	if (VOIDWORM_ACTOR.is({ state, empire })) return STANCES.get(VOIDWORM_ACTOR.crisis({ state, empire }) ? VOIDWORM_CRISIS_STANCE : VOIDWORM_STANCE)! // M39b
	const actor = ACTOR_STANCES.get(ACTOR_ROSTER.kindOf({ state, empire }))
	if (actor !== undefined) return STANCES.get(actor)!
	const held = state.policies[empire]?.held[POLICY_GROUP]
	if (held === undefined) return FIRST_STANCE
	return STANCES.get(held.slice(STANCE_PREFIX.length) as StanceRow["id"]) ?? FIRST_STANCE
}

function shipStrength({ state, empire, ship }: ShipStrengthParams): number {
	if (SHIPS.isCivilian(ship.kind)) return 0
	const stats = state.designs[empire]!.designs[ship.design]!.stats
	const health = stats.hull * CONSTANTS.militaryPowerHealthWeight + stats.armor * CONSTANTS.militaryPowerArmorWeight + stats.shield * CONSTANTS.militaryPowerShieldWeight
	const damagePerDay = stats.damagePerTick * COMPONENTS.TICKS_PER_DAY
	return (health * damagePerDay) ** CONSTANTS.militaryPowerExponent * CONSTANTS.militaryPowerScale
}

function power({ state, fleet }: FleetPowerParams): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: fleet.empire } })
	let total = 0
	for (const ship of fleet.ships) total += shipStrength({ state, empire: fleet.empire, ship })
	return total * Math.max(0, 1 + (mods["bombard-damage"] ?? 0))
}

function naval({ state, fleet }: FleetPowerParams): number {
	return fleet.ships.reduce((total, ship) => total + SHIPS.navalSize({ state, empire: fleet.empire, ship }), 0)
}

function efficiency({ size }: EfficiencyParams): number {
	return CONSTANTS.orbitalBombardmentOverFleetFactor ** Math.floor(size / CONSTANTS.orbitalBombardmentFleetBaseSize)
}

function status({ state, colony }: ColonyRef): PlanetStatus | undefined {
	return DEVASTATION.status({ state, colony })
}

function health({ state, colony }: ColonyRef): number {
	return status({ state, colony })?.health ?? CONSTANTS.planetHealthMax
}

function defenders({ state, colony }: ColonyRef): Army[] {
	const holder = COLONY.holder({ colony: COLONY.of({ state, colony }) })
	return state.armies.armies.filter((army) => army.colony === colony && army.empire === holder && (army.place === "garrison" || army.place === "landed"))
}

function collect({ state, engaged }: CollectParams): Bombardier[] {
	const found: Bombardier[] = []
	for (const fleet of state.fleets.fleets) {
		if (fleet.role !== "military" || fleet.travelLeft > 0 || fleet.ships.length === 0) continue
		const worms = VOIDWORM_ACTOR.is({ state, empire: fleet.empire }) // M39b only titans bombard (voidworm_invasion trigger is_ship_size = voidworms_titan)
		if (worms && (!VOIDWORM_ACTOR.crisis({ state, empire: fleet.empire }) || !fleet.ships.some((ship) => ship.kind === "titan"))) continue
		const stance = stanceOf({ state, empire: fleet.empire })
		const raider = !worms && ACTOR_ROSTER.oneOf({ state, empire: fleet.empire, kinds: RAIDER_KINDS }) // marauder raiders and crisis fleets bombard without holding the system (events on_planet_bombarded marauder.103, graygoo.2)
		for (const colony of state.colonies) {
			if (colony.system !== fleet.system) continue
			const holder = COLONY.holder({ colony })
			if (holder === fleet.empire || !COMBAT.hostile({ state, a: fleet.empire, b: holder })) continue
			if (worms && VOIDWORM_ACTOR.immune({ state, empire: holder })) continue // M39b voidworms_bombardment_disabled
			if (!(raider || ORBIT.controls({ state, empire: fleet.empire, system: fleet.system })) || ORBIT.hostileShips({ state, empire: fleet.empire, system: fleet.system })) continue
			if (stance.stopWhenGroundCombat && engaged.has(colony.id)) continue
			if (stance.stopWhenArmiesDead && defenders({ state, colony: colony.id }).length === 0) continue
			const known = found.find((entry) => entry.empire === fleet.empire && entry.colony === colony)
			const added = power({ state, fleet })
			const size = naval({ state, fleet })
			if (known === undefined) found.push({ empire: fleet.empire, colony, power: added, naval: size })
			else {
				known.power += added
				known.naval += size
			}
		}
	}
	for (const entry of found) entry.power *= efficiency({ size: entry.naval })
	return found
}

function hitPlanet({ state, colony, power: total, stance }: PlanetHitParams): PlanetStatus {
	const size = state.worlds.bodies.size[colony.body]!
	const damage = (total * CONSTANTS.orbitalBombardmentPlanetDmgScale * stance.planetDamage) / (1 + size * CONSTANTS.orbitalBombardmentPlanetSizeFactor)
	return DEVASTATION.damage({ state, colony: colony.id, amount: damage })
}

function armyMult({ fraction }: FractionParams): number {
	if (fraction < CONSTANTS.planetHealthIncreaseArmyDamage) return CONSTANTS.planetHealthArmyIncreasedDamageMult
	if (fraction > CONSTANTS.planetHealthProtectArmies) return CONSTANTS.planetHealthArmyProtectedDamageMult
	return 1
}

function hitArmies({ state, colony, power: total, stance, health: current }: ArmyHitParams): void {
	const targets = defenders({ state, colony: colony.id }).filter((army) => army.kind === "defense")
	if (targets.length === 0) return
	const share = (total * CONSTANTS.orbitalBombardmentArmyDmgScale * stance.armyDamage * armyMult({ fraction: current / CONSTANTS.planetHealthMax })) / targets.length
	for (const army of targets) army.health -= share
	ROSTER.destroy({ state, armies: targets.filter((army) => army.health <= 0) })
}

function killPops({ state, colony, stance, status: planet, rng }: KillPopsParams): number {
	if (planet.popCooldown > 0 || planet.health >= CONSTANTS.planetHealthMax * CONSTANTS.planetHealthProtectPops) return 0
	const total = COLONY.totalPops({ groups: colony.groups })
	if (total < stance.minPopsToKill || rng.random() >= stance.killPopChance) return 0
	const amount = Math.min(rng.randint(stance.killPopMin, stance.killPopMax), total - POPS_PER_JOB)
	if (amount <= 0) return 0
	DEVASTATION.cullPops({ colony, amount })
	planet.popCooldown = CONSTANTS.orbitalBombardmentKillPopCooldown
	state.armies.ledger[colony.empire]!.popsKilled += amount
	if (stance.id === VOIDWORM_CRISIS_STANCE) VOIDWORM_KILLS.record({ state, victim: colony.empire, system: colony.system, units: amount }) // M39b
	return amount
}

function strike({ state, bombardier, stance, rng }: StrikeParams): void {
	const { colony } = bombardier
	const resistance = VOIDWORM_ACTOR.is({ state, empire: bombardier.empire }) ? Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire: colony.empire } })[VOIDWORM_RESISTANCE_MODIFIER] ?? 0)) : 1 // M39b
	const total = bombardier.power * resistance * Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "colony", colony: colony.id } })["bombard-damage"] ?? 0))
	const planet = hitPlanet({ state, colony, power: total, stance })
	if (COLONY.developing({ colony })) COLONY.damageDevelopment({ colony, stance: stance.planetDamage })
	hitArmies({ state, colony, power: total, stance, health: planet.health })
	if (defenders({ state, colony: colony.id }).length === 0) FLAGS.raise({ state, empire: bombardier.empire, flag: "has_forced_planet_surrender" }) // M28
	DEVASTATION.ruin({ state, colony, rng })
	SHROUD_OBJECTIVES.count({ state, empire: bombardier.empire, objective: "kill-pop", amount: killPops({ state, colony, stance, status: planet, rng }) })
}

function recover({ state, bombarded }: RecoverParams): void {
	for (const planet of state.armies.planets) {
		if (planet.popCooldown > 0) planet.popCooldown -= 1
		if (bombarded.has(planet.colony)) continue
		planet.quietDays += 1
		if (planet.quietDays >= CONSTANTS.planetHealthRegenDelay) {
			planet.health = Math.min(CONSTANTS.planetHealthMax, planet.health + CONSTANTS.planetHealthRegen)
		}
	}
	state.armies.planets = state.armies.planets.filter((planet) => planet.health < CONSTANTS.planetHealthMax)
}

function day({ state }: BombardStep): Bombarded[] {
	const bombarded = new Set<number>()
	const hits: Bombarded[] = []
	if (state.combat.hostilities.length > 0) {
		const rng = STATE.rng({ state })
		for (const bombardier of collect({ state, engaged: GROUND_COMBAT.engaged({ state }) })) {
			strike({ state, bombardier, stance: stanceOf({ state, empire: bombardier.empire }), rng })
			bombarded.add(bombardier.colony.id)
			hits.push({ colony: bombardier.colony.id, bomber: bombardier.empire })
		}
	}
	recover({ state, bombarded })
	return hits
}

export const BOMBARDMENT = { stanceOf, power, status, health, day }
