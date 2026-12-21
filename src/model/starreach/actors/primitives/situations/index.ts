import type { StateRef } from "@/model/starreach/actors/primitives/types"
import type { ChooseParams, FindParams, SituationStepParams, StartParams } from "@/model/starreach/actors/primitives/situations/types"
import type { NativeSituation, NativeSituationType } from "@/model/starreach/actors/types"
import { SITUATION } from "@/model/starreach/situations"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.natives().constants[0]
const PULSE = CONSTANTS.pulse
const DAYS_PER_MONTH = 30
const PLAGUE_KILL_CHANCE = 15 / 100
const PLAGUE_PROMOTE_MULT = 2
const PLAGUE_AID_MULT = 0.5
const NWO_WATCH_INSIGHT = 10
const NWO_LEADER_INSIGHT = 1
const MIN_PLAGUE_GROUPS = 2
const TYPES: { type: NativeSituationType; weight: number }[] = [
	{ type: "pre-ftl-plague", weight: PULSE.plague },
	{ type: "pre-ftl-singularity", weight: PULSE.singularity },
	{ type: "pre-ftl-nwo", weight: PULSE.nwo },
]

function rowOf({ type }: { type: NativeSituationType }) {
	return SITUATION.row({ type: `situation-${type}` })
}

function defaultApproach({ type }: { type: NativeSituationType }): string {
	const approaches = rowOf({ type }).approaches
	return (approaches.find((entry) => entry.isDefault) ?? approaches[0]!).id
}

function active({ native, type }: FindParams): NativeSituation | undefined {
	return native.situations.find((entry) => entry.type === type)
}

function start({ native, empire, type }: StartParams): boolean {
	if (native.situations.length > 0) return false
	native.situations.push({ type, empire, progress: 0, approach: defaultApproach({ type }) })
	return true
}

function choose({ native, type, approach }: ChooseParams): boolean {
	const found = active({ native, type })
	if (found === undefined || !rowOf({ type }).approaches.some((entry) => entry.id === approach)) return false
	found.approach = approach
	return true
}

function complete({ native, situation }: Omit<SituationStepParams, "state">): void {
	const post = native.posts.find((entry) => entry.empire === situation.empire)
	if (situation.type !== "pre-ftl-nwo") return
	native.disarmed = true
	if (post !== undefined && native.awareness < 100) post.insight += situation.approach === "aid-leader" ? NWO_LEADER_INSIGHT : NWO_WATCH_INSIGHT
}

function plague({ state, native, situation }: SituationStepParams): void {
	const mult = situation.approach === "promote-disease" ? PLAGUE_PROMOTE_MULT : situation.approach === "provide-aid" ? PLAGUE_AID_MULT : 1
	if (native.pops > MIN_PLAGUE_GROUPS * CONSTANTS.popGroupSize && STATE.rng({ state }).random() < PLAGUE_KILL_CHANCE * mult) native.pops -= CONSTANTS.popGroupSize // kill_single_pop, 00_scripted_effects.txt:9102
}

function step({ state, native, situation }: SituationStepParams): void {
	const row = rowOf({ type: situation.type })
	situation.progress += row.monthly.base
	if (situation.type === "pre-ftl-plague") plague({ state, native, situation })
	if (situation.progress < SITUATION.completeAt({ row })) return
	native.situations = native.situations.filter((entry) => entry !== situation)
	complete({ native, situation })
}

function pulse({ state, native }: Omit<SituationStepParams, "situation">): void {
	native.pulseCooldown = Math.max(0, native.pulseCooldown - 1)
	if (native.pulseCooldown > 0 || native.posts.length === 0 || native.awareness >= 100) return
	const rng = STATE.rng({ state })
	if (rng.random() * 100 >= PULSE.gateMonthlyWeight) return
	native.pulseCooldown = PULSE.gateCooldownDays / DAYS_PER_MONTH
	let roll = rng.random() * PULSE.total
	for (const entry of TYPES) {
		roll -= entry.weight
		if (roll < 0) {
			start({ state, native, empire: rng.choice(native.posts).empire, type: entry.type })
			return
		}
	}
}

function month({ state }: StateRef): void {
	for (const native of state.actors.primitives) {
		if (native.status !== "native") continue
		for (const situation of [...native.situations]) step({ state, native, situation })
		pulse({ state, native })
	}
}

export const NATIVE_SITUATIONS = { start, choose, active, month }
