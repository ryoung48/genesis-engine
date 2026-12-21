import type { SharedRng } from "@/model/shared/random/rng"
import type { Hardening, Layers } from "@/model/starreach/designs/layers/types"
import type { LayerMultipliers } from "@/model/starreach/designs/layers/types"
import type { WeaponGroup } from "@/model/starreach/designs/stats/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { Ship, ShipCraft } from "@/model/starreach/fleets/ships/types"
import type { ModifierSet } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"
import type { WeaponRow } from "@/model/starreach/tables/types"
import type { Arkship, Waystation } from "@/model/starreach/nomads/types"
import type { StationShot } from "@/model/starreach/nomads/stations/types"
import type { Outpost } from "@/model/starreach/territory/outposts/types"

export type Hostility = {
	a: number
	b: number
}

export type CombatState = {
	hostilities: Hostility[]
	fought: number[]
}

export type Destruction = {
	empire: number
	system: number
	kind: Ship["kind"]
	alloys: number
	navalSize: number
}

export type ShipTarget = {
	kind: "ship"
	fleet: Fleet
	ship: Ship
	evasion: number
	hold: number
	kites: boolean
	hardening: Hardening
}

export type OutpostTarget = {
	kind: "outpost"
	outpost: Outpost
	evasion: number
}

export type ArkshipTarget = {
	kind: "arkship"
	arkship: Arkship
	evasion: number
} // M37b

export type WaystationTarget = {
	kind: "waystation"
	station: Waystation
	evasion: number
} // M38g

export type Target = ShipTarget | OutpostTarget | ArkshipTarget | WaystationTarget

export type GuidedLoad = {
	health: number
	pool: ShipCraft | null
}

export type Hit = {
	target: Target
	weapon: LayerMultipliers
	damage: number
	shooter: Ship | null
	guided: GuidedLoad | null
}

export type CombatParams = {
	state: GameState
}

export type HostileParams = {
	state: GameState
	a: number
	b: number
}

export type HostileSystemsParams = {
	state: GameState
	empire: number
}

export type SetHostileParams = HostileParams & {
	hostile: boolean
}

export type SystemFleets = Map<number, Fleet[]>

export type ModsCache = Map<number, ModifierSet>

export type EmpireModsParams = {
	state: GameState
	empire: number
	cache: ModsCache
}

export type FleetModsParams = {
	state: GameState
	fleet: Fleet
	cache: ModsCache
}

export type TargetsParams = {
	state: GameState
	empire: number
	fleets: readonly Fleet[]
	system: number
	cache: ModsCache
}

export type FireParams = {
	state: GameState
	fleet: Fleet
	weighted: Reach
	cache: ModsCache
	rng: Pick<SharedRng, "weightedChoice">
}

export type WeightedTarget = {
	v: Target
	w: number
}

export type Reach = {
	all: readonly WeightedTarget[]
	byRange: Map<number, readonly WeightedTarget[]>
}

export type ReachParams = {
	reach: Reach
	range: number
}

export type FireArkshipParams = {
	state: GameState
	arkship: Arkship
	weighted: Reach
	cache: ModsCache
	rng: FireParams["rng"]
} // M37b

export type FireOutpostParams = {
	state: GameState
	outpost: Outpost
	weighted: Reach
	cache: ModsCache
	rng: FireParams["rng"]
}

export type HangarHitsParams = {
	craft: readonly string[]
	mods: ModifierSet
	power: number
	weighted: Reach
	rng: FireParams["rng"]
}

export type HasHangarsParams = {
	state: GameState
	outpost: Outpost
}

export type VolleyParams = {
	shooter: Ship | null
	mods: ModifierSet
	weapons: readonly WeaponGroup[]
	tracking: number
	power: number
	accuracy: number
	rangeMult: number
	explosiveDamage: number
	starbaseDamage: number
	mandibleDamage: number // M36
	armorDamage: number // M36
	weighted: Reach
	rng: FireParams["rng"]
}

export type CraftHitsParams = {
	ship: Ship
	mods: ModifierSet
	tracking: number
	power: number
	accuracy: number
	engagementMult: number
	craftCooldown: number // M36
	weighted: Reach
	rng: FireParams["rng"]
}

export type XpParams = {
	hits: readonly Hit[]
	fought: ReadonlySet<number>
	previous: ReadonlySet<number>
	state: GameState
}

export type ArmedParams = {
	state: GameState
	fleet: Fleet
}

export type ShipTargetsParams = {
	state: GameState
	fleets: readonly Fleet[]
	cache: ModsCache
}

export type RegenerateParams = {
	state: GameState
	fought: ReadonlySet<number>
}

export type RegenShipParams = {
	state: GameState
	fleet: Fleet
	ship: Ship
	multiplier: number
}

export type WeightParams = {
	layers: Layers
	max: Layers
}

export type HitChanceParams = {
	weapon: Pick<WeaponRow, "accuracy" | "tracking">
	tracking: number
	evasion: number
}

export type ApplyParams = {
	hit: Hit
}

export type SystemBattleParams = {
	state: GameState
	system: number
	fleets: readonly Fleet[]
	cache: ModsCache
	rng: FireParams["rng"]
	fought: Set<number>
	hits: Hit[]
	shots: StationShot[]
}

export type CleanupParams = {
	state: GameState
	hits: readonly Hit[]
}

export type StrikeParams = { // M47
	state: GameState
	system: number
	damage: number
}
