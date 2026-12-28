import { ARMY_CATALOG } from "@/model/history/army/catalog"
import type { Arm } from "@/model/history/army/catalog/types"
import { ARMY_CONDITIONS } from "@/model/history/army/conditions"
import type { ArmyRealmParams } from "@/model/history/army/conditions/types"
import type {
	ArmyMakeup,
	ArmyService,
	ComposeParams,
	PoolParams,
	ServiceWeightsParams,
	Weighed,
	WeighedUnit,
	WeighParams,
} from "@/model/history/army/types"
import { MATH } from "@/model/shared/math/core"

const TRIBAL_FAMILY_WEIGHT = 130
const TRIBAL_PEOPLE = { turnout: 100, most: 0.6 }
const TRIBES_ENDURE = { until: 4.5, gone: 6.5 }
const LOWEST_FACTOR = 0.05
const LARGEST_HORSE_SHARE = 90
const TELLING_CAUSE = 0.2
const SMALLEST_SERVICE = 0.02
const SMALLEST_UNIT = 0.01
const FEWEST_SOLDIERS = 10
const KINDS = { least: 2, most: 12 }
const CAUSED_FIRST = 2
const ARTILLERY_KINDS = 2
const OTHER_KINDS = { levies: 2, mercenaries: 2, tribesmen: 4 }

function weigh({ base, drivers, signals }: WeighParams): Weighed {
	let weight = base
	let strongest = 0
	let reason: string | null = null
	for (const [key, gain] of Object.entries(drivers)) {
		const signal = signals.get(key)
		if (!signal) continue
		const added = gain * signal.value
		weight += added
		if (added > strongest) {
			strongest = added
			reason = signal.reason
		}
	}
	return {
		weight: Math.max(0, weight),
		reason: strongest >= TELLING_CAUSE * weight ? reason : null,
	}
}

function serviceWeights({ conditions }: ServiceWeightsParams): Weighed[] {
	const { techLevel, tribal, signals } = conditions
	return ARMY_CATALOG.services.map(({ key, curve, drivers }) => {
		if (key === "tribesmen") {
			const family = signals.get("family:tribal")
			if (family) return { weight: TRIBAL_FAMILY_WEIGHT, reason: family.reason }
			const share = Math.min(TRIBAL_PEOPLE.most, tribal)
			const enduring = MATH.clamp01(
				(TRIBES_ENDURE.gone - techLevel) /
					(TRIBES_ENDURE.gone - TRIBES_ENDURE.until),
			)
			return {
				weight: ((TRIBAL_PEOPLE.turnout * share) / (1 - share)) * enduring,
				reason: `${Math.round(tribal * 100)}% of its people still live as tribes`,
			}
		}
		const { weight, reason } = weigh({ base: 1, drivers, signals })
		return {
			weight: ARMY_CATALOG.shareAt({ curve, techLevel }) * weight,
			reason,
		}
	})
}

function armShares({ conditions }: ServiceWeightsParams): Map<Arm, number> {
	const { techLevel, mounted, signals } = conditions
	const shares = new Map<Arm, number>()
	let left = 100
	for (const { key, curve, drivers } of ARMY_CATALOG.arms) {
		if (key === "foot") continue
		const { weight } = weigh({ base: 1, drivers, signals })
		const share =
			ARMY_CATALOG.shareAt({ curve, techLevel }) *
			Math.max(LOWEST_FACTOR, weight)
		shares.set(
			key,
			key === "horse" ? Math.min(LARGEST_HORSE_SHARE, share * mounted) : share,
		)
	}
	for (const share of shares.values()) left -= share
	shares.set("foot", Math.max(10, left))
	return shares
}

function armTotals(entries: WeighedUnit[]): Map<Arm, number> {
	const totals = new Map<Arm, number>()
	for (const { unit, weight } of entries)
		totals.set(unit.arm, (totals.get(unit.arm) ?? 0) + weight)
	return totals
}

