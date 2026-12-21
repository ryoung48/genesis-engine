import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { NATIVE_ACTIONS } from "@/model/starreach/actors/primitives/actions"
import { NATIVE_INTERFERENCE } from "@/model/starreach/actors/primitives/interference"
import type { Primitive } from "@/model/starreach/actors/types"
import type { EmpireParams, NativeParams } from "@/model/starreach/ai/natives/types"
import { AI_WAR_ARMIES } from "@/model/starreach/ai/war/armies"
import { ARMIES } from "@/model/starreach/armies"
import { COMMANDS } from "@/model/starreach/commands"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { FLEETS } from "@/model/starreach/fleets"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import { PROJECTS } from "@/model/starreach/territory/projects"
import { STATIONS } from "@/model/starreach/territory/stations"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const NATIVES = TABLES.natives()
const C = NATIVES.constants[0]
const OBSERVATION_MISSIONS = NATIVES.missions.filter((row) => row.scaled)
const SPARE_SHIPS = 1
const LAST_AGE = NATIVES.ages.length - 1

function ownedNatives({ state, empire }: EmpireParams): Primitive[] {
	return state.actors.primitives.filter((native) => native.status === "native" && state.galaxy.systemOwner[native.system] === empire)
}

function mission({ state, empire }: EmpireParams): string {
	const level = NATIVE_INTERFERENCE.of({ state, empire })
	const options = OBSERVATION_MISSIONS.filter((row) => row.id !== "specimen-collection" || level === "active" || level === "aggressive").map((row) => ({ v: row.id, w: row.weight }))
	return STATE.rng({ state }).weightedChoice(options)!
}

function observe({ state, empire }: EmpireParams): void {
	const idle = PROJECTS.idleShips({ state, empire, role: "construction" })
	const targets = ownedNatives({ state, empire }).filter((native) => native.kind === "pre-ftl" && !native.posts.some((post) => post.empire === empire))
	for (const native of targets) {
		if (idle.length <= SPARE_SHIPS || state.stockpiles[empire]!.resources.minerals < 2 * STATIONS.STATION_COST.amount) return
		const ship = idle[0]!
		const result = COMMANDS.apply({ state, command: { kind: "build-observation-post", empire, ship: ship.id, primitive: native.id, mission: mission({ state, empire }) } })
		if (result.accepted) idle.shift()
	}
}

function uplift({ state, empire }: EmpireParams): void {
	if (!PERSONALITY.has({ state, empire, behaviour: "uplifter" })) return
	const target = ownedNatives({ state, empire }).find((native) => native.kind === "pre-sapient")
	if (target !== undefined) COMMANDS.apply({ state, command: { kind: "uplift-primitive", empire, primitive: target.id } })
}

function enlighten({ state, empire }: EmpireParams): void {
	if (!PERSONALITY.has({ state, empire, behaviour: "uplifter" })) return
	for (const native of ownedNatives({ state, empire })) COMMANDS.apply({ state, command: { kind: "enlighten-primitive", empire, primitive: native.id } })
}

function infiltrate({ state, empire }: EmpireParams): void {
	if (!PERSONALITY.has({ state, empire, behaviour: "infiltrator" })) return
	for (const native of ownedNatives({ state, empire })) {
		if (native.kind === "pre-ftl" && native.age === LAST_AGE) COMMANDS.apply({ state, command: { kind: "integrate-primitive", empire, primitive: native.id } })
	}
}

function land({ state, empire, native }: NativeParams): void {
	for (const fleet of FLEETS.ofRole({ state, empire, role: "transport" })) {
		if (fleet.travelLeft > 0 || fleet.route.length > 0 || ARMIES.carried({ state, fleet: fleet.id }).length === 0) continue
		if (fleet.system !== native.system) {
			COMMANDS.apply({ state, command: { kind: "move-fleet", empire, fleet: fleet.id, stops: [native.system] } })
			continue
		}
		if (NATIVE_ACTIONS.attack({ state, empire, fleet: fleet.id }) >= C.invasionPowerRatio * NATIVE_ACTIONS.defense({ native })) {
			COMMANDS.apply({ state, command: { kind: "invade-primitive", empire, fleet: fleet.id, primitive: native.id } })
		}
	}
}

function invade({ state, empire }: EmpireParams): void {
	if (!PERSONALITY.has({ state, empire, behaviour: "dominator" })) return
	const target = ownedNatives({ state, empire }).filter((native) => native.kind === "pre-ftl").sort((a, b) => NATIVE_ACTIONS.defense({ native: a }) - NATIVE_ACTIONS.defense({ native: b }) || a.id - b.id)[0]
	if (target === undefined) return
	if (!AI_WAR_ARMIES.enough({ state, empire })) AI_WAR_ARMIES.recruit({ state, empire })
	land({ state, empire, native: target })
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.stockpiles.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		observe({ state, empire })
		uplift({ state, empire })
		enlighten({ state, empire })
		infiltrate({ state, empire })
		invade({ state, empire })
	}
}

export const AI_NATIVES = { step }
