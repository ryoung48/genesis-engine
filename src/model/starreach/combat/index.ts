import { NOMAD_LEVELS } from "@/model/starreach/nomads/levels"
import { CRAFT } from "@/model/starreach/combat/craft"
import { NOMAD_ARMS } from "@/model/starreach/nomads/arms" // M37b
import { NOMAD_STATIONS } from "@/model/starreach/nomads/stations"
import type { StationShot } from "@/model/starreach/nomads/stations/types"
import { FIREPOWER } from "@/model/starreach/combat/firepower"
import { DISENGAGE } from "@/model/starreach/combat/disengage"
import { SHIP_RANKS } from "@/model/starreach/combat/ranks"
import { DETECTION } from "@/model/starreach/detection"
import { COMPONENTS } from "@/model/starreach/designs/components"
import { DESIGN_LAYERS } from "@/model/starreach/designs/layers"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierSet, WeaponClass } from "@/model/starreach/modifiers/types"
import { STATE } from "@/model/starreach/state"
import { VOIDWORM_ACTOR } from "@/model/starreach/voidworms/actor" // M39b
import { TABLES } from "@/model/starreach/tables"
import type { StepParams, DomainRegistration } from "@/model/starreach/tick/registry/types"
import type {
	ApplyParams,
	ArmedParams,
	Reach,
	ReachParams,
	RegenShipParams,
	CleanupParams,
	CombatParams,
	CraftHitsParams,
	Destruction,
	EmpireModsParams,
	FleetModsParams,
	FireArkshipParams,
	FireOutpostParams,
	FireParams,
	GuidedLoad,
	HangarHitsParams,
	HasHangarsParams,
	Hit,
	HitChanceParams,
	HostileParams,
	HostileSystemsParams,
	RegenerateParams,
	SetHostileParams,
	ShipTarget,
	StrikeParams, // M47
	ShipTargetsParams,
	SystemBattleParams,
	SystemFleets,
	Target,
	TargetsParams,
	VolleyParams,
	WeightParams,
	WeightedTarget,
	XpParams,
} from "@/model/starreach/combat/types"

const COMBAT_TICKS_PER_DAY = COMPONENTS.TICKS_PER_DAY
const LOW_HEALTH_FRACTION = 0.5
const LOW_HEALTH_TARGET_WEIGHT = 1.5
const REPAIR_PER_MONTH = 0.1
const REGEN_RATING_PER_VALUE = 100
const REGEN_FRACTION_PER_RATING = 0.0001
const OUT_OF_COMBAT_REGEN_MULT = 5
const NO_RANGE_MULT = 0
const BIO_ARMOR_REGEN_THRESHOLD = TABLES.bioShips().constants[0].armorRegenThreshold // M36
const DIRECT_WEAPON: Hit["weapon"] = { hullDamage: 1, shieldDamage: 1, shieldPenetration: 0, armorDamage: 1, armorPenetration: 0 } // M47
const STARBASE_FIRE_RATE_MULT = TABLES.starbases().constants[0]!.starbaseFireRateMult

function pairOf({ a, b }: HostileParams): [number, number] {
	return a < b ? [a, b] : [b, a]
}

function hostile(params: HostileParams): boolean {
	const [a, b] = pairOf(params)
	return params.state.combat.hostilities.some((entry) => entry.a === a && entry.b === b)
}

function hostileSystems({ state, empire }: HostileSystemsParams): Set<number> {
	const foes = new Set<number>()
	for (const entry of state.combat.hostilities) {
		if (entry.a === empire) foes.add(entry.b)
		else if (entry.b === empire) foes.add(entry.a)
	}
	foes.delete(empire)
	const found = new Set<number>()
	if (foes.size === 0) return found
	for (const fleet of state.fleets.fleets) {
		if (foes.has(fleet.empire)) found.add(fleet.system)
	}
	for (const outpost of state.territory.outposts) {
		if (outpost.hp > 0 && foes.has(outpost.empire)) found.add(outpost.system)
	}
	for (const arkship of state.actors.nomads.arkships) { // M37b
		if (!arkship.disabled && foes.has(arkship.empire)) found.add(arkship.system)
	}
	for (const station of state.actors.nomads.waystations) { // M38g
		if (!station.disabled && station.hull > 0 && foes.has(station.empire)) found.add(station.system)
	}
	return found
}

