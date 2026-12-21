import { FLAGS } from "@/model/starreach/flags"
import { BODIES } from "@/model/starreach/generation/bodies"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { ColonyModifierParams, EmpireRef, FlagRemovalParams, RuleParams, SpawnPlanetParams, SystemRef } from "@/model/starreach/infernals/world/types"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { TABLES } from "@/model/starreach/tables"
import { WORLD_BODIES } from "@/model/starreach/world-change/bodies"
import { WORLDS } from "@/model/starreach/worlds"

const PREFIX = "world:"
const ORIGIN = "red-giant"
const DAWN_ORIGIN = "cosmic-dawn"
const DAWN_HOMEWORLD = "cosmic_dawn_homeworld"
const SITUATION = "situation-red-giant-expansion"
const UNSTABLE = "red_giant_unstable"
const NO_BODY = -1
const MITIGATED = "red-giant-exploded-mitigated"
const EXPLODED = "red-giant-exploded"
let carriers: number[] = []

function homeOf({ state, empire }: EmpireRef): number {
	return state.galaxy.homes[empire] ?? NO_BODY
}

function starOf({ state, system }: SystemRef): number {
	return BODIES.ofSystem({ state, system }).find((body) => state.worlds.bodies.primaryStar[body] === 1) ?? NO_BODY
}

function coloniesOf({ state, system }: SystemRef) {
	return state.colonies.filter((colony) => colony.system === system)
}

function bodyOfClass({ state, system, classId }: SystemRef & { classId: string }): number[] {
	return BODIES.ofSystem({ state, system }).filter((body) => state.worlds.bodies.classId[body] === classId)
}

function setColonyModifier({ state, system, sign, id }: ColonyModifierParams): void {
	const inSystem = coloniesOf({ state, system })
	const targets = sign === "+" && id === MITIGATED ? inSystem.filter((colony) => carriers.includes(colony.id)) : inSystem
	const swapped: number[] = []
	for (const colony of targets) {
		const record = SECTOR_RECORDS.ofColony({ state, colony: colony.id })
		if (record === undefined) continue
		if (record.modifiers.some((entry) => entry.id === id)) swapped.push(colony.id)
		record.modifiers = record.modifiers.filter((entry) => entry.id !== id)
		if (sign === "+") record.modifiers.push({ id, expires: -1 })
	}
	if (sign === "-" && id === EXPLODED) carriers = swapped
}

function removeFlagged({ state, system, flag }: FlagRemovalParams): void {
	const row = TABLES.infernals().planets.find((entry) => entry.flag === flag)
	if (row === undefined) return
	for (const body of bodyOfClass({ state, system, classId: row.class })) WORLD_BODIES.remove({ state, body })
}

function spawnPlanet({ state, system, spec }: SpawnPlanetParams): void {
	const [classId, orbit, angle, deposit] = spec
	const anchor = starOf({ state, system })
	if (anchor === NO_BODY) return
	WORLD_BODIES.spawn({ state, system, classId: classId!, placement: { kind: "offset", anchor, orbit: Number(orbit), angle: Number(angle) }, deposits: deposit === undefined || deposit === "" ? [] : [deposit] })
}

function killPops({ state, system, share }: SystemRef & { share: number }): void {
	for (const colony of coloniesOf({ state, system })) for (const group of colony.groups) group.count -= group.count * share
}

function grow({ state, empire }: EmpireRef): void {
	const situation = state.situations.active.find((entry) => entry.type === SITUATION && entry.empire === empire)
	const star = starOf({ state, system: homeOf({ state, empire }) })
	if (situation === undefined || star === NO_BODY) return
	const { size } = TABLES.infernals()
	WORLD_BODIES.setSize({ state, body: star, size: size.base + situation.progress / size.divisor })
}

function setDeposit({ state, system, id }: SystemRef & { id: string }): void {
	const star = starOf({ state, system })
	if (star === NO_BODY) return
	DEPOSITS.clear({ deposits: state.worlds.deposits, body: star })
	DEPOSITS.add({ deposits: state.worlds.deposits, body: star, id })
}

function rule({ state, empire, name }: RuleParams): boolean {
	if (!name.startsWith(PREFIX)) return false
	const system = homeOf({ state, empire })
	const [verb, ...rest] = name.slice(PREFIX.length).split(":")
	if (system === NO_BODY) return false
	if (verb === "star-size") grow({ state, empire })
	else if (verb === "set-size") WORLD_BODIES.setSize({ state, body: starOf({ state, system }), size: Number(rest[0]) })
	else if (verb === "change-class") WORLDS.changeClass({ state, body: starOf({ state, system }), to: rest[0]!, clearBlockers: false, rerollDeposits: false })
	else if (verb === "star-class") WORLD_BODIES.setStarClass({ state, system, starClass: rest[0]! })
	else if (verb === "set-deposit") setDeposit({ state, system, id: rest[0]! })
	else if (verb === "unflag-star") delete FLAGS.of({ state, empire })[rest[0]!]
	else if (verb === "remove-flagged") removeFlagged({ state, system, flag: rest[0]! })
	else if (verb === "spawn-planet") spawnPlanet({ state, system, spec: rest })
	else if (verb === "kill-pops") killPops({ state, system, share: Number(rest[0]) })
	else if (verb === "colony-modifier") setColonyModifier({ state, system, sign: rest[0]!, id: rest[1]! })
	else return false
	return true
}

function unstable({ state, system }: SystemRef): boolean {
	return state.empireTypes.some((type, empire) => type.origin === ORIGIN && !ACTOR_ROSTER.isActor({ state, empire }) && homeOf({ state, empire }) === system && FLAGS.value({ state, empire, flag: UNSTABLE }) > 0)
}

function seed({ state }: { state: SystemRef["state"] }): void {
	const { start } = TABLES.infernals()
	state.empireTypes.forEach((type, empire) => {
		if (type.origin === DAWN_ORIGIN && !ACTOR_ROSTER.isActor({ state, empire })) FLAGS.raise({ state, empire, flag: DAWN_HOMEWORLD })
		if (type.origin !== ORIGIN || ACTOR_ROSTER.isActor({ state, empire })) return
		const system = homeOf({ state, empire })
		FLAGS.raise({ state, empire, flag: UNSTABLE })
		setDeposit({ state, system, id: start.star })
		for (const inner of start.inner) {
			const row = TABLES.infernals().planets.find((entry) => entry.flag === inner.flag)
			const body = row === undefined ? undefined : bodyOfClass({ state, system, classId: row.class })[0]
			if (body !== undefined) DEPOSITS.add({ deposits: state.worlds.deposits, body, id: inner.deposit })
		}
	})
}

export const INFERNAL_WORLD = { rule, unstable, seed }
