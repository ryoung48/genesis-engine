import { COMPONENTS } from "@/model/starreach/designs/components"
import type { Layout } from "@/model/starreach/designs/layout/types"
import type { CostParams, DesignStats, LayoutParams, WeaponGroup } from "@/model/starreach/designs/stats/types"

function addCost({ total, add }: CostParams): void {
	for (const [resource, amount] of Object.entries(add)) total[resource] = (total[resource] ?? 0) + amount
}

function weaponIds(layout: Layout): string[] {
	return layout.sections.flatMap((section) => section.weapons)
}

function craftIds(layout: Layout): string[] {
	return layout.sections.flatMap((section) => section.craft)
}

function utilityIds(layout: Layout): string[] {
	return layout.sections.flatMap((section) => section.utilities)
}

function power({ layout }: LayoutParams): number {
	const utilities = utilityIds(layout).map((id) => COMPONENTS.utility({ id }))
	const boost = utilities.filter((row) => row.kind === "reactor-booster").reduce((sum, row) => sum + row.value, 0)
	let total = COMPONENTS.utility({ id: layout.reactor }).power * (1 + boost + COMPONENTS.hull({ id: layout.hull }).reactorMult) // M35
	total += COMPONENTS.utility({ id: layout.thruster }).power + COMPONENTS.utility({ id: layout.sensor }).power
	for (const row of utilities) total += row.power
	total += COMPONENTS.computer({ id: layout.computer }).power
	for (const id of weaponIds(layout)) total += COMPONENTS.weapon({ id }).power
	for (const id of craftIds(layout)) total += COMPONENTS.craft({ id }).power
	if (layout.ftl !== null) total += COMPONENTS.utility({ id: layout.ftl }).power
	return total
}

function holdRange({ layout }: LayoutParams): number {
	const computer = COMPONENTS.computer({ id: layout.computer })
	if (computer.range === "fixed") return computer.rangeValue
	const ranges = weaponIds(layout).map((id) => COMPONENTS.weapon({ id }).range * (1 + computer.rangeMult))
	if (computer.craftRange) for (const id of craftIds(layout)) ranges.push(COMPONENTS.craft({ id }).range * (1 + computer.engagementMult))
	if (ranges.length === 0) return 0
	ranges.sort((a, b) => a - b)
	if (computer.range === "min") return ranges[0]!
	if (computer.range === "max") return ranges[ranges.length - 1]!
	return ranges[Math.floor(ranges.length / 2)]!
}

function weapons({ layout }: LayoutParams): WeaponGroup[] {
	const counts = new Map<string, number>()
	for (const id of weaponIds(layout)) counts.set(id, (counts.get(id) ?? 0) + 1)
	return [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([component, count]) => ({ component, count }))
}

function craft({ layout }: LayoutParams): WeaponGroup[] {
	const counts = new Map<string, number>()
	for (const id of craftIds(layout)) counts.set(id, (counts.get(id) ?? 0) + 1)
	return [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([component, count]) => ({ component, count }))
}

function componentIds(layout: Layout) {
	return [layout.reactor, layout.thruster, layout.sensor, ...(layout.ftl === null ? [] : [layout.ftl]), ...(layout.growth === "" ? [] : [layout.growth]), ...utilityIds(layout)]
}