function setHostile({ state, a, b, hostile: on }: SetHostileParams): void {
	const [low, high] = pairOf({ state, a, b })
	const { hostilities } = state.combat
	const index = hostilities.findIndex((entry) => entry.a === low && entry.b === high)
	if (on && index === -1) hostilities.push({ a: low, b: high })
	if (!on && index !== -1) hostilities.splice(index, 1)
}

function empireMods({ state, empire, cache }: EmpireModsParams): ModifierSet {
	const known = cache.get(empire)
	if (known !== undefined) return known
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	cache.set(empire, mods)
	return mods
}

function weightOf({ layers, max }: WeightParams): number {
	return layers.hull < max.hull * LOW_HEALTH_FRACTION ? LOW_HEALTH_TARGET_WEIGHT : 1
}

function hitChance({ weapon, tracking, evasion }: HitChanceParams): number {
	return Math.min(1, Math.max(0, weapon.accuracy - Math.max(0, evasion - (weapon.tracking + tracking))))
}

function armed({ state, fleet }: ArmedParams): boolean {
	return fleet.ships.some((ship) => ship.design >= 0 && state.designs[fleet.empire]!.designs[ship.design]!.stats.damagePerTick > 0)
}

function shipTargets({ state, fleets, cache }: ShipTargetsParams): ShipTarget[] {
	const targets: ShipTarget[] = []
	for (const fleet of fleets) {
		const mods = empireMods({ state, empire: fleet.empire, cache })
		const evasionMod = mods["ship-evasion"] ?? 0
		const evasionMult = Math.max(0, 1 + (mods["ship-evasion-mult"] ?? 0))
		for (const ship of fleet.ships) {
			const base = ship.design >= 0 ? state.designs[fleet.empire]!.designs[ship.design]!.stats.evasion : 0
			const rank = SHIP_RANKS.rowOf({ ship }).evasion
			const stats = ship.design >= 0 ? state.designs[fleet.empire]!.designs[ship.design]!.stats : undefined
			targets.push({
				kind: "ship",
				fleet,
				ship,
				evasion: Math.min(1, Math.max(0, base * evasionMult + evasionMod + rank)),
				hold: stats?.holdRange ?? 0,
				kites: stats?.kites ?? false,
				hardening: { shield: stats?.shieldHardening ?? 0, armor: stats?.armorHardening ?? 0 },
			})
		}
	}
	return targets
}

function enemyTargets({ state, empire, fleets, system, cache }: TargetsParams): Target[] {
	const enemies = fleets.filter((fleet) => fleet.empire !== empire && hostile({ state, a: empire, b: fleet.empire }) && DETECTION.visible({ state, viewer: empire, fleet })) // M21 cloaked fleets are untargetable below detection
	const ships = shipTargets({ state, fleets: enemies, cache })
	if (ships.length > 0) return ships
	const stations: Target[] = state.territory.outposts
		.filter((outpost) => outpost.system === system && outpost.hp > 0 && outpost.empire !== empire && hostile({ state, a: empire, b: outpost.empire }))
		.map((outpost) => ({ kind: "outpost", outpost, evasion: 0 }))
	const arks: Target[] = state.actors.nomads.arkships // M37b
		.filter((arkship) => arkship.system === system && !arkship.disabled && arkship.empire !== empire && hostile({ state, a: empire, b: arkship.empire }))
		.map((arkship) => ({ kind: "arkship", arkship, evasion: NOMAD_ARMS.evasionOf({ arkship }) }))
	const waystations: Target[] = state.actors.nomads.waystations // M38g waystations are starbases that can be disabled (00_waystations.txt can_disable, stay_disabled)
		.filter((station) => station.system === system && !station.disabled && station.hull > 0 && station.empire !== empire && hostile({ state, a: empire, b: station.empire }))
		.map((station) => ({ kind: "waystation", station, evasion: 0 }))
	return [...stations, ...arks, ...waystations]
}

