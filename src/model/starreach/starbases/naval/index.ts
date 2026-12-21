import { FLEET_SHARE } from "@/model/starreach/diplomacy/federations/fleet/share"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import type { ExplainLine } from "@/model/starreach/modifiers/types"
import type { AnchorageParams, CapLinesParams } from "@/model/starreach/starbases/naval/types"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import type { EmpireParams } from "@/model/starreach/starbases/records/types"
import { RING_RECORDS } from "@/model/starreach/starbases/rings/records" // M33
import { TABLES } from "@/model/starreach/tables"

const POPS_PER_JOB = TABLES.economy().constants[0]!.popsPerJob

function anchorageCap({ starbase }: AnchorageParams): number {
	let total = 0
	for (const id of starbase.modules) {
		const row = STARBASE_CATALOG.module({ id })!
		total += row.navalCap
		for (const building of starbase.buildings) {
			for (const boost of STARBASE_CATALOG.building({ id: building })!.boosts) {
				if (boost.module === id) total += boost.navalCap
			}
		}
	}
	return total
}

function soldierJobs({ state, empire }: EmpireParams): number {
	let pops = 0
	for (const colony of state.colonies) if (colony.empire === empire) pops += colony.report.filled.soldier
	return pops / POPS_PER_JOB
}

function baseLines({ state, empire, modifierLines }: CapLinesParams): ExplainLine[] {
	const lines: ExplainLine[] = [{ source: "Base", kind: "base", value: STARBASE_CATALOG.CONSTANTS.navalCapacityBase }, ...modifierLines]
	lines.push({ source: "Soldier jobs", kind: "term", value: soldierJobs({ state, empire }) * STARBASE_CATALOG.CONSTANTS.navalCapPerSoldier })
	for (const starbase of STARBASE_RECORDS.ofEmpire({ state, empire })) lines.push({ source: `Starbase in system ${starbase.system}`, kind: "term", value: anchorageCap({ starbase }) })
	for (const ring of RING_RECORDS.ofEmpire({ state, empire })) lines.push({ source: `Orbital ring in system ${ring.system}`, kind: "term", value: anchorageCap({ starbase: ring }) }) // M33
	return lines
}

function capLines({ state, empire, modifierLines }: CapLinesParams): ExplainLine[] {
	const lines = baseLines({ state, empire, modifierLines })
	const deduction = FLEET_SHARE.deduction({ state, empire, raw: MODIFIERS.sumOf(lines) }) // M51f
	if (deduction > 0) lines.push({ source: "Federation fleet contribution", kind: "term", value: -deduction })
	return lines
}

function rawCap({ state, empire }: EmpireParams): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	return MODIFIERS.sumOf(baseLines({ state, empire, modifierLines: [{ source: "Modifiers", kind: "modifier", value: mods["naval-cap"] ?? 0 }] }))
}

function cap({ state, empire }: EmpireParams): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	return MODIFIERS.sumOf(capLines({ state, empire, modifierLines: [{ source: "Modifiers", kind: "modifier", value: mods["naval-cap"] ?? 0 }] }))
}

function explainCap({ state, empire }: EmpireParams): ExplainLine[] {
	const modifierLines = MODIFIERS.explain({ state, scope: { kind: "empire", empire }, key: "naval-cap" })
	return MODIFIERS.balance({ lines: capLines({ state, empire, modifierLines }), total: cap({ state, empire }) })
}

function used({ state, empire }: EmpireParams): number {
	let total = 0
	for (const fleet of state.fleets.fleets) {
		if (fleet.empire !== empire) continue
		for (const ship of fleet.ships) if (ship.federation === SHIPS.NO_FEDERATION) total += SHIPS.navalSize({ state, empire, ship }) // M51f federation ships count against the federation capacity
	}
	for (const starbase of STARBASE_RECORDS.ofEmpire({ state, empire })) {
		total += starbase.platforms * STARBASE_CATALOG.PLATFORM.navalSize
	}
	return total
}

function multiplier({ state, empire }: EmpireParams): number {
	const limit = cap({ state, empire })
	const load = used({ state, empire })
	return load > limit && limit > 0 ? load / limit : 1
}

export const NAVAL = { cap, rawCap, explainCap, used, multiplier }