function of({ layout }: LayoutParams): DesignStats {
	const hull = COMPONENTS.hull({ id: layout.hull })
	const thruster = COMPONENTS.utility({ id: layout.thruster })
	const computer = COMPONENTS.computer({ id: layout.computer })
	const cost: Record<string, number> = { ...hull.cost }
	const components: Record<string, number> = {}
	const stats: DesignStats = {
		hull: hull.hp,
		armor: 0,
		shield: 0,
		shieldRegen: 0,
		evasion: hull.evasion + thruster.evasion,
		tracking: COMPONENTS.utility({ id: layout.sensor }).value + computer.tracking,
		speed: hull.speed * (1 + thruster.value),
		power: power({ layout }),
		navalSize: hull.navalSize,
		buildDays: hull.buildDays,
		damagePerTick: 0,
		pointDefensePerTick: 0,
		guidedPerTick: 0,
		jump: layout.ftl !== null,
		cost,
		upkeepEnergy: hull.upkeepEnergy,
		upkeepAlloys: hull.upkeepAlloys,
		upkeepFood: hull.upkeepFood, // M35
		upkeepEntropy: hull.upkeepEntropy, // M43g
		growth: 0,
		growthAura: 0, // M36
		armorRegenFlat: 0, // M36
		mandibleDamage: 0, // M36
		armorDamage: 0, // M36
		craftCooldown: 0, // M36
		sizeHullMult: 0, // M36
		sizeArmorMult: 0,
		sizeShieldMult: 0,
		offspring: false,
		fireRate: computer.fireRate,
		accuracy: computer.accuracy,
		explosiveDamage: computer.explosiveDamage,
		starbaseDamage: computer.starbaseDamage,
		armorHardening: 0,
		shieldHardening: 0,
		hullRegen: 0,
		armorRegen: 0,
		rangeMult: computer.rangeMult,
		engagementMult: computer.engagementMult,
		holdRange: holdRange({ layout }),
		kites: computer.kites,
		cloak: 0,
	}
	let evasionMult = computer.evasionMult
	let speedMult = computer.speed
	let shieldMult = 0
	addCost({ total: components, add: computer.cost })
	for (const section of layout.sections) addCost({ total: components, add: COMPONENTS.section({ id: section.section }).cost })
	for (const id of componentIds(layout)) {
		const row = COMPONENTS.utility({ id })
		addCost({ total: components, add: row.cost })
		stats.upkeepFood += row.upkeepFood // M35
		stats.growth += row.growth
		stats.growthAura = Math.max(stats.growthAura, row.growthAura) // M36 auras of one id do not stack, the highest priority applies (00_biogenesis_special_utilities.txt:922)
		stats.hull += row.hullAdd // M36
		stats.armorRegenFlat += row.armorRegenFlat
		stats.mandibleDamage += row.mandibleDamage
		stats.armorDamage += row.armorDamage
		stats.craftCooldown += row.craftCooldown
		stats.fireRate += row.fireRate
		stats.rangeMult += row.rangeMult
		stats.engagementMult += row.engagementMult
		stats.tracking += row.tracking
		if (row.kind === "armor") stats.armor += row.value
		if (row.kind === "shield") {
			stats.shield += row.value
			stats.shieldRegen += row.regen
		}
		if (row.kind === "shield-hardener") stats.shieldHardening += row.hardening
		if (row.kind === "armor-hardener") stats.armorHardening += row.hardening
		if (row.kind === "cloak") stats.cloak = Math.max(stats.cloak, row.value)
		stats.accuracy += row.accuracy
		stats.hullRegen += row.hullRegen
		stats.armorRegen += row.armorRegen
		evasionMult += row.evasionMult
		speedMult += row.speed
		shieldMult += row.shieldMult
	}
	stats.evasion *= 1 + evasionMult
	stats.speed *= 1 + speedMult
	stats.shield *= 1 + shieldMult
	for (const id of weaponIds(layout)) {
		const row = COMPONENTS.weapon({ id })
		addCost({ total: components, add: row.cost })
		if (row.size === "point-defense") stats.pointDefensePerTick += COMPONENTS.damagePerTick({ weapon: row })
		else stats.damagePerTick += COMPONENTS.damagePerTick({ weapon: row })
		if (row.projectileHealth > 0) stats.guidedPerTick += COMPONENTS.damagePerTick({ weapon: row })
	}
	for (const id of craftIds(layout)) {
		const row = COMPONENTS.craft({ id })
		addCost({ total: components, add: row.cost })
		stats.damagePerTick += COMPONENTS.craftDamagePerTick({ craft: row })
		stats.guidedPerTick += COMPONENTS.craftDamagePerTick({ craft: row })
	}
	if (hull.componentsAddToCost) for (const [resource, amount] of Object.entries(components)) cost[resource] = (cost[resource] ?? 0) + amount
	return stats
}

export const DESIGN_STATS = { of, componentIds, power, weapons, craft }