function targetHold(target: Target): number {
	return target.kind === "ship" ? target.hold : 0
}

function targetKites(target: Target): boolean {
	return target.kind === "ship" && target.kites
}

function reachable({ reach, range }: ReachParams): readonly WeightedTarget[] {
	const known = reach.byRange.get(range)
	if (known !== undefined) return known
	let inRange = reach.all.filter((entry) => targetHold(entry.v) <= range)
	if (inRange.length === 0 && reach.all.length > 0) {
		const chased = reach.all.filter((entry) => !targetKites(entry.v))
		const pool = chased.length > 0 ? chased : reach.all
		const nearest = Math.min(...pool.map((entry) => targetHold(entry.v)))
		inRange = pool.filter((entry) => targetHold(entry.v) <= nearest)
	}
	reach.byRange.set(range, inRange)
	return inRange
}

function craftHits({ ship, mods, tracking, power, accuracy, engagementMult, craftCooldown, weighted, rng }: CraftHitsParams): Hit[] {
	const hits: Hit[] = []
	for (const { pool, row } of CRAFT.activeOf({ ship })) {
		const target = rng.weightedChoice(reachable({ reach: weighted, range: row.range * (1 + engagementMult) }))
		if (target === undefined) return hits
		const chance = hitChance({ weapon: { accuracy: (row.accuracy + accuracy) * Math.max(0, 1 + (mods["ship-accuracy-mult"] ?? 0)), tracking: row.tracking }, tracking, evasion: target.evasion })
		const damage = (pool.alive * ((row.minDamage + row.maxDamage) / 2) * chance * power * FIREPOWER.ofClass({ mods, weaponClass: "strike-craft" })) / (row.cooldown * (1 + craftCooldown))
		hits.push({
			target,
			weapon: COMPONENTS.craftMultipliers({ craft: row }),
			damage,
			shooter: ship,
			guided: { health: pool.alive * row.health, pool },
		})
	}
	return hits
}

function volley({ shooter, mods, weapons, tracking, power, accuracy, rangeMult, explosiveDamage, starbaseDamage, mandibleDamage, armorDamage, weighted, rng }: VolleyParams): Hit[] {
	const hits: Hit[] = []
	for (const group of weapons) {
		const weapon = COMPONENTS.weapon({ id: group.component })
		if (weapon.size === "point-defense") continue
		const target = rng.weightedChoice(reachable({ reach: weighted, range: weapon.range * (1 + rangeMult + (mods["weapon-range"] ?? 0)) }))
		if (target === undefined) return hits
		const chance = hitChance({ weapon: { accuracy: (weapon.accuracy + accuracy) * Math.max(0, 1 + (mods["ship-accuracy-mult"] ?? 0)), tracking: weapon.tracking }, tracking, evasion: target.evasion })
		const shots = group.count * (COMBAT_TICKS_PER_DAY / weapon.cooldown)
		const kindMult = (weapon.damageType === "explosive" ? 1 + explosiveDamage : 1) * (target.kind === "outpost" || target.kind === "waystation" ? 1 + starbaseDamage : 1)
		const damage = shots * COMPONENTS.averageDamage({ weapon }) * chance * power * kindMult * FIREPOWER.ofClass({ mods, weaponClass: weapon.damageType as WeaponClass }) * (weapon.line === "mandible" ? 1 + mandibleDamage : 1)
		const guided: GuidedLoad | null = weapon.projectileHealth > 0 ? { health: shots * weapon.projectileHealth, pool: null } : null
		hits.push({ target, weapon: armorDamage === 0 ? weapon : { ...weapon, armorDamage: weapon.armorDamage * (1 + armorDamage) }, damage, shooter, guided })
	}
	return hits
}

