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
	RecruitmentTargets,
	StateParams,
	TargetParams,
	TerritoryTargetParams,
	Upkeep,
} from "@/model/history/sim/engine/military/recruitment/types"
import { STATE } from "@/model/history/sim/engine/state"
import type { RealmCacheEntry } from "@/model/history/sim/engine/state/types"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { GOVERNMENT_CATALOG } from "@/model/society/government"

const SAILOR_SHARE = 0.01

// Share of its manpower a realm keeps under arms.
const ENLISTMENT = { settled: 0.025, tribal: 0.05 }

// Yearly cost as a share of what the realm's average resident produces.
const SOLDIER = { home: 1 / 6, campaign: 1 / 2 }

// Grams of silver a year before the price scale: pay for one sailor and as much again for the hull.
const CREW_MEMBER = { home: 400, campaign: 1250 }

const REFILL_RATE = 0.25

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
	const output = Number.isFinite(outputPerHead) ? Math.max(0, outputPerHead) : 0
	const price = Math.sqrt(output / 450) * ECONOMY.ducatsPerGram
	const readiness = Number.isFinite(surplus) ? 0.75 * Math.max(0, surplus) : 0
	const living = Number.isFinite(manpower) ? Math.max(0, manpower) : 0
	const enlistment = ENLISTMENT[tribal ? "tribal" : "settled"]
	const level = Number.isFinite(techLevel) ? techLevel : 0
	const knee = TECH_EFFECTS.fieldArmyKnee({ techLevel: level })
	const crew = NAVY.crew({ techLevel: level })
	const shipHome = crew * CREW_MEMBER.home * price
	const sailors = Number.isFinite(coastalManpower)
		? Math.max(0, coastalManpower) * SAILOR_SHARE
		: 0
	const shipLimits = {
		budget: shipHome > 0 ? Math.floor((navalShare * readiness) / shipHome) : 0,
		sailors: shipHome > 0 ? Math.floor(sailors / crew) : 0,
	}
	const ships = Math.min(shipLimits.budget, shipLimits.sailors)
	const fleetCost = ships * shipHome
	const budget = readiness - fleetCost
	const home = SOLDIER.home * output * ECONOMY.ducatsPerGram
	const eligible = living * enlistment
	const affordable = home > 0 ? budget / home : 0
	const raised = Math.min(eligible, affordable)
	const logisticsScale = TECH_EFFECTS.logisticsScale({ knee, troops: raised })

	return {
		army: raised * logisticsScale,
		eligible,
		knee,
		limits: {
			budget: affordable < eligible,
			logistics: logisticsScale < 1,
		},
		enlistment,
		budget,
		home,
		campaign: SOLDIER.campaign * output * ECONOMY.ducatsPerGram,
		ships,
		shipLimits,
		crew,
		shipHome,
		shipCampaign: crew * CREW_MEMBER.campaign * price,
		fleetCost,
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

function force({ state, nation, soldiers }: ForceParams): number {
	if (!(soldiers > 0)) return 0
	return (
		soldiers *
		TECH_EFFECTS.battleQuality({
			techLevel: ECONOMY.realmTechLevel({ state, p: nation }),
		})
	)
}

function strength({ state, nation }: NationParams): number {
	return force({ state, nation, soldiers: state.armyCurrent[nation] })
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
		rate: REFILL_RATE,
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
	const holdings = Math.min(due.army.holdings, due.targets.army)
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
