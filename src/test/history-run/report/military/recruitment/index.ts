import { ECONOMY } from "@/model/history/sim/engine/economy"
import { COMMITMENT } from "@/model/history/sim/engine/military/commitment"
import { RECRUITMENT } from "@/model/history/sim/engine/military/recruitment"
import { STATE } from "@/model/history/sim/engine/state"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import type {
	CohortParams,
	RecruitmentCohort,
	RecruitmentRealm,
	RecruitmentSnapshot,
	SnapshotParams,
} from "@/test/history-run/report/military/recruitment/types"

function cohort({ realms }: CohortParams): RecruitmentCohort {
	const result: RecruitmentCohort = {
		realms: realms.length,
		population: 0,
		enrolled: 0,
		deployed: 0,
		professionalShare: 0,
		medianProfessionalShare: 0,
		actualLevyPopulationShare: 0,
		levyEligibility: 0,
		fundingCommitment: 0,
		remainingReadinessBudget: 0,
		ceilingBindings: 0,
		logisticsLimitedRealms: 0,
		treasuryDebt: 0,
	}
	const shares: number[] = []
	let professionals = 0
	for (const realm of realms) {
		result.population += realm.population
		result.enrolled += realm.enrolled
		result.deployed += realm.deployed
		professionals += realm.enrolled * realm.professionalShare
		result.levyEligibility += realm.levyEligibility * realm.population
		result.fundingCommitment += realm.funding * realm.population
		result.remainingReadinessBudget += realm.remainingBudget
		result.ceilingBindings += Number(realm.safetyBinding)
		result.logisticsLimitedRealms += Number(realm.logisticsLimited)
		result.treasuryDebt += Math.max(0, -realm.treasury)
		shares.push(realm.professionalShare)
	}
	result.levyEligibility /= Math.max(1, result.population)
	result.fundingCommitment /= Math.max(1, result.population)
	result.actualLevyPopulationShare =
		(result.enrolled - professionals) / Math.max(1, result.population)
	result.professionalShare = professionals / Math.max(1, result.enrolled)
	shares.sort((a, b) => a - b)
	result.medianProfessionalShare =
		shares.length > 0
			? (shares[Math.floor((shares.length - 1) / 2)] +
					shares[Math.floor(shares.length / 2)]) /
				2
			: 0
	return result
}

function snapshot({
	engine,
	lateTechLevelBand,
}: SnapshotParams): RecruitmentSnapshot {
	const realms: RecruitmentRealm[] = []
	let pending = 0
	for (let nation = 0; nation < engine.P; nation++) {
		if (
			engine.desolate[nation] ||
			engine.stateless[nation] ||
			engine.parentCurrent[nation] >= 0
		)
			continue
		const targets = RECRUITMENT.realmTargets({ state: engine, nation })
		const enrolled = engine.armyCurrent[nation]
		let deployed = 0
		for (const war of COMMITMENT.warsOf({ state: engine, nation }))
			deployed += COMMITMENT.soldiers({ state: engine, nation, war })
		const accrued = RECRUITMENT.accrued({ state: engine, nation }).army
		pending += accrued
		realms.push({
			nation,
			government: GOVERNMENT_CATALOG.familyOfIndex(
				engine.governmentType[nation],
			),
			techLevel: ECONOMY.realmTechLevel({ state: engine, p: nation }),
			population: ECONOMY.realmPopulation({ state: engine, p: nation }),
			surplus: ECONOMY.surplus({ state: engine, p: nation }),
			enrolled,
			deployed,
			targets: targets.army,
			professionalShare: targets.professionalShare,
			uncappedTargets: targets.uncapped,
			knee: targets.knee,
			levyEligibility: targets.levyEligibility,
			funding: targets.funding,
			remainingBudget: targets.remainingBudget,
			treasury: engine.treasuryCurrent[nation],
			pending: accrued,
			safetyBinding:
				enrolled >= targets.safety * (1 - 1e-9) && targets.safety > 0,
			logisticsLimited: targets.limits.logistics,
		})
	}
	const groups = new Map<string, RecruitmentRealm[]>()
	for (const realm of realms) {
		const band =
			realm.techLevel >= lateTechLevelBand
				? "late"
				: realm.techLevel >= 2.93
					? "middle"
					: "early"
		const fiscal = realm.surplus > 0 ? "positive" : "nonpositive"
		const family = realm.government === "tribal" ? "tribal" : "nontribal"
		for (const key of [
			"government." + realm.government,
			"techLevel." + band,
			"fiscal." + fiscal,
			band + "." + family + "." + fiscal,
		]) {
			const rows = groups.get(key) ?? []
			rows.push(realm)
			groups.set(key, rows)
		}
	}
	const cohorts = Object.fromEntries(
		[...groups].map(([name, rows]) => [name, cohort({ realms: rows })]),
	)
	const world = cohort({ realms })
	const top = realms.sort((a, b) => b.population - a.population).slice(0, 20)
	return {
		year: engine.time / STATE.yearMs,
		totals: structuredClone(engine.militaryTotals),
		pending,
		world,
		cohorts,
		top,
		concentrationTop20:
			top.reduce((sum, realm) => sum + realm.population, 0) /
			Math.max(1, world.population),
		lateTechLevelBand,
	}
}

export const RECRUITMENT_REPORT = { snapshot }