function fleetMods({ state, fleet, cache }: FleetModsParams): ModifierSet {
	return MODIFIERS.merge({
		sets: [empireMods({ state, empire: fleet.empire, cache }), MODIFIERS.of({ state, scope: { kind: "fleet", fleet: fleet.id } })],
	})
}

function fire({ state, fleet, weighted, cache, rng }: FireParams): Hit[] {
	const mods = fleetMods({ state, fleet, cache })
	const worms = weighted.all.length > 0 && weighted.all.every((entry) => entry.v.kind === "ship" && VOIDWORM_ACTOR.is({ state, empire: entry.v.fleet.empire })) // M39b damage_vs_country_type_voidworms(_crisis)_mult
	const power = FIREPOWER.shared({ mods }) * (worms ? Math.max(0, 1 + (mods["damage-vs-voidworms"] ?? 0)) : 1)
	const hits: Hit[] = []
	for (const ship of fleet.ships) {
		if (ship.design < 0) continue
		const design = state.designs[fleet.empire]!.designs[ship.design]!
		const { stats } = design
		const shipPower = power * FIREPOWER.ofShip({ mods, ship, stats })
		hits.push(
			...volley({
				shooter: ship,
				mods,
				weapons: design.weapons,
				tracking: stats.tracking,
				power: shipPower,
				accuracy: stats.accuracy,
				rangeMult: stats.rangeMult,
				explosiveDamage: stats.explosiveDamage,
				starbaseDamage: stats.starbaseDamage,
				mandibleDamage: stats.mandibleDamage,
				armorDamage: stats.armorDamage,
				weighted,
				rng,
			}),
		)
		hits.push(...craftHits({ ship, mods, tracking: stats.tracking, power: shipPower, accuracy: stats.accuracy, engagementMult: stats.engagementMult, craftCooldown: stats.craftCooldown, weighted, rng }))
	}
	return hits
}

function hangarHits({ craft, mods, power, weighted, rng }: HangarHitsParams): Hit[] {
	const hits: Hit[] = []
	for (const id of craft) {
		const row = COMPONENTS.craft({ id })
		const target = rng.weightedChoice(reachable({ reach: weighted, range: row.range }))
		if (target === undefined) return hits
		const chance = hitChance({ weapon: { accuracy: row.accuracy, tracking: row.tracking }, tracking: 0, evasion: target.evasion })
		const damage = (row.count * ((row.minDamage + row.maxDamage) / 2) * chance * power * FIREPOWER.ofClass({ mods, weaponClass: "strike-craft" })) / row.cooldown
		hits.push({ target, weapon: COMPONENTS.craftMultipliers({ craft: row }), damage, shooter: null, guided: { health: row.count * row.health, pool: null } })
	}
	return hits
}

function hasHangars({ state, outpost }: HasHangarsParams): boolean {
	return (state.starbases.bases.find((base) => base.system === outpost.system)?.derived.hangars.length ?? 0) > 0
}

function fireOutpost({ state, outpost, weighted, cache, rng }: FireOutpostParams): Hit[] {
	const mods = empireMods({ state, empire: outpost.empire, cache })
	const power = FIREPOWER.shared({ mods }) * (1 + STARBASE_FIRE_RATE_MULT) * Math.max(0, 1 + (mods["station-damage"] ?? 0))
	const derived = state.starbases.bases.find((base) => base.system === outpost.system)?.derived // M21 station range and hangars
	const hits = volley({
		shooter: null,
		mods,
		weapons: outpost.weapons,
		tracking: 0,
		power,
		accuracy: 0,
		rangeMult: NO_RANGE_MULT + (derived?.weaponRange ?? 0),
		explosiveDamage: 0,
		starbaseDamage: 0,
		mandibleDamage: 0,
		armorDamage: 0,
		weighted,
		rng,
	})
	if (derived !== undefined) hits.push(...hangarHits({ craft: derived.hangars, mods, power, weighted, rng }))
	return hits
}

