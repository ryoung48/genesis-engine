import { FIREPOWER } from "@/model/starreach/combat/firepower"
import { SHIP_RANKS } from "@/model/starreach/combat/ranks"
import { COMPONENTS } from "@/model/starreach/designs/components"
import type { ArmedParams, DamageParams, EmpirePowerParams, PowerParams, ShipPowerParams, ShipsPowerParams } from "@/model/starreach/fleets/power/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { WeaponClass } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.ships().militaryPower[0]

function armed({ damagePerTick, accuracy, tracking, range, layers }: ArmedParams): number {
	const layerMult =
		1 +
		C.hullDamageWeight * (layers.hullDamage - 1) +
		C.shieldDamageWeight * (layers.shieldDamage - 1) +
		C.armorDamageWeight * (layers.armorDamage - 1) +
		C.shieldPenetrationWeight * layers.shieldPenetration +
		C.armorPenetrationWeight * layers.armorPenetration
	const trackingMult = 1 + C.trackingWeight * (1 - Math.min(1, tracking))
	return damagePerTick * COMPONENTS.TICKS_PER_DAY * Math.min(1, accuracy) * layerMult * trackingMult * (1 + range / C.rangeDiv)
}

function damagePerDay({ design, mods }: DamageParams): number {
	const { stats } = design
	let total = 0
	for (const { component, count } of design.weapons) {
		const weapon = COMPONENTS.weapon({ id: component })
		const kind = weapon.size === "point-defense" ? C.pdMult : weapon.projectileHealth > 0 ? C.missileMult : 1
		const explosive = weapon.damageType === "explosive" ? 1 + stats.explosiveDamage : 1
		total +=
			count *
			kind *
			explosive *
			(weapon.line === "mandible" ? 1 + stats.mandibleDamage : 1) *
			FIREPOWER.ofClass({ mods, weaponClass: weapon.damageType as WeaponClass }) *
			armed({
				damagePerTick: COMPONENTS.damagePerTick({ weapon }),
				accuracy: (weapon.accuracy + stats.accuracy) * Math.max(0, 1 + (mods["ship-accuracy-mult"] ?? 0)),
				tracking: weapon.tracking + stats.tracking,
				range: weapon.range * (1 + stats.rangeMult + (mods["weapon-range"] ?? 0)),
				layers: stats.armorDamage === 0 ? weapon : { ...weapon, armorDamage: weapon.armorDamage * (1 + stats.armorDamage) },
			})
	}
	for (const { component, count } of design.craft) {
		const craft = COMPONENTS.craft({ id: component })
		total +=
			count *
			FIREPOWER.ofClass({ mods, weaponClass: "strike-craft" }) *
			armed({
				damagePerTick: COMPONENTS.craftDamagePerTick({ craft }) / (1 + stats.craftCooldown),
				accuracy: (craft.accuracy + stats.accuracy) * Math.max(0, 1 + (mods["ship-accuracy-mult"] ?? 0)),
				tracking: craft.tracking + stats.tracking,
				range: craft.range * (1 + stats.engagementMult),
				layers: COMPONENTS.craftMultipliers({ craft }),
			})
	}
	return total
}

function ofShip({ ship, design, mods }: ShipPowerParams): number {
	const evasion = Math.min(C.maxEvasion, Math.max(0, design.stats.evasion * Math.max(0, 1 + (mods["ship-evasion-mult"] ?? 0)) + (mods["ship-evasion"] ?? 0) + SHIP_RANKS.rowOf({ ship }).evasion))
	const health = (C.healthWeight * (ship.max.hull + C.armorWeight * ship.max.armor + C.shieldWeight * ship.max.shield)) / (1 - evasion)
	const damage = C.damageWeight * damagePerDay({ design, mods }) * FIREPOWER.shared({ mods }) * FIREPOWER.ofShip({ mods, ship, stats: design.stats })
	return C.scale * (health * damage) ** C.exponent
}

function ofShips({ state, empire, ships }: ShipsPowerParams): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const known = new Map<string, number>()
	let total = 0
	for (const ship of ships) {
		if (ship.design < 0) continue
		const key = `${ship.design}|${ship.kind}|${ship.rank}|${ship.max.hull}|${ship.max.armor}|${ship.max.shield}`
		let power = known.get(key)
		if (power === undefined) {
			power = ofShip({ ship, design: state.designs[empire]!.designs[ship.design]!, mods })
			known.set(key, power)
		}
		total += power
	}
	return total
}

function of({ state, fleet }: PowerParams): number {
	return ofShips({ state, empire: fleet.empire, ships: fleet.ships })
}

function ofEmpire({ state, empire }: EmpirePowerParams): number {
	let total = 0
	for (const fleet of state.fleets.fleets) if (fleet.empire === empire && fleet.role === "military") total += of({ state, fleet })
	return total
}

export const FLEET_POWER = { of, ofShips, ofEmpire }
