import { CLAIMS } from "@/model/starreach/claims"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import type {
	BorderParams,
	ClaimParams,
	CompleteParams,
	EmpireRef,
	FrontierParams,
	OutpostParams,
} from "@/model/starreach/territory/outposts/types"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { PROJECTS } from "@/model/starreach/territory/projects"
import { TABLES } from "@/model/starreach/tables"
import type { Cost, ProjectResult } from "@/model/starreach/territory/projects/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"

function outpostArmor(): number {
	return TABLES.starbases().starbaseLevels[0].armor
}

const OUTPOST_COST: Cost = { resource: "alloys", amount: 100 }

function costOf({ state, empire }: EmpireRef): Cost {
	return { resource: OUTPOST_COST.resource, amount: OUTPOST_COST.amount * Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["outpost-cost"] ?? 0)) }
}
// EXPANSION_COST_BASE, EXPANSION_COST_DISTANCE and EXPANSION_COST_MAX in 00_defines.
function influenceCost({ state, empire, system }: BorderParams): Cost {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const extra = borders({ state, empire, system }) ? 0 : Math.max(0, CLAIMS.jumps({ state, empire, system }) - 1)
	const base = 75 + 75 * extra * Math.max(0, 1 + (mods["outpost-distance"] ?? 0))
	return { resource: "influence", amount: Math.min(1000, base * Math.max(0, 1 + (mods["outpost-influence"] ?? 0))) }
}

const OUTPOST_BUILD_DAYS = 360
const OUTPOST_HP = 5000


function borders({ state, empire, system }: BorderParams): boolean {
	const { galaxy } = state
	for (let i = galaxy.laneAdjOffset[system]!; i < galaxy.laneAdjOffset[system + 1]!; i++) {
		if (galaxy.systemOwner[galaxy.laneAdjList[i]!] === empire) return true
	}
	return false
}

function claimable({ state, empire, system }: BorderParams): boolean {
	return (
		state.galaxy.systemOwner[system] === -1 &&
		KNOWLEDGE.isSurveyed({ state, empire, system }) &&
		borders({ state, empire, system }) &&
		!PROJECTS.targeted({ state, kind: "outpost", target: system })
	)
}

function frontier({ state, empire }: FrontierParams): number[] {
	const { galaxy } = state
	const found = new Set<number>()
	galaxy.systemOwner.forEach((owner, system) => {
		if (owner !== empire) return
		for (let i = galaxy.laneAdjOffset[system]!; i < galaxy.laneAdjOffset[system + 1]!; i++) {
			const next = galaxy.laneAdjList[i]!
			if (!found.has(next) && claimable({ state, empire, system: next })) found.add(next)
		}
	})
	return [...found]
}

function validate({ state, command }: OutpostParams): ProjectResult {
	const checked = PROJECTS.checkShip({ state, empire: command.empire, ship: command.ship, role: "construction" })
	if (!checked.accepted) return checked
	const { system, empire } = command
	if (!Number.isInteger(system) || system < 0 || system >= state.galaxy.systemCount) {
		return { accepted: false, reason: "unknown-system" }
	}
	if (!KNOWLEDGE.isSurveyed({ state, empire, system })) return { accepted: false, reason: "not-surveyed" }
	if (state.galaxy.systemOwner[system] !== -1) return { accepted: false, reason: "system-owned" }
	if (PROJECTS.targeted({ state, kind: "outpost", target: system })) return { accepted: false, reason: "targeted" }
	if (!PROJECTS.reachable({ state, ship: command.ship, system })) return { accepted: false, reason: "unreachable" }
	if (!PROJECTS.affordable({ state, empire, cost: costOf({ state, empire }) }) || !PROJECTS.affordable({ state, empire, cost: influenceCost({ state, empire, system }) })) return { accepted: false, reason: "unaffordable" }
	return { accepted: true }
}

function apply({ state, command }: OutpostParams): void {
	const { empire, system, ship } = command
	PROJECTS.charge({ state, empire, cost: costOf({ state, empire }) })
	PROJECTS.charge({ state, empire, cost: influenceCost({ state, empire, system }) })
	PROJECTS.start({ state, project: { kind: "outpost", empire, ship, system, body: -1, remaining: OUTPOST_BUILD_DAYS } })
}

function claim({ state, empire, system }: ClaimParams): void {
	state.galaxy.systemOwner[system] = empire
	state.territory.outposts.push({ empire, system, hp: OUTPOST_HP, armor: outpostArmor(), weapons: [] })
	state.stockpiles[empire]!.outposts += 1
	SHROUD_OBJECTIVES.count({ state, empire: empire, objective: "construct-outpost", amount: 1 })
}

function complete({ state, project }: CompleteParams): void {
	claim({ state, empire: project.empire, system: project.system })
}

function seed({ state }: StepParams): void {
	state.galaxy.homes.forEach((system, empire) => {
		state.territory.outposts.push({ empire, system, hp: OUTPOST_HP, armor: outpostArmor(), weapons: [] })
	})
}

export const OUTPOSTS = { influenceCost, costOf, OUTPOST_COST, OUTPOST_BUILD_DAYS, OUTPOST_HP, outpostArmor, frontier, validate, apply, claim, complete, seed }
