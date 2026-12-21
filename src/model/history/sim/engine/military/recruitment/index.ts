import { ECONOMY } from "@/model/history/sim/engine/economy"
import { TREASURY_BUDGET } from "@/model/history/sim/engine/economy/treasury-budget"
import { NAVY } from "@/model/history/sim/engine/military/navy"
import { RECOVERY } from "@/model/history/sim/engine/military/recovery"
import type {
	Bill,
	DecommissionParams,
	ForceParams,
	NationParams,
	RealmTargetCacheEntry,
	ReconcileParams,
	RecruitmentTargets,
	RefillParams,
	StateParams,
	TargetParams,
	TerritoryTargetParams,
	Upkeep,
} from "@/model/history/sim/engine/military/recruitment/types"
import { ARMY_STRENGTH } from "@/model/history/sim/engine/military/strength"
import { STATE } from "@/model/history/sim/engine/state"
import type { RealmCacheEntry } from "@/model/history/sim/engine/state/types"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { GOVERNMENT_CATALOG } from "@/model/society/government"

const SAILOR_SHARE = 0.01

const HULL_UPKEEP = 1

const LEVY = { home: 20, campaign: 62.5, refill: 0.1 }

const REGULAR = { home: 200, campaign: 625, refill: 0.75 }

const NO_UPKEEP: Upkeep = { army: 0, naval: 0 }

function targets({
	manpower,
	coastalManpower,
	tribal,
	techLevel,
	surplus,
	outputPerHead,
	navalShare,
}: TargetParams): RecruitmentTargets {
	const price =
		Number.isFinite(outputPerHead) && outputPerHead > 0
			? Math.sqrt(outputPerHead / 450) * ECONOMY.ducatsPerGram
			: 0
	const readiness = Number.isFinite(surplus) ? 0.75 * Math.max(0, surplus) : 0
	const living = Number.isFinite(manpower) ? Math.max(0, manpower) : 0
	const levyEligibility = tribal ? 0.05 : 0.02
	const safety = living * (tribal ? 0.06 : 0.035)
	const level = Number.isFinite(techLevel) ? techLevel : 0
	const knee = TECH_EFFECTS.fieldArmyKnee({ techLevel: level })
	const funding = TECH_EFFECTS.funding({ techLevel: level })
	const levy = price > 0 ? living * levyEligibility : 0
	const crew = NAVY.crew({ techLevel: level })
	const shipHome = crew * REGULAR.home * price * (1 + HULL_UPKEEP)
	const sailors = Number.isFinite(coastalManpower)
		? Math.max(0, coastalManpower) * SAILOR_SHARE
		: 0
	const shipLimits = {
		budget:
			shipHome > 0
				? Math.floor((navalShare * funding * readiness) / shipHome)
				: 0,
		sailors: shipHome > 0 ? Math.floor(sailors / crew) : 0,
	}
	const ships = Math.min(shipLimits.budget, shipLimits.sailors)
	const fleetCost = ships * shipHome
	const budget = funding > 0 ? readiness - fleetCost / funding : readiness
	const regular = price > 0 ? (funding * budget) / (REGULAR.home * price) : 0
	const total = levy + regular
	const professionalShare = total > 0 ? regular / total : 0
	const expense = (levy * LEVY.home + regular * REGULAR.home) * price
	const budgetScale = expense > 0 ? Math.min(1, budget / expense) : 1
	const populationScale = total > 0 ? Math.min(1, safety / total) : 1
	const capScale = Math.min(budgetScale, populationScale)
	const logisticsScale = TECH_EFFECTS.logisticsScale({
		knee,
		troops: total * capScale,
	})
	const scale = capScale * logisticsScale
	const remainingBudget = Math.max(0, budget - expense * scale)

	return {
		army: total * scale,
		professionalShare,
		safety,
		knee,
		uncapped: total,
		limits: {
			budget: budgetScale < 1 && budgetScale === capScale,
			population: populationScale < 1 && populationScale === capScale,
			logistics: logisticsScale < 1,
		},
		levyEligibility,
		funding,
		budget,
		remainingBudget,
		home:
			(LEVY.home * (1 - professionalShare) + REGULAR.home * professionalShare) *
			price,
		campaign:
			(LEVY.campaign * (1 - professionalShare) +
				REGULAR.campaign * professionalShare) *
			price,
		ships,
		shipLimits,
		crew,
		shipHome,
		shipCampaign: crew * REGULAR.campaign * price * (1 + HULL_UPKEEP),
		fleetCost,
		militaryBudget: funding * readiness,
	}
}

