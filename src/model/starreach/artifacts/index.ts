import type { ArtifactParams, ArtifactResult, EmpireArtifacts, EmpireRef, RowRef } from "@/model/starreach/artifacts/types"
import { CONDITIONS } from "@/model/starreach/conditions"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { OFFERS } from "@/model/starreach/research/offers"
import { RNG } from "@/model/shared/random/rng"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import { TABLES } from "@/model/starreach/tables"
import type { ArtifactActionRow } from "@/model/starreach/tables/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.artifacts()
const ROWS = new Map(TABLE.actions.map((row) => [row.id, row]))
const EFFECTS = new Map(TABLE.actions.map((row) => [row.id, TABLES.sumModifiers(row.modifiers)]))

function empty(): EmpireArtifacts {
	return { timers: [] }
}

function seed({ state }: StepParams): void {
	state.artifacts = state.species.map(() => empty())
}

function addEmpire({ state }: StepParams): void {
	state.artifacts.push(empty())
}

function shown({ state, empire, row }: RowRef): boolean {
	return CONDITIONS.evaluate({ predicate: row.potential, context: OFFERS.context({ state, empire }) })
}

function cooling({ state, empire, row }: RowRef): boolean {
	return state.artifacts[empire]!.timers.some((timer) => timer.action === row.id && timer.until > state.day)
}

function available({ state, empire }: EmpireRef): ArtifactActionRow[] {
	if (state.artifacts[empire] === undefined) return []
	return TABLE.actions.filter((row) => shown({ state, empire, row }) && !cooling({ state, empire, row }))
}

function validate({ state, command }: ArtifactParams): ArtifactResult {
	const { empire } = command
	if (state.artifacts[empire] === undefined) return { accepted: false, reason: "invalid-empire" }
	const row = ROWS.get(command.action)
	if (row === undefined) return { accepted: false, reason: "unknown-artifact-action" }
	if (!shown({ state, empire, row })) return { accepted: false, reason: "artifact-unavailable" }
	if (cooling({ state, empire, row })) return { accepted: false, reason: "artifact-cooldown" }
	return state.stockpiles[empire]!.resources["minor-artifacts"] >= row.cost ? { accepted: true } : { accepted: false, reason: "artifact-unaffordable" }
}

function apply({ state, command }: ArtifactParams): void {
	const { empire } = command
	const row = ROWS.get(command.action)!
	state.stockpiles[empire]!.resources["minor-artifacts"] -= row.cost
	if (row.cooldownDays > 0) {
		const timers = state.artifacts[empire]!.timers.filter((timer) => timer.action !== row.id)
		timers.push({ action: row.id, until: state.day + row.cooldownDays })
		state.artifacts[empire]!.timers = timers
	}
	const rng = RNG.createStringRng({ seed: `${state.seed}:artifact:${state.day}:${empire}:${row.id}` })
	STORY_EFFECTS.apply({ state, empire, ops: row.ops, where: { system: state.galaxy.homes[empire]!, body: -1 }, rng })
}

function month({ state }: StepParams): void {
	for (const ledger of state.artifacts) ledger.timers = ledger.timers.filter((timer) => timer.until > state.day)
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const ledger = state.artifacts[scope.empire]
	if (ledger === undefined || ledger.timers.length === 0) return {}
	const sum: Record<string, number> = {}
	for (const timer of ledger.timers) {
		if (timer.until <= state.day) continue
		for (const [key, value] of Object.entries(EFFECTS.get(timer.action) ?? {})) sum[key] = (sum[key] ?? 0) + value
	}
	return sum as ModifierSet
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Minor artifacts", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [seed],
}

export const ARTIFACT = { addEmpire, registration, available, validate, apply }
