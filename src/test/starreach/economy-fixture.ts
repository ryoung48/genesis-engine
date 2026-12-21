import type { EmpireType } from "@/model/starreach/empire-types/types"
import { AI_RESEARCH } from "@/model/starreach/ai/research"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { REGISTRY } from "@/model/starreach/tick/registry"

export type FixtureOptions = {
	seed: string
	withSources: boolean
}

export function installEconomy({ withSources }: { withSources: boolean }): void {
	REGISTRY.install({
		domains: [
			...(withSources ? [REGISTRY.REGISTRATIONS.empire] : []),
			REGISTRY.REGISTRATIONS.economy,
			REGISTRY.REGISTRATIONS.pops,
			{ ...REGISTRY.REGISTRATIONS.research, modifierSources: withSources ? REGISTRY.REGISTRATIONS.research.modifierSources : [], aiSteps: [AI_RESEARCH.step] },
		],
	})
}

const SEED_ATTEMPTS = 20

export function buildBase({ seed, withSources }: FixtureOptions): ArrayBuffer {
	installEconomy({ withSources })
	return STATE.serialize(STARREACH_GENERATION.create({ seed, shape: "spiral_2" }))
}

export function buildRegularBase({ seed, withSources }: FixtureOptions): ArrayBuffer {
	for (let attempt = 0; attempt < SEED_ATTEMPTS; attempt++) {
		const base = buildBase({ seed: `${seed}-${attempt}`, withSources })
		if (defaultEmpire({ state: clone(base), kind: "regular" }) === 0) return base
	}
	throw new Error(`no seed of ${seed} gives empire 0 a regular default start`)
}

export function clone(base: ArrayBuffer): GameState {
	return STATE.deserialize(base.slice(0))
}

export function resetRegistry(): void {
	REGISTRY.install({ domains: [] })
}

export function defaultEmpire({ state, kind }: { state: GameState; kind: EmpireType["kind"] }): number {
	return state.empireTypes.findIndex((type, empire) => type.origin === "default" && type.kind === kind && state.species[empire]!.archetype === "biological")
}

export function pinnedEmpire({ state }: { state: GameState }): number {
	const empire = defaultEmpire({ state, kind: "regular" })
	state.governments[empire]!.civics = ["catalytic-processing"]
	state.colonies.find((colony) => colony.empire === empire)!.buildings = [{ slot: "city-2", id: "factory-1" }, { slot: "city-1", id: "temple" }, { slot: "government", id: "holo-theatres" }]
	return empire
}
