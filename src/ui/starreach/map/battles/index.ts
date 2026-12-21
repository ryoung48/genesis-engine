import { BATTLES } from "@/model/starreach/views/battles"
import type { BattleLedger, Ring, RingKind, RingParams, UpdateParams } from "@/ui/starreach/map/battles/types"

const BATTLE_RING_SCALE = 1.5
const BATTLE_PULSE_MS = 1000
const BATTLE_FADE_DAYS = 30
const PULSE_DEPTH = 0.15
const KINDS: readonly RingKind[] = ["space", "ground", "bombard"]
const BOMBARD_SCALE = 1.2

function empty(): BattleLedger {
	return new Map()
}

function update({ ledger, marks, day }: UpdateParams): void {
	for (let at = 0; at < marks.length; at += BATTLES.BATTLE_STRIDE) {
		const system = marks[at]!
		const kind = KINDS[marks[at + 1]!]!
		ledger.set(`${system}:${kind}`, { system, kind, lastDay: day })
	}
	for (const [key, entry] of ledger) if (day - entry.lastDay > BATTLE_FADE_DAYS || day < entry.lastDay) ledger.delete(key)
}

function rings({ ledger, day, nowMs }: RingParams): Ring[] {
	const result: Ring[] = []
	for (const entry of ledger.values()) {
		const age = day - entry.lastDay
		const alpha = age <= 0 ? 1 : Math.max(0, 1 - age / BATTLE_FADE_DAYS)
		const pulse = entry.kind === "bombard" ? 0 : Math.sin((2 * Math.PI * nowMs) / BATTLE_PULSE_MS) * PULSE_DEPTH
		const scale = entry.kind === "bombard" ? BOMBARD_SCALE : BATTLE_RING_SCALE * (1 + (age <= 0 ? pulse : 0))
		result.push({ system: entry.system, kind: entry.kind, scale, alpha })
	}
	return result
}

export const BATTLE_MARKERS = { BATTLE_RING_SCALE, BATTLE_PULSE_MS, BATTLE_FADE_DAYS, empty, update, rings }
