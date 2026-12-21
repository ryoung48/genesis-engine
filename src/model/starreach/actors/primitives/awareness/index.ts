import type { AwarenessLevel, EraParams, GainParams, LevelParams, SourceParams } from "@/model/starreach/actors/primitives/awareness/types"
import type { StateRef } from "@/model/starreach/actors/primitives/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const NATIVES = TABLES.natives()
const C = NATIVES.constants[0]
const MONTHS_PER_YEAR = 12
const FLEET_COOLDOWN_MONTHS = 6
const SOURCE_AMOUNTS = new Map(NATIVES.awarenessSources.map((row) => [row.id, row.amount]))

function level({ awareness }: LevelParams): AwarenessLevel {
	if (awareness < 1) return "unaware"
	if (awareness < C.awarenessLowLimit) return "low"
	if (awareness < C.awarenessPartialLimit) return "partial"
	if (awareness < C.awarenessHighLimit) return "high"
	return "full"
}

function progressAdd({ awareness }: LevelParams): number {
	const ranks: Record<AwarenessLevel, number> = { unaware: 0, low: C.awarenessLow, partial: C.awarenessPartial, high: C.awarenessHigh, full: C.awarenessFull }
	return ranks[level({ awareness })]
}

function eraOf({ native }: EraParams): string {
	return NATIVES.ages[native.age]!.era
}

function amountOf({ id }: SourceParams): number {
	return SOURCE_AMOUNTS.get(id)!
}

function gain({ state, native, amount }: GainParams): void {
	if (STATE.rng({ state }).random() < C.gainPerEra[eraOf({ native })]!) native.awareness = Math.min(C.awarenessMax, native.awareness + amount)
}

function set({ native }: EraParams): void {
	native.awareness = C.awarenessMax
}

function observersOf({ state, native }: GainParams): number {
	return state.fleets.fleets.filter((fleet) => fleet.system === native.system && fleet.empire >= 0 && !state.actors.records.some((record) => record.empire === fleet.empire)).length
}

function decay({ state, native }: GainParams): void {
	if (native.awareness <= C.decayMinAwareness || native.awareness >= C.awarenessMax) return
	if (STATE.rng({ state }).random() < C.decayPerEra[eraOf({ native })]!) native.awareness -= 1
}

function month({ state }: StateRef): void {
	for (const native of state.actors.primitives) {
		if (native.status !== "native" || native.kind !== "pre-ftl") continue
		const probe = { state, native, amount: 0 }
		decay(probe)
		native.cooldown = Math.max(0, native.cooldown - 1)
		if (native.cooldown === 0 && observersOf(probe) > 0) {
			gain({ ...probe, amount: amountOf({ id: "awareness.100" }) })
			native.cooldown = FLEET_COOLDOWN_MONTHS
		}
		for (const post of native.posts) if (post.months > 0 && post.months % MONTHS_PER_YEAR === 0) gain({ ...probe, amount: amountOf({ id: "awareness.110" }) })
	}
}

export const NATIVE_AWARENESS = { level, progressAdd, amountOf, gain, set, month }
