import { AI_STARBASE_TARGETS } from "@/model/starreach/ai/starbases/targets"
import type { BaseRef, BypassParams, CompareParams, HoldsParams, ModuleCountParams, SectorParams, WeighParams } from "@/model/starreach/ai/starbases/conditions/types"
import { OFFERS } from "@/model/starreach/research/offers"
import { CONDITIONS } from "@/model/starreach/conditions"
import { NAVAL } from "@/model/starreach/starbases/naval"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"

function compare({ left, cmp, right }: CompareParams): boolean {
	switch (cmp) {
		case "=":
			return left === right
		case "<":
			return left < right
		case ">":
			return left > right
		case "<=":
			return left <= right
		case ">=":
			return left >= right
		case "!=":
			return left !== right
	}
}

function planned({ starbase }: Pick<BaseRef, "starbase">): string[] {
	return [...starbase.modules, ...starbase.queue.filter((order) => order.kind === "module").map((order) => order.target)]
}

function moduleCount({ starbase, module }: ModuleCountParams): number {
	return planned({ starbase }).filter((id) => id === module).length
}

function empireBases({ state, empire, module }: { state: BaseRef["state"]; empire: number; module: string }): number {
	return STARBASE_RECORDS.ofEmpire({ state, empire }).filter((base) => moduleCount({ starbase: base, module }) > 0).length
}

function sectorCapital({ state, starbase }: BaseRef): boolean {
	return state.sectors.list.some((sector) => sector.empire === starbase.empire && state.colonies[sector.capital]?.system === starbase.system)
}

function stations({ state, starbase }: BaseRef): number {
	return state.territory.stations.filter((station) => station.empire === starbase.empire && state.worlds.bodies.system[station.body] === starbase.system).length
}

function controlledSystems({ state, starbase }: BaseRef): number {
	let count = 0
	for (const owner of state.galaxy.systemOwner) if (owner === starbase.empire) count++
	return count
}

function navalPercent({ state, starbase }: BaseRef): number {
	const cap = NAVAL.cap({ state, empire: starbase.empire })
	return cap > 0 ? NAVAL.used({ state, empire: starbase.empire }) / cap : 0
}

function bypassed({ state, system, kind }: BypassParams): boolean {
	return state.actors.bypasses.some((bypass) => bypass.active && bypass.kind === kind && (bypass.a === system || bypass.b === system))
}

function sectorSystems({ state, starbase }: BaseRef): readonly number[] {
	const sector = state.sectors.list.find((entry) => entry.id === state.sectors.systemSector[starbase.system])
	return sector?.systems ?? []
}

function sectorBaseNotTypes({ state, starbase, typeOf, types }: SectorParams): boolean {
	return sectorSystems({ state, starbase, typeOf }).some((system) => {
		const base = state.starbases.bases.find((entry) => entry.system === system)
		if (base === undefined) return false
		const kind = typeOf(base)
		return kind === undefined || !types.includes(kind)
	})
}

function sectorHasCapital({ state, starbase, typeOf }: BaseRef): boolean {
	return sectorSystems({ state, starbase, typeOf }).includes(state.galaxy.homes[starbase.empire]!)
}

function holds({ state, starbase, typeOf, condition }: HoldsParams): boolean {
	const base: BaseRef = { state, starbase, typeOf }
	const { empire, system } = starbase
	const again = (inner: HoldsParams["condition"]): boolean => holds({ ...base, condition: inner })
	switch (condition.op) {
		case "const":
			return condition.value
		case "and":
			return condition.args.every(again)
		case "or":
			return condition.args.some(again)
		case "not":
			return !again(condition.arg)
		case "owner":
			return condition.predicate.op === "const" ? condition.predicate.value : CONDITIONS.evaluate({ predicate: condition.predicate, context: OFFERS.context({ state, empire }) })
		case "sector-capital":
			return sectorCapital(base)
		case "capital-system":
			return state.galaxy.homes[empire] === system
		case "inside-nebula":
			return state.worlds.systems.inNebula[system] === 1
		case "bottleneck":
			return AI_STARBASE_TARGETS.bottleneck({ state, system })
		case "foreign-near":
			return AI_STARBASE_TARGETS.foreignNear({ state, empire, system, jumps: condition.steps })
		case "hostile-near":
			return AI_STARBASE_TARGETS.hostileNear({ state, empire, system, jumps: condition.steps })
		case "foreign-neighbor":
			return AI_STARBASE_TARGETS.foreignNeighbor({ state, empire, system })
		case "system-bypass":
			return bypassed({ state, system, kind: condition.kind })
		case "sector-has-capital-system":
			return sectorHasCapital(base)
		case "sector-base-not-types":
			return sectorBaseNotTypes({ ...base, types: condition.types })
		case "empire-base-not-types":
			return STARBASE_RECORDS.ofEmpire({ state, empire }).some((other) => {
				const kind = typeOf(other)
				return kind === undefined || !condition.types.includes(kind)
			})
		case "empire-module-bases":
			return compare({ left: empireBases({ state, empire, module: condition.module }), cmp: condition.cmp, right: condition.value })
		case "has-module":
			return moduleCount({ starbase, module: condition.module }) > 0
		case "module-count":
			return compare({ left: moduleCount({ starbase, module: condition.module }), cmp: condition.cmp, right: condition.value })
		case "stations":
			return compare({ left: stations(base), cmp: condition.cmp, right: condition.value })
		case "controlled-systems":
			return compare({ left: controlledSystems(base), cmp: condition.cmp, right: condition.value })
		case "naval-used-percent":
			return compare({ left: navalPercent(base), cmp: condition.cmp, right: condition.value })
	}
}

function weigh({ state, starbase, typeOf, weight }: WeighParams): number {
	let value = weight.base
	for (const modifier of weight.modifiers) {
		if (!holds({ state, starbase, typeOf, condition: modifier.when })) continue
		if (modifier.factor !== undefined) value *= modifier.factor
		if (modifier.add !== undefined) value += modifier.add
	}
	return value
}

export const AI_STARBASE_CONDITIONS = { holds, weigh, planned, moduleCount }
