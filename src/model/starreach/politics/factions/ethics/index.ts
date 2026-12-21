import type { Colony, PopGroup } from "@/model/starreach/colonies/types"
import { GOVERNMENT } from "@/model/starreach/government"
import type {
	ApplyMovesParams,
	AttractionParams,
	DriftColonyParams,
	EmpireRef,
	EthicPops,
	OpposesParams,
	PendingMove,
	SplitParams,
} from "@/model/starreach/politics/factions/ethics/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const CONSTANTS = TABLES.factions().constants[0]
const ETHICS: readonly string[] = TABLES.ethics()
	.ethics.filter((ethic) => !ethic.fanatic && ethic.axis !== "gestalt")
	.map((ethic) => ethic.id)
const POP_ATTRACTION_BASE = 1
const COUNTRY_ATTRACTION_BASE = 1
const FACTION_ATTRACTION = 1
const AXIS = new Map(TABLES.ethics().ethics.map((ethic) => [ethic.id, ethic.axis]))

function regular({ state, empire }: EmpireRef): boolean {
	const kind = state.empireTypes[empire]?.kind
	return kind === "regular" || kind === "megacorp"
}

function opposes({ left, right }: OpposesParams): boolean {
	return left !== right && AXIS.get(left) !== undefined && AXIS.get(left) === AXIS.get(right)
}

function happinessSign({ happiness }: Pick<AttractionParams, "happiness">): number {
	if (happiness > CONSTANTS.highHappiness) return 1
	if (happiness < CONSTANTS.lowHappiness) return -1
	return 0
}

function councilorEthics({ state, empire }: EmpireRef): Record<string, number> {
	const count: Record<string, number> = {}
	for (const leader of state.leaders[empire]!.roster) {
		if (leader.council !== "") count[leader.ethic] = (count[leader.ethic] ?? 0) + 1
	}
	return count
}

function attractions({ state, empire, happiness }: AttractionParams): Record<string, number> {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>
	const points = GOVERNMENT.ethicPoints({ government: state.governments[empire]! })
	const factions = new Set(state.factions[empire]!.list.map((record) => record.ethic))
	const councilors = councilorEthics({ state, empire })
	const sign = happinessSign({ happiness })
	const raw: Record<string, number> = {}
	for (const ethic of ETHICS) {
		const government = points[ethic] === undefined ? 0 : CONSTANTS.governmentAttraction * sign * Math.max(0, 1 + (mods["government-ethic-attraction"] ?? 0))
		raw[ethic] =
			POP_ATTRACTION_BASE +
			COUNTRY_ATTRACTION_BASE +
			(points[ethic] ?? 0) +
			(factions.has(ethic) ? FACTION_ATTRACTION : 0) +
			(councilors[ethic] ?? 0) +
			government +
			(mods[`ethic-attraction:${ethic}`] ?? 0)
	}
	const open = Object.values(raw).some((value) => value >= CONSTANTS.popEthosMinAttraction)
	const result: Record<string, number> = {}
	for (const ethic of ETHICS) result[ethic] = open && raw[ethic]! < CONSTANTS.popEthosMinAttraction ? 0 : Math.max(0, raw[ethic]!)
	return result
}

function totals({ state, empire }: EmpireRef): EthicPops {
	const byEthic: Record<string, number> = {}
	let total = 0
	for (const colony of state.colonies) {
		if (colony.empire !== empire) continue
		for (const group of colony.groups) {
			total += group.count
			if (group.ethic !== "") byEthic[group.ethic] = (byEthic[group.ethic] ?? 0) + group.count
		}
	}
	return { byEthic, total }
}

function split({ group, weights }: SplitParams): PopGroup[] {
	const sum = Object.values(weights).reduce((a, b) => a + b, 0)
	return Object.entries(weights)
		.filter(([, weight]) => weight > 0)
		.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
		.map(([ethic, weight]) => ({ ...group, ethic, count: (group.count * weight) / sum }))
}

function applyMoves({ state, colony, moves }: ApplyMovesParams): void {
	const entry: Colony = state.colonies[colony]!
	for (const move of moves) {
		const target = entry.groups.find((group) => group.speciesId === move.speciesId && group.stratum === move.stratum && group.ethic === move.ethic)
		if (target) target.count += move.amount
		else entry.groups.push({ speciesId: move.speciesId, stratum: move.stratum, ethic: move.ethic, count: move.amount })
	}
}

function driftColony({ state, empire, colony }: DriftColonyParams): void {
	const entry = state.colonies[colony]!
	const weights = attractions({ state, empire, happiness: entry.stability.happiness })
	const sum = Object.values(weights).reduce((a, b) => a + b, 0)
	if (sum <= 0) return
	const moves: PendingMove[] = []
	for (const group of [...entry.groups]) {
		if (group.ethic === "" || group.count <= 0) continue
		const moved = group.count * CONSTANTS.ethicsDrift
		group.count -= moved
		for (const ethic of ETHICS) {
			const amount = (moved * weights[ethic]!) / sum
			if (amount > 0) moves.push({ speciesId: group.speciesId, stratum: group.stratum, ethic, amount })
		}
	}
	applyMoves({ state, colony, moves })
}

function drift({ state }: StepParams): void {
	for (const colony of state.colonies) {
		if (regular({ state, empire: colony.empire })) driftColony({ state, empire: colony.empire, colony: colony.id })
	}
}

function seed({ state }: StepParams): void {
	state.governments.forEach((government, empire) => {
		if (!regular({ state, empire })) return
		const weights = GOVERNMENT.ethicPoints({ government })
		for (const colony of state.colonies) {
			if (colony.empire === empire) colony.groups = colony.groups.flatMap((group) => split({ group, weights }))
		}
	})
}

export const POP_ETHICS = { ETHICS, regular, opposes, attractions, totals, drift, seed }
