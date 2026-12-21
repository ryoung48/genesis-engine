import type { Colony } from "@/model/starreach/colonies/types"
import { COLONY } from "@/model/starreach/colonies"
import { BODIES } from "@/model/starreach/generation/bodies"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { SHROUD_AURAS } from "@/model/starreach/shroud/auras"
import type { AccordParams, AccordTargetRef } from "@/model/starreach/shroud/accords/types"
import { TABLES } from "@/model/starreach/tables"
import { WORLDS } from "@/model/starreach/worlds"

const C = TABLES.auras().constants[0]
const EXCLUDED: ReadonlySet<string> = new Set(C.hindsightExcluded)
const ARTIFICIAL: ReadonlySet<string> = new Set(C.artificialClasses)
const UNINHABITABLE: ReadonlySet<string> = new Set(C.transformationClasses)
const NAMES: ReadonlySet<string> = new Set(["hindsight", "transformation"])

function nomadic({ state, empire }: AccordTargetRef): boolean {
	return state.governments[empire]?.nomadic === true
}

function hindsightEligible({ state, empire }: AccordTargetRef): Colony[] {
	return state.colonies.filter((colony) => {
		const classId = state.worlds.bodies.classId[colony.body]!
		return colony.empire === empire && SHROUD_AURAS.at({ state, system: colony.system })?.owner === empire && !ARTIFICIAL.has(classId) && !EXCLUDED.has(classId)
	})
}

function transformationTargets({ state, empire }: AccordTargetRef): number[] {
	const found: number[] = []
	for (let system = 0; system < state.galaxy.systemOwner.length; system++) {
		if (state.galaxy.systemOwner[system] !== empire) continue
		for (const body of BODIES.ofSystem({ state, system })) {
			if (UNINHABITABLE.has(state.worlds.bodies.classId[body]!) && !state.colonies.some((colony) => colony.body === body)) found.push(body)
		}
	}
	return found
}

function hindsightTargets(params: AccordTargetRef): number {
	return nomadic(params) ? 0 : hindsightEligible(params).length
}

function targets(params: AccordTargetRef): { hindsight: boolean; transformation: boolean } {
	if (nomadic(params)) return { hindsight: false, transformation: false }
	return { hindsight: hindsightTargets(params) > 0, transformation: transformationTargets(params).length > 0 }
}

function choiceWeight({ colony }: { colony: Colony }): number {
	const pops = COLONY.totalPops({ groups: colony.groups })
	return C.hindsightAi.reduce((weight, step) => (pops <= step.max ? weight * step.factor : weight), 1)
}

function hindsightCandidates({ state, empire, rng }: AccordTargetRef & { rng: AccordParams["rng"] }): Colony[] {
	const eligible = hindsightEligible({ state, empire })
	const first = eligible[rng.randint(0, eligible.length - 1)]!
	return [first, ...eligible.filter((colony) => colony !== first)].slice(0, C.hindsightChoices)
}

function hindsight({ state, empire, rng }: AccordParams): void {
	if (hindsightTargets({ state, empire }) === 0) return
	const candidates = hindsightCandidates({ state, empire, rng })
	const weights = candidates.map((colony) => choiceWeight({ colony }))
	const chosen = candidates[rng.weightedIndex({ length: candidates.length, weightAt: (index) => weights[index]! })]!
	WORLDS.changeClass({ state, body: chosen.body, to: C.relicClass, clearBlockers: true, rerollDeposits: false })
	DEPOSITS.clear({ deposits: state.worlds.deposits, body: chosen.body })
	for (const system of SHROUD_AURAS.systemsOf({ state, empire })) SHROUD_AURAS.addIntensity({ state, system, amount: C.surgeDecrease })
}

function transformation({ state, empire, rng }: AccordParams): void {
	const found = transformationTargets({ state, empire })
	if (found.length === 0) return
	const body = found[rng.randint(0, found.length - 1)]!
	state.worlds.bodies.size[body] = C.gaiaSize
	WORLDS.changeClass({ state, body, to: C.gaiaClass, clearBlockers: false, rerollDeposits: true })
}

function handles({ name }: { name: string }): boolean {
	return NAMES.has(name)
}

function apply(params: AccordParams): void {
	if (params.name === "hindsight") hindsight(params)
	else transformation(params)
}

export const SHROUD_ACCORDS = { handles, apply, targets }