function fireArkship({ state, arkship, weighted, cache, rng }: FireArkshipParams): Hit[] { // M37b
	const mods = empireMods({ state, empire: arkship.empire, cache })
	const level = NOMAD_LEVELS.of({ level: arkship.level })
	return volley({
		shooter: null,
		mods,
		weapons: arkship.weapons,
		tracking: 0,
		power: FIREPOWER.shared({ mods }) * (1 + (level.innate.fireRate ?? 0)),
		accuracy: 0,
		rangeMult: NO_RANGE_MULT + (level.innate.range ?? 0),
		explosiveDamage: 0,
		starbaseDamage: 0,
		mandibleDamage: 0,
		armorDamage: 0,
		weighted,
		rng,
	})
}

function applyHit({ hit }: ApplyParams): void {
	const { target, weapon, damage } = hit
	if (target.kind === "ship") return DESIGN_LAYERS.hit({ layers: target.ship.layers, weapon, damage, hardening: target.hardening })
	if (target.kind === "arkship") return DESIGN_LAYERS.hit({ layers: target.arkship.layers, weapon, damage, hardening: DESIGN_LAYERS.NO_HARDENING })
	if (target.kind === "waystation") {
		const layers = { shield: 0, armor: target.station.armor, hull: target.station.hull } // M38g
		DESIGN_LAYERS.hit({ layers, weapon, damage, hardening: DESIGN_LAYERS.NO_HARDENING })
		target.station.armor = layers.armor
		target.station.hull = layers.hull
		return
	}
	const layers = { shield: 0, armor: target.outpost.armor, hull: target.outpost.hp }
	DESIGN_LAYERS.hit({ layers, weapon, damage, hardening: DESIGN_LAYERS.NO_HARDENING })
	target.outpost.armor = layers.armor
	target.outpost.hp = layers.hull
}

function battle({ state, system, fleets, cache, rng, fought, hits, shots }: SystemBattleParams): void {
	const volleys: Hit[] = []
	const empires = new Set(fleets.map((fleet) => fleet.empire))
	for (const outpost of state.territory.outposts) {
		if (outpost.system === system && outpost.hp > 0) empires.add(outpost.empire)
	}
	const arkships = state.actors.nomads.arkships.filter((arkship) => arkship.system === system && !arkship.disabled) // M37b
	for (const arkship of arkships) empires.add(arkship.empire)
	for (const empire of empires) {
		const attackers = fleets.filter((fleet) => fleet.empire === empire && fleet.role === "military" && armed({ state, fleet }))
		const batteries = state.territory.outposts.filter(
			(outpost) => outpost.system === system && outpost.empire === empire && outpost.hp > 0 && (outpost.weapons.length > 0 || hasHangars({ state, outpost })),
		)
		const decks = arkships.filter((arkship) => arkship.empire === empire && arkship.weapons.length > 0) // M37b
		if (attackers.length === 0 && batteries.length === 0 && decks.length === 0) continue
		const targets = enemyTargets({ state, empire, fleets, system, cache })
		if (targets.length === 0) continue
		const first = volleys.length
		const weighted: Reach = {
			all: targets.map((target) => ({
				v: target,
				w: target.kind === "ship" ? weightOf({ layers: target.ship.layers, max: target.ship.max }) : 1,
			})),
			byRange: new Map(),
		}
		for (const fleet of attackers) {
			fought.add(fleet.id)
			volleys.push(...fire({ state, fleet, weighted, cache, rng }))
		}
		for (const outpost of batteries) volleys.push(...fireOutpost({ state, outpost, weighted, cache, rng }))
		for (const arkship of decks) volleys.push(...fireArkship({ state, arkship, weighted, cache, rng })) // M37b
		for (const target of targets) if (target.kind === "ship") fought.add(target.fleet.id)
		for (const hit of volleys.slice(first)) if (hit.target.kind === "waystation") shots.push({ station: hit.target.station, empire }) // M38g
	}
	if (volleys.some((hit) => hit.guided !== null)) {
		const capacity = new Map<number, number>()
		for (const empire of empires) capacity.set(empire, CRAFT.pointDefense({ state, fleets, empire }))
		CRAFT.intercept({ hits: volleys, capacity })
	}
	hits.push(...volleys)
}

