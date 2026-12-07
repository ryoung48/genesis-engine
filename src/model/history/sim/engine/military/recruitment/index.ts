import { ECONOMY } from "@/model/history/sim/engine/economy"
import { TREASURY_BUDGET } from "@/model/history/sim/engine/economy/treasury-budget"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { DEPLOYMENTS } from "@/model/history/sim/engine/military/deployments"
import { NAVY } from "@/model/history/sim/engine/military/navy"
import type { FleetTarget } from "@/model/history/sim/engine/military/navy/types"
import { RECOVERY } from "@/model/history/sim/engine/military/recovery"
import type {
	InitializeTroopsParams,
	NationParams,
	RealmTargetCacheEntry,
	ReconcileParams,
	RecruitmentTargets,
	StateParams,
	TargetParams,
	TerritoryTargetParams,
	Troops,
} from "@/model/history/sim/engine/military/recruitment/types"
import { STATE } from "@/model/history/sim/engine/state"
import type { RealmCacheEntry } from "@/model/history/sim/engine/state/types"
import { MATH } from "@/model/shared/math/core"
import { GOVERNMENT_CATALOG } from "@/model/society/government"

const FUNDING = { domain: [2.35, 2.93, 3.37, 4.31], range: [0.1, 0.25, 0.55, 0.9] }

const SAILOR_SHARE = 0.01

const HULL_UPKEEP = 1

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
	const home = { levy: 20 * price, regular: 200 * price }
	const campaign = { levy: 62.5 * price, regular: 625 * price }
	const readiness = Number.isFinite(surplus) ? 0.75 * Math.max(0, surplus) : 0
	const living = Number.isFinite(manpower) ? Math.max(0, manpower) : 0
	const levyEligibility = tribal ? 0.05 : 0.02
	const safety = living * (tribal ? 0.06 : 0.035)
	const level = Number.isFinite(techLevel) ? techLevel : 0
	const knee = TECH_EFFECTS.fieldArmyKnee({ techLevel: level })
	const funding = MATH.piecewise({
		...FUNDING,
		x: level,
	})
	const levy = home.levy > 0 ? living * levyEligibility : 0
	const crew = NAVY.crew({ techLevel: level })
	const shipHome = crew * 200 * price * (1 + HULL_UPKEEP)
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
	const regular = home.regular > 0 ? (funding * budget) / home.regular : 0
	const total = levy + regular
	const expense = levy * home.levy + regular * home.regular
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
		levy: levy * scale,
		regular: regular * scale,
		safety,
		knee,
		uncapped: { levy, regular },
		limits: {
			budget: budgetScale < 1 && budgetScale === capScale,
			population: populationScale < 1 && populationScale === capScale,
			logistics: logisticsScale < 1,
		},
		levyEligibility,
		funding,
		budget,
		remainingBudget,
		home,
		campaign,
		ships,
		shipLimits,
		crew,
		shipHome,
		shipCampaign: crew * 625 * price * (1 + HULL_UPKEEP),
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

function reconcile({ holdings, targets }: ReconcileParams): Troops {
	const levy = Math.min(
		targets.levy,
		Number.isFinite(holdings.levy) ? Math.max(0, holdings.levy) : 0,
	)
	const regular = Math.min(
		targets.regular,
		Number.isFinite(holdings.regular) ? Math.max(0, holdings.regular) : 0,
	)
	const total = levy + regular
	const scale = total > 0 ? Math.min(1, targets.safety / total) : 1
	return { levy: levy * scale, regular: regular * scale }
}

function fleetOf(target: RecruitmentTargets): FleetTarget {
	return {
		ships: target.ships,
		home: target.shipHome,
		campaign: target.shipCampaign,
	}
}

function initializeTroops({
	state,
	nation,
	target,
}: InitializeTroopsParams): void {
	state.levyCurrent[nation] = target.levy
	state.regularCurrent[nation] = target.regular
	state.militaryIntervals.set(nation, {
		time: state.time,
		targets: { levy: target.levy, regular: target.regular },
		rates: { levy: 0.1, regular: 0.75 },
		home: target.home,
		campaign: target.campaign,
		mobilized: { levy: 0, regular: 0 },
		pending: { levy: 0, regular: 0 },
		reference: { levy: 0, regular: 0 },
		recruited: { levy: 0, regular: 0 },
		casualties: { levy: 0, regular: 0 },
		demobilized: { levy: 0, regular: 0 },
		settled: { levy: 0, regular: 0 },
	})
}