function candidates({ conditions, service }: PoolParams): WeighedUnit[] {
	const { techLevel, signals } = conditions
	const pool: WeighedUnit[] = []
	for (const unit of ARMY_CATALOG.units) {
		if (unit.service !== service) continue
		const use = ARMY_CATALOG.inUse({ window: unit.window, techLevel })
		const able = Object.entries(unit.needs).every(
			([key, least]) => (signals.get(key)?.value ?? 0) >= least,
		)
		if (use === 0 || !able) continue
		const { weight, reason } = weigh({
			base: unit.base,
			drivers: unit.drivers,
			signals,
		})
		if (weight > 0) pool.push({ unit, weight: weight * use, reason })
	}
	if (service !== "regulars") return pool
	const shares = armShares({ conditions })
	const totals = armTotals(pool)
	return pool.map((entry) => ({
		...entry,
		weight:
			(entry.weight * (shares.get(entry.unit.arm) ?? 0)) /
			(totals.get(entry.unit.arm) ?? 1),
	}))
}

function kinds({ service, soldiers }: PoolParams): number {
	return service === "regulars"
		? MATH.clamp({
				value: Math.round(2 * Math.log10(Math.max(1, soldiers))) - 1,
				lo: KINDS.least,
				hi: KINDS.most,
			})
		: OTHER_KINDS[service]
}

function fill(params: PoolParams): ArmyService["units"] {
	const { soldiers } = params
	const pool = candidates(params).sort((a, b) => b.weight - a.weight)
	const total = pool.reduce((sum, { weight }) => sum + weight, 0)
	const least = Math.max(SMALLEST_UNIT, FEWEST_SOLDIERS / soldiers) * total
	const seen = new Map<Arm, number>()
	const [leaders, others] = [[] as WeighedUnit[], [] as WeighedUnit[]]
	for (const entry of pool) {
		if (entry.weight < least && entry !== pool[0]) continue
		const { arm } = entry.unit
		const taken = seen.get(arm) ?? 0
		const leading = taken < (arm === "engines" ? ARTILLERY_KINDS : 1)
		;(leading ? leaders : others).push(entry)
		seen.set(arm, taken + 1)
	}
	const rank = ({ weight, reason }: WeighedUnit) =>
		weight * (reason ? CAUSED_FIRST : 1)
	others.sort((a, b) => rank(b) - rank(a))
	const chosen = [...leaders, ...others].slice(0, kinds(params))
	const pooled = armTotals(pool)
	const chosenTotals = armTotals(chosen)
	const kept = chosen
		.map((entry) => {
			const { arm } = entry.unit
			const regained = (pooled.get(arm) ?? 0) / (chosenTotals.get(arm) ?? 1)
			return { ...entry, weight: entry.weight * regained }
		})
		.sort((a, b) => b.weight - a.weight)
	const counts = MATH.apportion({
		shares: kept.map(({ weight }) => weight),
		total: soldiers,
	})
	return kept.map(({ unit, reason }, index) => ({
		key: unit.key,
		name: unit.name,
		soldiers: counts[index],
		reason,
	}))
}

function compose({ conditions, soldiers }: ComposeParams): ArmyMakeup {
	const weighed = serviceWeights({ conditions })
	const total = weighed.reduce((sum, { weight }) => sum + weight, 0)
	const shares = weighed.map(({ weight }) =>
		weight >= SMALLEST_SERVICE * total ? weight : 0,
	)
	const counts = MATH.apportion({ shares, total: soldiers })
	return {
		soldiers,
		services: ARMY_CATALOG.services
			.map(({ key, name }, index) => ({
				key,
				name,
				soldiers: counts[index],
				reason: weighed[index].reason,
				units: fill({ conditions, service: key, soldiers: counts[index] }),
			}))
			.filter((service) => service.soldiers > 0)
			.sort((a, b) => b.soldiers - a.soldiers),
	}
}

function makeup(realm: ArmyRealmParams): ArmyMakeup | null {
	const soldiers = Math.round(realm.economy.army)
	if (soldiers <= 0 || realm.provinces.length === 0) return null
	return compose({ conditions: ARMY_CONDITIONS.of(realm), soldiers })
}

export const ARMY = { makeup, compose }