function award({ hits, fought, previous, state }: XpParams): void {
	for (const hit of hits) {
		if (hit.shooter !== null) SHIP_RANKS.award({ ship: hit.shooter, xp: hit.damage * SHIP_RANKS.SHIP_XP_PER_DAMAGE })
	}
	for (const id of fought) {
		if (previous.has(id)) continue
		for (const ship of FLEETS.find({ state, id })!.ships) SHIP_RANKS.award({ ship, xp: SHIP_RANKS.SHIP_XP_PER_BATTLE })
	}
}

function cleanup({ state, hits }: CleanupParams): Destruction[] {
	const destroyed: Destruction[] = []
	const touched = new Set<number>()
	for (const hit of hits) {
		if (hit.target.kind === "ship") touched.add(hit.target.fleet.id)
	}
	for (const id of touched) {
		const fleet = FLEETS.find({ state, id })!
		const survivors = fleet.ships.filter((ship) => ship.layers.hull > 0)
		if (survivors.length === fleet.ships.length) continue
		for (const ship of fleet.ships) {
			if (ship.layers.hull > 0) continue
			const cost = SHIPS.spec({ state, empire: fleet.empire, kind: ship.kind, design: ship.design }).cost
			destroyed.push({ empire: fleet.empire, system: fleet.system, kind: ship.kind, alloys: cost.alloys ?? 0, navalSize: SHIPS.navalSize({ state, empire: fleet.empire, ship }) })
		}
		fleet.ships = survivors
		if (survivors.length === 0) FLEETS.remove({ state, fleet })
	}
	for (const empire of new Set(destroyed.map((entry) => entry.empire))) SHIPS.refreshUpkeep({ state, empire })
	for (const hit of hits) if (hit.target.kind === "arkship" && hit.target.arkship.layers.hull <= 0) NOMAD_ARMS.disable({ arkship: hit.target.arkship }) // M37b arkships are disabled, never destroyed (29_nomads_dlc_ships.txt never_lost)
	return destroyed
}

function strike({ state, system, damage }: StrikeParams): Destruction[] { // M47 a damage_ship hit on every ship and starbase in the system
	const hits: Hit[] = []
	for (const fleet of state.fleets.fleets) {
		if (fleet.system !== system || fleet.travelLeft > 0) continue
		for (const ship of fleet.ships) {
			hits.push({ target: { kind: "ship", fleet, ship, evasion: 0, hold: 0, kites: false, hardening: DESIGN_LAYERS.NO_HARDENING }, weapon: DIRECT_WEAPON, damage, shooter: null, guided: null })
		}
	}
	for (const outpost of state.territory.outposts) {
		if (outpost.system === system && outpost.hp > 0) hits.push({ target: { kind: "outpost", outpost, evasion: 0 }, weapon: DIRECT_WEAPON, damage, shooter: null, guided: null })
	}
	for (const hit of hits) applyHit({ hit })
	return cleanup({ state, hits })
}