function initializeRealm({ state, nation }: NationParams): void {
	const target = realmTargets({ state, nation })
	initializeTroops({ state, nation, target })
	NAVY.initialize({ state, nation, target: fleetOf(target) })
}

function initialize({ state }: StateParams): void {
	for (let nation = 0; nation < state.P; nation++) {
		if (state.desolate[nation] || !STATE.isSovereign({ state, p: nation }))
			continue
		initializeRealm({ state, nation })
	}
}

function advance({ state, nation }: NationParams): void {
	NAVY.advance({ state, nation })
	const interval = state.militaryIntervals.get(nation)
	if (!interval || state.time <= interval.time) return
	const years = (state.time - interval.time) / STATE.yearMs
	const assigned = DEPLOYMENTS.assignments({ state, nation })
	for (const type of ["levy", "regular"] as const) {
		const column = type === "levy" ? state.levyCurrent : state.regularCurrent
		const before = column[nation]
		const result = RECOVERY.recover({
			holdings: before,
			target: interval.targets[type],
			rate: interval.rates[type],
			years,
		})
		if (type === "levy" && assigned.length > 0 && result.replacements > 0)
			throw new Error(`Wartime levy replacement in realm ${nation}`)
		column[nation] = result.holdings
		interval.recruited[type] += result.replacements
		state.militaryTotals.recruited[type] += result.replacements
		interval.pending[type] +=
			result.soldierYears *
			((1 - interval.mobilized[type]) * interval.home[type] +
				interval.mobilized[type] * interval.campaign[type])
		for (const { war } of assigned) {
			const commitment = war.deployed[nation]
			if (commitment)
				commitment[type] +=
					result.replacements *
					(before > 0
						? commitment[type] / before
						: (war.allocation[nation] ?? 0) * interval.mobilized[type])
		}
		interval.reference[type] =
			assigned.length > 0
				? Math.max(interval.reference[type], result.holdings)
				: 0
	}
	interval.time = state.time
}

function refresh({ state, nation }: NationParams): void {
	const interval = state.militaryIntervals.get(nation)
	if (!interval) return
	advance({ state, nation })
	const target = realmTargets({ state, nation })
	const assigned = DEPLOYMENTS.assignments({ state, nation })
	const holdings = reconcile({
		holdings: {
			levy: state.levyCurrent[nation],
			regular: state.regularCurrent[nation],
		},
		targets: target,
	})
	for (const type of ["levy", "regular"] as const) {
		const column = type === "levy" ? state.levyCurrent : state.regularCurrent
		const removed = column[nation] - holdings[type]
		if (removed > 0) {
			state.militaryStrengthDirty.add(nation)
			interval.demobilized[type] += removed
			state.militaryTotals.demobilized[type] += removed
			state.events.push({
				tag: "troops demobilized",
				time: state.time,
				data: { nation, type, troops: removed, cause: "recruitment ceiling" },
			})
		}
		column[nation] = holdings[type]
		const committed = assigned.reduce(
			(sum, { war }) => sum + (war.deployed[nation]?.[type] ?? 0),
			0,
		)
		if (committed > holdings[type])
			for (const { war } of assigned)
				if (war.deployed[nation])
					war.deployed[nation][type] *= holdings[type] / committed
		interval.mobilized[type] =
			holdings[type] > 0
				? Math.min(1, committed / holdings[type])
				: assigned.length > 0
					? 1
					: 0
	}
	interval.targets = { levy: target.levy, regular: target.regular }
	interval.rates = { levy: assigned.length > 0 ? 0 : 0.1, regular: 0.75 }
	interval.home = target.home
	interval.campaign = target.campaign
	interval.time = state.time
	NAVY.refresh({
		state,
		nation,
		target: fleetOf(target),
		wars: assigned.map(({ war }) => war),
	})
}

function upkeep({ state, nation }: NationParams): Troops {
	const interval = state.militaryIntervals.get(nation)
	const expense = { levy: 0, regular: 0 }
	if (!interval) return expense
	for (const type of ["levy", "regular"] as const)
		expense[type] =
			(type === "levy"
				? state.levyCurrent[nation]
				: state.regularCurrent[nation]) *
			((1 - interval.mobilized[type]) * interval.home[type] +
				interval.mobilized[type] * interval.campaign[type])
	return expense
}

