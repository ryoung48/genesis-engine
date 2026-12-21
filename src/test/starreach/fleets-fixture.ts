import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { BORDER_RANGE } from "@/model/starreach/diplomacy/relations/border-range"
import { DESIGNER } from "@/model/starreach/designs"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import type { ShipKind } from "@/model/starreach/fleets/ships/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import type { ModifierSource } from "@/model/starreach/modifiers/types"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

export const HULL_TECHS = ["destroyers", "cruisers", "battleships"]

export type FixtureParams = {
	seed: string
	sources: ModifierSource[]
}

export type SpawnShipsParams = {
	state: GameState
	empire: number
	system: number
	kind: ShipKind
	count: number
}

export function installQuiet({ sources }: { sources: ModifierSource[] }): void {
	const domains = Object.values(REGISTRY.REGISTRATIONS).map((domain): DomainRegistration => ({ ...domain, aiSteps: [] }))
	const extra: DomainRegistration = { modifierSources: sources.map((source, index) => ({ label: `fixture ${index}`, source })), aiSteps: [], monthlySteps: [], generationSteps: [] }
	REGISTRY.install({ domains: [...domains, extra] })
}

export function quietGame({ seed, sources }: FixtureParams): GameState {
	installQuiet({ sources })
	const state = STARREACH_GENERATION.create({ seed, shape: "spiral_2" })
	BORDER_RANGE.refresh({ state })
	return state
}

export function unlockHulls({ state, empire }: { state: GameState; empire: number }): void {
	state.techs[empire] = [...new Set([...state.techs[empire]!, ...HULL_TECHS])]
	DESIGNER.refresh({ state, empire })
}

export function battleline({ state }: { state: GameState }): void {
	for (let empire = 0; empire < state.designs.length; empire++) {
		state.designs[empire]!.preferences = { doctrine: "battleline", weapon: "", armorRatio: 0.4, shieldsRatio: 0.4 }
		DESIGNER.refresh({ state, empire })
		for (const slots of Object.values(state.designs[empire]!.slots)) for (const slot of slots) slot.issued = 0
	}
}

const BIO_EQUIVALENT: Partial<Record<ShipKind, ShipKind>> = { corvette: "mauler-1", destroyer: "weaver-1", cruiser: "harbinger-1", battleship: "stinger-1" }

export function spawnShips({ state, empire, system, count, ...params }: SpawnShipsParams): Fleet {
	const kind = SHIPS.currentDesign({ state, empire, kind: params.kind }) < 0 ? (BIO_EQUIVALENT[params.kind] ?? params.kind) : params.kind
	const design = SHIPS.currentDesign({ state, empire, kind })
	const ships = Array.from({ length: count }, () => SHIPS.create({ state, empire, kind, design }))
	const role = SHIPS.isCivilian(kind) ? kind : "military"
	const fleet = FLEETS.spawn({ state, empire, system, role, ships })
	SHIPS.refreshUpkeep({ state, empire })
	return fleet
}


export function restore(state: GameState): GameState {
	return STATE.deserialize(STATE.serialize(state))
}

export function bordering({ state, a, b }: { state: GameState; a: number; b: number }): void {
	state.relations.range[RELATIONS.index({ state, holder: a, target: b })] = 0
	state.relations.range[RELATIONS.index({ state, holder: b, target: a })] = 0
}