const realmTargetCache = new WeakMap<RealmCacheEntry, RealmTargetCacheEntry>()

function realmTargets({ state, nation }: NationParams): RecruitmentTargets {
	const realm = ECONOMY.realm({ state, p: nation })
	const inputs: TargetParams = {
		manpower: realm.manpower,
		coastalManpower: realm.coastalManpower,
		tribal:
			GOVERNMENT_CATALOG.familyOfIndex(state.governmentType[nation]) ===
			"tribal",
		techLevel: realm.techLevel,
		surplus: realm.revenue - realm.stateMaintenance,
		outputPerHead: realm.outputPerHead,
		navalShare: NAVY.share({ exposure: NAVY.exposure({ state, nation }) }),
	}
	const cached = realmTargetCache.get(realm)
	if (
		cached &&
		cached.inputs.manpower === inputs.manpower &&
		cached.inputs.coastalManpower === inputs.coastalManpower &&
		cached.inputs.tribal === inputs.tribal &&
		cached.inputs.techLevel === inputs.techLevel &&
		cached.inputs.surplus === inputs.surplus &&
		cached.inputs.outputPerHead === inputs.outputPerHead &&
		cached.inputs.navalShare === inputs.navalShare
	)
		return cached.targets
	const computed = targets(inputs)
	realmTargetCache.set(realm, { inputs, targets: computed })
	return computed
}

function territoryTargets({
	state,
	nation,
	provinces,
}: TerritoryTargetParams): RecruitmentTargets {
	const economy = ECONOMY.territory({ state, p: nation, provinces })
	return targets({
		manpower: economy.manpower,
		coastalManpower: economy.coastalManpower,
		tribal:
			GOVERNMENT_CATALOG.familyOfIndex(state.governmentType[nation]) ===
			"tribal",
		techLevel: economy.techLevel,
		surplus: economy.revenue - economy.stateMaintenance,
		outputPerHead: economy.outputPerHead,
		navalShare: NAVY.share({
			exposure: NAVY.exposureOf({ state, nation, provinces }),
		}),
	})
}

function reconcile({ holdings, targets }: ReconcileParams): number {
	return Math.min(
		targets.army,
		targets.safety,
		Number.isFinite(holdings) ? Math.max(0, holdings) : 0,
	)
}

function force({ state, nation, soldiers }: ForceParams): number {
	if (!(soldiers > 0)) return 0
	return (
		ARMY_STRENGTH.of({
			soldiers,
			share: realmTargets({ state, nation }).professionalShare,
		}) *
		TECH_EFFECTS.battleQuality({
			techLevel: ECONOMY.realmTechLevel({ state, p: nation }),
		})
	)
}

function strength({ state, nation }: NationParams): number {
	return force({ state, nation, soldiers: state.armyCurrent[nation] })
}

function refillRate({ share, peace, war }: RefillParams): number {
	const years = peace + war
	if (years <= 0) return 0
	return (
		(peace * (LEVY.refill * (1 - share) + REGULAR.refill * share) +
			war * REGULAR.refill * share) /
		years
	)
}

function resetClock({ state, nation }: NationParams): void {
	state.armySettledAt[nation] = state.time
	state.campaignSince[nation] = Number.NaN
	state.campaignYears[nation] = 0
}

function initialize({ state }: StateParams): void {
	for (let nation = 0; nation < state.P; nation++) {
		if (state.desolate[nation] || !STATE.isSovereign({ state, p: nation }))
			continue
		const target = realmTargets({ state, nation })
		state.armyCurrent[nation] = target.army
		state.shipsCurrent[nation] = target.ships
		resetClock({ state, nation })
	}
}

function enterWar({ state, nation }: NationParams): void {
	state.campaignSince[nation] = state.time
}

function campaignYears({ state, nation }: NationParams): number {
	const since = state.campaignSince[nation]
	const settled = state.armySettledAt[nation]
	if (Number.isNaN(since) || Number.isNaN(settled))
		return state.campaignYears[nation]
	return (
		state.campaignYears[nation] +
		Math.max(0, state.time - Math.max(since, settled)) / STATE.yearMs
	)
}

function leaveWar({ state, nation }: NationParams): void {
	state.campaignYears[nation] = campaignYears({ state, nation })
	state.campaignSince[nation] = Number.NaN
}

