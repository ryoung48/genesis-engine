import { GRAPH } from "@/model/shared/graph"
import { FAUNA_HOSTILITY } from "@/model/starreach/actors/fauna/hostility"
import { VOIDWORM_ACTOR } from "@/model/starreach/voidworms/actor" // M39b
import type { ClosedParams, EmpireParams, HuntParams, PowerCache, Target } from "@/model/starreach/actors/fauna/ai/types"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { CLAIMS } from "@/model/starreach/claims"
import { COMMANDS } from "@/model/starreach/commands"
import type { Fleet } from "@/model/starreach/fleets/types"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { FLEETS } from "@/model/starreach/fleets"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { TABLES } from "@/model/starreach/tables"
import type { GameState } from "@/model/starreach/state/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const C = TABLES.fauna().constants[0]
const DAYS_PER_MONTH = PROGRESSION.DAYS_PER_YEAR / 12
const caches = new WeakMap<object, PowerCache>()

function hostileMonster({ state, empire }: EmpireParams): boolean {
	const record = ACTOR_ROSTER.recordOf({ state, empire })
	if (record?.kind === "guardian") return true // M24: guardians are monsters that always fight
	if (VOIDWORM_ACTOR.crisis({ state, empire })) return true // M39b: the plague voidworms are monsters while the crisis runs
	return record?.kind === "fauna" && FAUNA_HOSTILITY.hostileActor({ actor: record.type })
}

function cacheOf({ state }: { state: GameState }): PowerCache {
	const month = Math.floor(state.day / DAYS_PER_MONTH)
	const known = caches.get(state.actors.fauna)
	if (known !== undefined && known.month === month) return known
	const threats = new Map<number, number>()
	for (const fleet of state.fleets.fleets) {
		if (!hostileMonster({ state, empire: fleet.empire })) continue
		threats.set(fleet.system, (threats.get(fleet.system) ?? 0) + FLEET_POWER.of({ state, fleet }))
	}
	const fresh = { month, threats, empires: new Map<number, number>() }
	caches.set(state.actors.fauna, fresh)
	return fresh
}

function powerOf({ state, empire }: EmpireParams): number {
	const cache = cacheOf({ state })
	const known = cache.empires.get(empire)
	if (known !== undefined) return known
	const power = FLEET_POWER.ofEmpire({ state, empire })
	cache.empires.set(empire, power)
	return power
}

function dangerous({ state, empire, system }: ClosedParams): boolean {
	const threat = cacheOf({ state }).threats.get(system)
	if (threat === undefined || !ACTOR_ROSTER.runsAi({ state, empire })) return false
	return threat > powerOf({ state, empire })
}

function idle({ state, empire }: EmpireParams): Fleet[] {
	return FLEETS.ofRole({ state, empire, role: "military" }).filter((fleet) => fleet.travelLeft === 0 && fleet.route.length === 0 && fleet.jump.windup === 0)
}

function targets({ state, empire }: EmpireParams): Target[] {
	const { galaxy } = state
	const owned = [...Array(galaxy.systemCount).keys()].filter((system) => galaxy.systemOwner[system] === empire)
	const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: owned, maxHops: 1 })
	const found = new Map<number, Target>()
	for (const fleet of state.fleets.fleets) {
		const record = ACTOR_ROSTER.recordOf({ state, empire: fleet.empire })
		if (record?.kind !== "fauna" && record?.kind !== "guardian" && !VOIDWORM_ACTOR.crisis({ state, empire: fleet.empire })) continue // M39b
		const hostile = hostileMonster({ state, empire: fleet.empire })
		const wanted = hostile ? dist[fleet.system]! >= 0 : CLAIMS.has({ state, empire, system: fleet.system })
		if (!wanted) continue
		const known = found.get(fleet.system)
		const threat = (known?.threat ?? 0) + FLEET_POWER.of({ state, fleet })
		found.set(fleet.system, { system: fleet.system, threat, hostile, actor: fleet.empire })
	}
	return [...found.values()].sort((a, b) => a.threat - b.threat || a.system - b.system)
}

function hunt({ state, empire, target }: HuntParams): void {
	if (!target.hostile) FAUNA_HOSTILITY.provoke({ state, empire, actor: target.actor })
	for (const fleet of idle({ state, empire })) {
		if (fleet.system !== target.system) COMMANDS.apply({ state, command: { kind: "move-fleet", empire, fleet: fleet.id, stops: [target.system] } })
	}
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire }) || state.wars.eliminated.includes(empire) || WAR_RECORDS.warsOf({ state, empire }).length > 0) continue
		const strength = idle({ state, empire }).reduce((total, fleet) => total + FLEET_POWER.of({ state, fleet }), 0)
		const target = targets({ state, empire }).find((entry) => entry.threat * C.engageMult <= strength)
		if (target !== undefined) hunt({ state, empire, target })
	}
}

export const FAUNA_AI = { dangerous, step }
