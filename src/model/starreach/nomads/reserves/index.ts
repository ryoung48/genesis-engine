import { MATH } from "@/model/shared/math/core"
import type { Reserve } from "@/model/starreach/nomads/types"
import { NOMAD_LEVELS } from "@/model/starreach/nomads/levels"
import type { ReserveRef, ReserveStateRef } from "@/model/starreach/nomads/reserves/types"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.nomads().constants[0]

function capacity({ state, empire }: ReserveRef): number {
	let total = C.reservesBase
	for (const arkship of state.actors.nomads.arkships) {
		if (arkship.empire !== empire) continue
		const level = NOMAD_LEVELS.of({ level: arkship.level })
		total += C.reservesPerTier[level.rank]! + (level.kind === "civilian" ? C.reservesCivilianPerTier[level.rank]! : 0) // 08_script_values_nomads.txt:1274-1340 nomad_max_operational_reserves
	}
	return total
}

function stockOf({ state, empire }: ReserveRef): number {
	const { energy, minerals } = state.stockpiles[empire]!.resources
	return energy + minerals
}

function recordOf({ state, empire }: ReserveRef): Reserve | undefined {
	return state.actors.nomads.reserves.find((entry) => entry.empire === empire)
}

function level({ state, empire }: ReserveRef): number {
	return recordOf({ state, empire })?.level ?? C.reservesInitial
}

function share({ state, empire }: ReserveRef): number {
	return level({ state, empire }) / capacity({ state, empire })
}

function open({ state, empire }: ReserveRef): void {
	state.actors.nomads.reserves.push({ empire, level: C.reservesInitial, stock: stockOf({ state, empire }) })
}

function month({ state }: ReserveStateRef): void {
	for (const empire of new Set(state.actors.nomads.arkships.map((arkship) => arkship.empire))) {
		const record = recordOf({ state, empire })
		if (record === undefined) {
			open({ state, empire })
			continue
		}
		const stock = stockOf({ state, empire })
		record.level = MATH.clamp({ value: record.level + stock - record.stock, lo: 0, hi: capacity({ state, empire }) }) // 00_resource_converters.txt:1-35 affected_situation_mult 1: income adds progress, spending removes it
		record.stock = stock
	}
}

export const NOMAD_RESERVES = { capacity, level, share, open, month }
