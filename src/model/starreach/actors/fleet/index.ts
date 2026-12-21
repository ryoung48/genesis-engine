import type { ClassRef, CountsParams, DisbandParams, DrawParams, EmpireParams, FaunaStatsParams, FindParams, MixEntry, SpawnParams, TypeParams, WeightedClass } from "@/model/starreach/actors/fleet/types"
import { ACTOR_DESIGNS } from "@/model/starreach/actors/fleet/designs"
import { DESIGNER } from "@/model/starreach/designs"
import { FLEETS } from "@/model/starreach/fleets"
import type { Fleet } from "@/model/starreach/fleets/types"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { TABLES } from "@/model/starreach/tables"
import type { DesignStats } from "@/model/starreach/designs/stats/types"
import type { ShipClassRow } from "@/model/starreach/tables/types"

const FAUNA_CLASSES = new Map([...TABLES.fauna().shipClasses, ...TABLES.specialSystems().shipClasses, ...TABLES.bioShips().reanimated].map((row) => [row.id, row]))
const CLASSES = new Map<string, ShipClassRow>([...TABLES.actors().shipClasses, ...FAUNA_CLASSES.values(), ...TABLES.specialSystems().hullClasses].map((row) => [row.id, row]))
const PERCENT = 100

function faunaStats({ base, row }: FaunaStatsParams): Partial<DesignStats> {
	return {
		hull: row.hp,
		armor: row.armorAdd,
		shield: row.shieldAdd,
		shieldRegen: row.shieldRegenAdd,
		evasion: Math.min(1, row.evasionAdd / PERCENT),
		speed: row.speed,
		navalSize: row.navalSize,
		damagePerTick: row.damage,
		fireRate: base.damagePerTick > 0 ? row.damage / base.damagePerTick - 1 : base.fireRate,
	}
}

function classOf({ ship }: Pick<ClassRef, "ship">): ShipClassRow {
	return CLASSES.get(ACTOR_DESIGNS.rowOf({ id: ship })?.ship ?? ship)!
}

function importedDesign({ state, empire, ship }: ClassRef): number | undefined {
	const imported = ACTOR_DESIGNS.rowOf({ id: ship })
	if (imported === undefined) return undefined
	const row = classOf({ ship })
	const { weapons, craft, stats } = ACTOR_DESIGNS.build({ row: imported, ship: row })
	return DESIGNER.custom({ state, empire, hull: row.hull, stats, weapons, craft })
}

function designOf({ state, empire, ship }: ClassRef): number {
	const known = state.actors.classes.find((entry) => entry.empire === empire && entry.ship === ship)
	if (known !== undefined) return known.design
	const imported = importedDesign({ state, empire, ship })
	if (imported !== undefined) {
		state.actors.classes.push({ empire, ship, design: imported })
		return imported
	}
	const row = CLASSES.get(ship)!
	const fauna = FAUNA_CLASSES.get(ship)
	const base = DESIGNER.current({ state, empire, hull: row.hull })
	const design = DESIGNER.fixed({ state, empire, hull: row.hull, stats: fauna === undefined ? { hull: row.hp, armor: (base?.stats.armor ?? 0) + row.armorAdd, navalSize: row.navalSize } : {} })
	if (fauna !== undefined) {
		const { stats } = state.designs[empire]!.designs[design]!
		Object.assign(stats, faunaStats({ base: stats, row: fauna }))
	}
	state.actors.classes.push({ empire, ship, design })
	return design
}

function fallenWeights({ type }: TypeParams): WeightedClass[] {
	return TABLES.actors()
		.fallenFleets.filter((row) => row.type === type)
		.map((row) => ({ ship: row.ship, weight: row.weight, max: row.max > 0 ? row.max : Number.MAX_SAFE_INTEGER }))
}

function navalSizeOf({ ship }: Pick<ClassRef, "ship">): number {
	return classOf({ ship }).navalSize
}

function draw({ rng, weights, budget }: DrawParams): MixEntry[] {
	const counts = new Map<string, number>()
	let used = 0
	for (let guard = 0; used < budget && guard < 10000; guard++) {
		const open = weights.filter((entry) => (counts.get(entry.ship) ?? 0) < entry.max)
		const pick = rng.weightedChoice(open.map((entry) => ({ v: entry.ship, w: entry.weight })))
		if (pick === undefined) break
		counts.set(pick, (counts.get(pick) ?? 0) + 1)
		used += navalSizeOf({ ship: pick })
	}
	return [...counts].map(([ship, count]) => ({ ship, count }))
}

function spawn({ state, empire, system, mix }: SpawnParams): Fleet {
	const ships = mix.flatMap(({ ship, count }) => {
		const design = designOf({ state, empire, ship })
		const hull = classOf({ ship }).hull
		return Array.from({ length: count }, () => SHIPS.create({ state, empire, kind: hull, design }))
	})
	const fleet = FLEETS.spawn({ state, empire, system, role: "military", ships })
	SHIPS.refreshUpkeep({ state, empire })
	return fleet
}

function spawnCounts({ state, empire, system, counts }: CountsParams): Fleet {
	return spawn({ state, empire, system, mix: counts.map((entry) => ({ ship: entry.ship, count: entry.count })) })
}

function disband({ state, fleet }: DisbandParams): void {
	FLEETS.remove({ state, fleet })
	SHIPS.refreshUpkeep({ state, empire: fleet.empire })
}

function ofEmpire({ state, empire }: EmpireParams): Fleet[] {
	return state.fleets.fleets.filter((fleet) => fleet.empire === empire && fleet.role === "military")
}

function find({ state, id }: FindParams): Fleet | undefined {
	return id < 0 ? undefined : FLEETS.find({ state, id })
}

export const ACTOR_FLEETS = { draw, fallenWeights, spawn, spawnCounts, disband, ofEmpire, find, designOf } // M52 M39b