function settle({ state, nation }: NationParams): Troops {
	advance({ state, nation })
	const interval = state.militaryIntervals.get(nation)
	if (!interval) return { levy: 0, regular: 0 }
	const expense = { ...interval.pending }
	interval.pending = { levy: 0, regular: 0 }
	state.militaryTotals.settled.levy += expense.levy
	state.militaryTotals.settled.regular += expense.regular
	interval.settled.levy += expense.levy
	interval.settled.regular += expense.regular
	return expense
}

function settleOwnership({ state, nation }: NationParams): void {
	const expense = settle({ state, nation })
	const total = expense.levy + expense.regular
	const naval = NAVY.settle({ state, nation })
	state.treasuryCurrent[nation] -= total + naval
	const budget = TREASURY_BUDGET.get({ state, p: nation })
	budget.armyExpenses -= total
	budget.levyExpenses -= expense.levy
	budget.regularExpenses -= expense.regular
	budget.navalExpenses -= naval
	budget.annualBalance -= total + naval
	budget.settled = true
}

function reconstitute({ state, nation }: NationParams): void {
	const previous = state.militaryIntervals.get(nation)
	const before = {
		levy: state.levyCurrent[nation],
		regular: state.regularCurrent[nation],
	}
	const target = realmTargets({ state, nation })
	initializeTroops({ state, nation, target })
	NAVY.reconstitute({ state, nation, target: fleetOf(target) })
	const interval = state.militaryIntervals.get(nation)!
	if (previous) {
		interval.pending = previous.pending
		interval.recruited = previous.recruited
		interval.casualties = previous.casualties
		interval.demobilized = previous.demobilized
		interval.settled = previous.settled
	}
	for (const type of ["levy", "regular"] as const) {
		const current =
			type === "levy" ? state.levyCurrent[nation] : state.regularCurrent[nation]
		const added = Math.max(0, current - before[type])
		const removed = Math.max(0, before[type] - current)
		interval.recruited[type] += added
		state.militaryTotals.recruited[type] += added
		interval.demobilized[type] += removed
		state.militaryTotals.demobilized[type] += removed
	}
	state.events.push({
		tag: "army reconstituted",
		time: state.time,
		data: {
			nation,
			beforeLevy: before.levy,
			beforeRegular: before.regular,
			levy: state.levyCurrent[nation],
			regular: state.regularCurrent[nation],
		},
	})
	state.militaryDirty.add(nation)
	state.militaryAllocationDirty.add(nation)
	state.militaryStrengthDirty.add(nation)
}

function disband({ state, nation }: NationParams): void {
	settleOwnership({ state, nation })
	NAVY.clear({ state, nation })
	const interval = state.militaryIntervals.get(nation)
	if (interval) {
		for (const type of ["levy", "regular"] as const) {
			const troops =
				type === "levy"
					? state.levyCurrent[nation]
					: state.regularCurrent[nation]
			if (troops > 0)
				state.events.push({
					tag: "troops demobilized",
					time: state.time,
					data: { nation, type, troops, cause: "sovereign destruction" },
				})
		}
		state.militaryTotals.demobilized.levy += state.levyCurrent[nation]
		state.militaryTotals.demobilized.regular += state.regularCurrent[nation]
		interval.demobilized.levy += state.levyCurrent[nation]
		interval.demobilized.regular += state.regularCurrent[nation]
		interval.reference = { levy: 0, regular: 0 }
		interval.targets = { levy: 0, regular: 0 }
		interval.rates = { levy: 0, regular: 0 }
	}
	state.levyCurrent[nation] = 0
	state.regularCurrent[nation] = 0
	for (const idx of state.activeWarIds) {
		delete state.wars[idx].deployed[nation]
		delete state.wars[idx].allocation[nation]
	}
	state.militaryDirty.add(nation)
	state.militaryAllocationDirty.add(nation)
	state.militaryStrengthDirty.add(nation)
}

export const RECRUITMENT = {
	targets,
	realmTargets,
	territoryTargets,
	reconcile,
	initialize,
	advance,
	refresh,
	upkeep,
	settle,
	settleOwnership,
	reconstitute,
	disband,
}