function bill({ state, nation }: NationParams): Bill | null {
	const years = (state.time - state.armySettledAt[nation]) / STATE.yearMs
	if (!(years > 0)) return null
	const targets = realmTargets({ state, nation })
	const war = Math.min(years, campaignYears({ state, nation }))
	const campaignShare = war / years
	const army = RECOVERY.recover({
		holdings: state.armyCurrent[nation],
		target: targets.army,
		rate: refillRate({
			share: targets.professionalShare,
			peace: years - war,
			war,
		}),
		years,
	})
	const ships = RECOVERY.recover({
		holdings: state.shipsCurrent[nation],
		target: targets.ships,
		rate: NAVY.buildRate,
		years,
	})
	return {
		targets,
		army,
		ships,
		expense: {
			army:
				army.soldierYears *
				(targets.home + (targets.campaign - targets.home) * campaignShare),
			naval:
				NAVY.ships({ state, nation }) *
				years *
				(targets.shipHome +
					(targets.shipCampaign - targets.shipHome) * campaignShare),
		},
	}
}

function accrued(params: NationParams): Upkeep {
	return bill(params)?.expense ?? NO_UPKEEP
}

function settle({ state, nation }: NationParams): Upkeep {
	const due = bill({ state, nation })
	if (!due) return { ...NO_UPKEEP }
	const totals = state.militaryTotals
	const holdings = reconcile({
		holdings: due.army.holdings,
		targets: due.targets,
	})
	const removed = due.army.holdings - holdings
	totals.recruited += due.army.replacements
	totals.settled += due.expense.army
	if (removed > 0) {
		totals.demobilized += removed
		state.events.push({
			tag: "troops demobilized",
			time: state.time,
			data: { nation, troops: removed, cause: "recruitment ceiling" },
		})
	}
	state.armyCurrent[nation] = holdings
	state.shipsCurrent[nation] = due.ships.holdings
	decommission({ state, nation, targets: due.targets })
	state.armySettledAt[nation] = state.time
	state.campaignYears[nation] = 0
	return { ...due.expense }
}

function decommission({ state, nation, targets }: DecommissionParams): void {
	const whole = NAVY.ships({ state, nation })
	if (targets.ships >= whole) return
	state.navalTotals.decommissions += whole - targets.ships
	state.shipsCurrent[nation] = targets.ships
}

function upkeep({ state, nation }: NationParams): Upkeep {
	const targets = realmTargets({ state, nation })
	const atWar = !Number.isNaN(state.campaignSince[nation])
	return {
		army: state.armyCurrent[nation] * (atWar ? targets.campaign : targets.home),
		naval:
			NAVY.ships({ state, nation }) *
			(atWar ? targets.shipCampaign : targets.shipHome),
	}
}

function settleOwnership({ state, nation }: NationParams): void {
	const expense = settle({ state, nation })
	state.treasuryCurrent[nation] -= expense.army + expense.naval
	const budget = TREASURY_BUDGET.get({ state, p: nation })
	budget.armyExpenses -= expense.army
	budget.navalExpenses -= expense.naval
	budget.annualBalance -= expense.army + expense.naval
	budget.settled = true
}

function reconstitute({ state, nation }: NationParams): void {
	const before = state.armyCurrent[nation]
	if (Number.isNaN(state.armySettledAt[nation])) resetClock({ state, nation })
	else settleOwnership({ state, nation })
	const targets = realmTargets({ state, nation })
	state.militaryTotals.recruited += Math.max(0, targets.army - before)
	state.militaryTotals.demobilized += Math.max(0, before - targets.army)
	state.armyCurrent[nation] = targets.army
	decommission({ state, nation, targets })
	state.events.push({
		tag: "army reconstituted",
		time: state.time,
		data: { nation, before, army: targets.army },
	})
}

function disband({ state, nation }: NationParams): void {
	settleOwnership({ state, nation })
	const troops = state.armyCurrent[nation]
	if (troops > 0)
		state.events.push({
			tag: "troops demobilized",
			time: state.time,
			data: { nation, troops, cause: "sovereign destruction" },
		})
	state.militaryTotals.demobilized += troops
	state.armyCurrent[nation] = 0
	NAVY.clear({ state, nation })
	state.armySettledAt[nation] = Number.NaN
	state.campaignSince[nation] = Number.NaN
	state.campaignYears[nation] = 0
}

export const RECRUITMENT = {
	targets,
	realmTargets,
	territoryTargets,
	reconcile,
	force,
	strength,
	initialize,
	enterWar,
	leaveWar,
	accrued,
	upkeep,
	settle,
	settleOwnership,
	reconstitute,
	disband,
}
