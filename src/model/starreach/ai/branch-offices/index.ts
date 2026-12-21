import { BRANCH_OFFICES } from "@/model/starreach/branch-offices"
import { BRANCH_OFFICE_FOOTPRINT } from "@/model/starreach/branch-offices/footprint"
import type { Candidate, EmpireParams, OfficeParams, WeightParams } from "@/model/starreach/ai/branch-offices/types"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COMMANDS } from "@/model/starreach/commands"
import type { ResourceId } from "@/model/starreach/economy/types"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const C = TABLES.branchOffices().constants[0]
const BUILDINGS = TABLES.branchOffices().buildings

function weight({ state, empire, office, building }: WeightParams): number {
	const net = state.stockpiles[empire]!.net
	let total = building.aiWeight
	for (const entry of building.aiIncome) if (net[entry.resource as ResourceId] >= entry.atLeast) total *= entry.factor
	return BRANCH_OFFICES.buildCheck({ state, office, building }) === null ? total : 0
}

function buildNext({ state, empire, office }: OfficeParams): void {
	const options = BUILDINGS.map((building) => ({ building, weight: weight({ state, empire, office, building }) })).filter((option) => option.weight > 0)
	const best = options.sort((a, b) => b.weight - a.weight || a.building.id.localeCompare(b.building.id))[0]
	if (best !== undefined) COMMANDS.apply({ state, command: { kind: "branch-office", empire, op: { action: "build", office: office.id, building: best.building.id } } })
}

function candidates({ state, empire }: EmpireParams): Candidate[] {
	const found: Candidate[] = []
	state.colonies.forEach((host) => {
		if (host.empire === empire || BRANCH_OFFICES.check({ state, empire, colony: host.id }) === "unaffordable") return
		if (BRANCH_OFFICES.hostCheck({ state, empire, colony: host.id }) !== null) return
		if (BRANCH_OFFICES.officeAt({ state, owner: empire, colony: host.id }) !== undefined) return
		const probe = { id: -1, owner: empire, colony: host.id, building: "", buildLeft: 0, value: 0, legal: BRANCH_OFFICES.legal({ state, owner: empire, host: host.empire }), since: state.day, closeDay: -1 }
		const value = BRANCH_OFFICES.value({ state, office: probe })
		if (value < C.aiMinWorth) return
		found.push({ colony: host.id, value, price: BRANCH_OFFICES.cost({ state, empire, jumps: BRANCH_OFFICES.jumps({ state, empire, colony: host.id }) }) })
	})
	return found
}

function expand({ state, empire }: EmpireParams): void {
	const stock = state.stockpiles[empire]!.resources
	const best = candidates({ state, empire })
		.filter((entry) => stock.influence >= entry.price)
		.sort((a, b) => b.value / b.price - a.value / a.price || a.colony - b.colony)[0]
	if (best !== undefined) COMMANDS.apply({ state, command: { kind: "branch-office", empire, op: { action: "establish", colony: best.colony } } })
}

function step({ state }: StepParams): void {
	if (state.relations.relations.length === 0) return
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire }) || state.wars.eliminated.includes(empire) || !BRANCH_OFFICE_FOOTPRINT.megacorp({ state, empire })) continue
		for (const office of BRANCH_OFFICE_FOOTPRINT.ofOwner({ state, empire })) if (office.building === "") buildNext({ state, empire, office })
		expand({ state, empire })
	}
}

export const AI_BRANCH_OFFICES = { step }