function regenShip({ state, fleet, ship, multiplier }: RegenShipParams): void {
	if (ship.design < 0) return
	const { stats } = state.designs[fleet.empire]!.designs[ship.design]!
	const rate = REGEN_RATING_PER_VALUE * REGEN_FRACTION_PER_RATING * multiplier
	if (stats.armorRegen > 0) ship.layers.armor = Math.min(ship.max.armor, ship.layers.armor + ship.max.armor * stats.armorRegen * rate)
	if (stats.armorRegenFlat > 0 && ship.layers.armor < ship.max.armor * BIO_ARMOR_REGEN_THRESHOLD) ship.layers.armor = Math.min(ship.max.armor, ship.layers.armor + stats.armorRegenFlat * multiplier) // M36
	if (stats.hullRegen > 0) ship.layers.hull = Math.min(ship.max.hull, ship.layers.hull + ship.max.hull * stats.hullRegen * rate)
}

function regenerate({ state, fought }: RegenerateParams): void {
	for (const fleet of state.fleets.fleets) {
		if (fought.has(fleet.id)) {
			for (const ship of fleet.ships) {
				CRAFT.regenerate({ ship })
				regenShip({ state, fleet, ship, multiplier: 1 })
			}
			continue
		}
		for (const ship of fleet.ships) {
			CRAFT.restore({ ship })
			regenShip({ state, fleet, ship, multiplier: OUT_OF_COMBAT_REGEN_MULT })
			if (ship.layers.shield < ship.max.shield) ship.layers.shield = Math.min(ship.max.shield, ship.layers.shield + ship.regen)
		}
	}
}

function day({ state }: CombatParams): Destruction[] {
	const fought = new Set<number>()
	let destroyed: Destruction[] = []
	if (state.combat.hostilities.length > 0) {
		const bySystem: SystemFleets = new Map()
		for (const fleet of state.fleets.fleets) {
			if (fleet.travelLeft > 0) continue
			const list = bySystem.get(fleet.system)
			if (list === undefined) bySystem.set(fleet.system, [fleet])
			else list.push(fleet)
		}
		for (const arkship of state.actors.nomads.arkships) if (!arkship.disabled && !bySystem.has(arkship.system)) bySystem.set(arkship.system, []) // M37b
		const rng = STATE.rng({ state })
		const cache = new Map<number, ModifierSet>()
		const hits: Hit[] = []
		const shots: StationShot[] = []
		for (const [system, fleets] of bySystem) battle({ state, system, fleets, cache, rng, fought, hits, shots })
		const before = DISENGAGE.snapshot({ hits })
		for (const hit of hits) applyHit({ hit })
		award({ hits, fought, previous: new Set(state.combat.fought), state })
		const retreats = DISENGAGE.pick({ state, before, modsOf: (fleet) => fleetMods({ state, fleet, cache }), rng })
		destroyed = cleanup({ state, hits })
		NOMAD_STATIONS.resolve({ state, shots }) // M38g nomads.8004
		DISENGAGE.withdraw({ state, retreats })
	}
	regenerate({ state, fought })
	NOMAD_STATIONS.recover({ state }) // M38g nomads.8005
	state.combat.fought = [...fought]
	return destroyed
}

function repair({ state }: StepParams): void {
	for (const fleet of state.fleets.fleets) {
		if (fleet.travelLeft > 0 || state.galaxy.systemOwner[fleet.system] !== fleet.empire) continue
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: fleet.empire } })
		for (const ship of fleet.ships) {
			if (SHIPS.fullLayers(ship)) continue
			ship.layers.armor = Math.min(ship.max.armor, ship.layers.armor + ship.max.armor * REPAIR_PER_MONTH * (1 + (mods["armor-repair"] ?? 0)))
			ship.layers.hull = Math.min(ship.max.hull, ship.layers.hull + ship.max.hull * REPAIR_PER_MONTH * (1 + (mods["hull-repair"] ?? 0)))
		}
	}
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [repair],
	generationSteps: [],
}

export const COMBAT = { COMBAT_TICKS_PER_DAY, REPAIR_PER_MONTH, registration, hostile, hostileSystems, setHostile, hitChance, day, repair, strike }
