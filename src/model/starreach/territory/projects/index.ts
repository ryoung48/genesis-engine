import { FLEETS } from "@/model/starreach/fleets"
import type { Fleet } from "@/model/starreach/fleets/types"
import type {
	AdvanceParams,
	AffordParams,
	ChargeParams,
	IdleParams,
	KindParams,
	Project,
	ProjectResult,
	ReachParams,
	ShipCheckParams,
	StartParams,
	TargetParams,
} from "@/model/starreach/territory/projects/types"

function checkShip({ state, empire, ship, role }: ShipCheckParams): ProjectResult {
	if (state.stockpiles[empire] === undefined) return { accepted: false, reason: "invalid-empire" }
	const fleet = FLEETS.find({ state, id: ship })
	if (fleet === undefined || fleet.role !== role) return { accepted: false, reason: "unknown-ship" }
	if (fleet.empire !== empire) return { accepted: false, reason: "not-owner" }
	if (state.territory.projects.some((project) => project.ship === ship)) return { accepted: false, reason: "ship-busy" }
	return { accepted: true }
}

const WORKING_PHASES: readonly string[] = ["researching", "digging"]

function idleShips({ state, empire, role }: IdleParams): Fleet[] {
	return FLEETS.ofRole({ state, empire, role }).filter(
		(fleet) => !state.territory.projects.some((project) => project.ship === fleet.id) && !state.events.chains.some((chain) => chain.ship === fleet.id && WORKING_PHASES.includes(chain.phase)),
	)
}

function reachable({ state, ship, system }: ReachParams): boolean {
	const fleet = FLEETS.find({ state, id: ship })!
	return FLEETS.etaDays({ state, fleet, to: system }) >= 0
}

function targetOf(project: Project): number {
	return project.kind === "outpost" ? project.system : project.body
}

function targeted({ state, kind, target }: TargetParams): boolean {
	return state.territory.projects.some((project) => project.kind === kind && targetOf(project) === target)
}

function inFlight({ state, empire, kind }: KindParams): boolean {
	return state.territory.projects.some((project) => project.empire === empire && project.kind === kind)
}

function affordable({ state, empire, cost }: AffordParams): boolean {
	return state.stockpiles[empire]!.resources[cost.resource] >= cost.amount
}

function charge({ state, empire, cost }: ChargeParams): void {
	state.stockpiles[empire]!.resources[cost.resource] -= cost.amount
}

function start({ state, project }: StartParams): void {
	const fleet = FLEETS.find({ state, id: project.ship })!
	FLEETS.order({ state, fleet, stops: [project.system] })
	state.territory.projects.push({...project,totalDays:project.remaining})
}

function advance({ state }: AdvanceParams): Project[] {
	const { territory } = state
	const done: Project[] = []
	const running: Project[] = []
	for (const project of territory.projects) {
		const fleet = FLEETS.find({ state, id: project.ship })
		if (fleet === undefined) continue
		if (!FLEETS.arrived({ fleet, system: project.system })) {
			running.push(project)
			continue
		}
		const focus = project.body >= 0 ? project.body : FLEETS.STAR_FOCUS
		if (fleet.focus !== focus) FLEETS.approach({ state, fleet, focus })
		if (!FLEETS.settled({ fleet })) {
			running.push(project)
			continue
		}
		if (project.kind !== "colony") {
			project.remaining -= 1
			if (project.remaining > 0) {
				running.push(project)
				continue
			}
		}
		done.push(project)
	}
	territory.projects = running
	return done
}

export const PROJECTS = { checkShip, idleShips, reachable, targeted, inFlight, affordable, charge, start, advance }
