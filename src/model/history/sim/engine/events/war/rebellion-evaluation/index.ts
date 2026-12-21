import type { RecordParams } from "@/model/history/sim/engine/events/war/rebellion-evaluation/types"
import type { EngineNote } from "@/model/history/sim/engine/state/types"

function record({
	state,
	overlord,
	subject,
	seeded,
	succession,
	laxity,
	composite,
	threshold,
	roll,
	decision,
	preview,
}: RecordParams): void {
	const data: EngineNote["data"] = {
		overlord,
		subject,
		seeded,
		succession,
		laxity,
		composite,
		threshold,
		roll,
		decision,
		leagueArmy: preview.league.army,
		leagueForce: preview.league.force,
		existingWars: preview.existingWars,
		crownStrength: preview.crownStrength,
		rebelStrength: preview.rebelStrength,
		threat: preview.threat,
		crownEnrolled: state.armyCurrent[overlord],
	}
	for (const side of ["crown", "rebel"] as const) {
		const target = preview[side]
		data[side + "Budget"] = target.budget
		data[side + "Safety"] = target.safety
		data[side + "Knee"] = target.knee
		data[side + "Funding"] = target.funding
		data[side + "RemainingBudget"] = target.remainingBudget
		data[side + "BudgetLimited"] = target.limits.budget
		data[side + "PopulationLimited"] = target.limits.population
		data[side + "LogisticsLimited"] = target.limits.logistics
		data[side + "Target"] = target.army
		data[side + "ProfessionalShare"] = target.professionalShare
		data[side + "Uncapped"] = target.uncapped
		data[side + "HomePrice"] = target.home
		data[side + "CampaignPrice"] = target.campaign
	}
	state.events.push({ tag: "rebellion evaluated", time: state.time, data })
}

export const REBELLION_EVALUATION = { record }
