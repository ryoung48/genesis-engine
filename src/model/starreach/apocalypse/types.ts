import type { Colony } from "@/model/starreach/colonies/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"
import type { PlanetKillerEffect, PlanetKillerRow, PlanetKillerWeapon } from "@/model/starreach/tables/types"

export type PlanetKillerShot = {
	day: number
	empire: number
	weapon: PlanetKillerWeapon
	body: number
	victim: number
	populated: boolean
}

export type PlanetOrder = {
	empire: number
	fleet: number
	ship: number
	body: number
	weapon: PlanetKillerWeapon
	endDay: number
}

export type ShipCooldown = { ship: number; until: number }

export type BodyModifier = { body: number; id: string; until: number }

export type DoomsdayRecord = {
	empire: number
	body: number
	stage: number
	nextDay: number
	done: boolean
}

export type ColossusProject = {
	empire: number
	progress: number
	weapon: PlanetKillerWeapon | ""
	chose: boolean
	done: boolean
}

export type ApocalypseState = {
	shots: PlanetKillerShot[]
	orders: PlanetOrder[]
	cooldowns: ShipCooldown[]
	bodyModifiers: BodyModifier[]
	razed: number[]
	doomsday: DoomsdayRecord[]
	projects: ColossusProject[]
}

export type DestroyPlanetCommand = {
	kind: "destroy-planet"
	empire: number
	fleet: number
	body: number
	weapon: PlanetKillerWeapon
}

export type ChoosePlanetKillerCommand = {
	kind: "choose-planet-killer"
	empire: number
	weapon: PlanetKillerWeapon
}

export type ApocalypseCommand = DestroyPlanetCommand | ChoosePlanetKillerCommand

export type ApocalypseRejection =
	| "invalid-empire"
	| "unknown-fleet"
	| "not-fleet-owner"
	| "no-colossus"
	| "fleet-moving"
	| "unknown-body"
	| "wrong-system"
	| "weapon-locked"
	| "invalid-target"
	| "already-charging"
	| "cooling-down"
	| "no-project"
	| "weapon-unavailable"

export type ApocalypseResult = { accepted: true } | { accepted: false; reason: ApocalypseRejection }

export type ApocalypseParams = {
	state: GameState
	command: ApocalypseCommand
}

export type StateRef = { state: GameState }

export type EmpireRef = StateRef & { empire: number }

export type BodyRef = StateRef & { body: number }

export type WeaponRef = StateRef & { empire: number; row: PlanetKillerRow }

export type TargetRef = WeaponRef & { body: number }

export type TargetResult = ApocalypseRejection | null

export type FireRef = TargetRef

export type OrderRef = StateRef & { order: PlanetOrder }

export type WithinRef = StateRef & { empire: number; days: number }

export type ModifierRef = BodyRef & { id: string; days: number }

export type KillWho = "all" | "without-ethic" | "machine" | "non-infernal"

export type KillRef = BodyRef & { who: KillWho }

export type ClassRef = BodyRef & { to: string }

export type DepositRef = BodyRef & { id: string }

export type OpinionRef = StateRef & { empire: number; victim: number; row: PlanetKillerRow; populated: boolean }

export type ProjectRef = EmpireRef & { project: ColossusProject }

export type WeaponIdRef = EmpireRef & { weapon: PlanetKillerWeapon }

export type DoomsdayRef = EmpireRef & { record: DoomsdayRecord }

export type AuraSetRef = StateRef & { fleet: number }

export type OwnRef = TargetRef & { owner: number; populated: boolean }

export type SideRef = StateRef & { empire: number; other: number }

export type ColonyOpRef = StateRef & { colony: Colony }

export type EffectRef = TargetRef & { colony: Colony | undefined; victim: number; effect: PlanetKillerEffect }

export type PopsKilledRef = StateRef & { victim: number; killed: number }

export type SurviveRef = StateRef & { speciesId: number; ethic: string; who: KillWho }

export type KillColonyRef = ColonyOpRef & { who: KillWho }

export type SympathyRef = StateRef & { empire: number; victim: number; other: number }

export type DestroyParams = StateRef & { command: DestroyPlanetCommand }

export type LiveOrderRef = StateRef & { order: PlanetOrder }

export type ChooseParams = StateRef & { command: ChoosePlanetKillerCommand }

export type StageRef = EmpireRef & { record: DoomsdayRecord; next: number }

export type WaitRef = StateRef & { empire: number; stage: number }

export type HeldRef = LiveOrderRef & { fleet: Fleet | undefined }

export type FieldRef = StateRef & { fleet: Fleet }

export type AuraEntry = { id: string; stack: string; priority: number; side: "friendly" | "hostile"; owner: number }
