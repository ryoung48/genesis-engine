import { NATIVE_AWARENESS } from "@/model/starreach/actors/primitives/awareness"
import { NATIVE_EMPIRE } from "@/model/starreach/actors/primitives/empire"
import type { ProgressParams } from "@/model/starreach/actors/primitives/progress/types"
import type { StateRef } from "@/model/starreach/actors/primitives/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const NATIVES = TABLES.natives()
const C = NATIVES.constants[0]
const LAST_AGE = NATIVES.ages.length - 1
const GATE_TOTAL = C.gateNothing + C.gateBreakthrough + C.gateSetback

function gate({ state, native }: ProgressParams): void {
	if (native.modifier !== "none") {
		native.modifierMonths -= 1
		if (native.modifierMonths <= 0) native.modifier = "none"
		return
	}
	const rng = STATE.rng({ state })
	const roll = rng.random() * GATE_TOTAL
	if (roll < C.gateNothing) return
	const breakthrough = roll < C.gateNothing + C.gateBreakthrough
	if (!breakthrough && native.progress < C.setbackMinProgress) return
	native.modifier = breakthrough ? "breakthrough" : "setback"
	native.modifierMonths = rng.choice(breakthrough ? C.breakthroughMonths : C.setbackMonths)
}

function multiplier({ state, native }: ProgressParams): number {
	let mult = 1
	if (native.modifier === "breakthrough") mult *= C.breakthroughMult
	if (native.modifier === "setback") mult *= C.setbackMult
	if (state.day / C.daysPerYear < state.actors.midGameStart) mult *= C.earlyGameMult
	if (native.enlightened >= 0) mult *= C.openEnlightenmentMult
	return mult
}

function ageUp({ native }: ProgressParams): void {
	native.age += 1
	native.pops += NATIVES.ages[native.age]!.growth * C.popGroupSize // create_pop_group, pre_ftl_scripted_effects.txt:2051
	native.progress = 0
	native.modifier = "none"
	native.modifierMonths = 0
}

function step({ state, native }: ProgressParams): void {
	gate({ state, native })
	const age = NATIVES.ages[native.age]!
	native.progress += (age.rate + NATIVE_AWARENESS.progressAdd({ awareness: native.awareness })) * multiplier({ state, native })
	if (native.progress < C.stageEnd) return
	if (native.age < LAST_AGE) ageUp({ state, native })
	else NATIVE_EMPIRE.reachFtl({ state, native })
}

function month({ state }: StateRef): void {
	for (const native of [...state.actors.primitives]) {
		if (native.kind === "pre-ftl" && native.status === "native") step({ state, native })
	}
}

export const NATIVE_PROGRESS = { month }
