import type {
	ComposeParams,
	ForceMakeup,
	ForceUnit,
	InUseParams,
	PoolParams,
	ShareAtParams,
	SharesParams,
	Weighed,
	WeighedUnit,
	WeighParams,
} from "@/model/history/force/types"
import { MATH } from "@/model/shared/math/core"

const TECH_LEVELS = [
	1, 1.5, 2, 2.5, 2.85, 3.15, 3.5, 4.1, 4.4, 4.7, 5, 5.6, 6.1, 6.5, 7, 7.8,
]
const TRIBAL_FAMILY_WEIGHT = 130
const MOST_TRIBAL = 0.6
const LOWEST_FACTOR = 0.05
const LEAST_REST = 10
const LARGEST_HORSE_SHARE = 90
const TELLING_CAUSE = 0.2
const SMALLEST_SERVICE = 0.02
const SMALLEST_UNIT = 0.01
const CAUSED_FIRST = 2

function shareAt({ curve, techLevel }: ShareAtParams): number {
	return MATH.piecewise({
		domain: TECH_LEVELS,
		range: [...curve],
		x: techLevel,
	})
}

function inUse({
	window: [from, full, fading, gone],
	techLevel,
}: InUseParams): number {
	if (techLevel < from || techLevel >= gone) return 0
	if (techLevel < full) return (techLevel - from) / (full - from)
	if (techLevel > fading) return (gone - techLevel) / (gone - fading)
	return 1
}

function weigh({ base, drivers, signals }: WeighParams): Weighed {
	let weight = base
	let strongest = 0
	for (const [key, gain] of Object.entries(drivers)) {
		const added = gain * (signals.get(key) ?? 0)
		weight += added
		strongest = Math.max(strongest, added)
	}
	return {
		weight: Math.max(0, weight),
		caused: strongest > 0 && strongest >= TELLING_CAUSE * weight,
	}
}

function serviceWeights<Service extends string, Arm extends string>({
	catalog,
	conditions,
}: SharesParams<Service, Arm>): number[] {
	const { techLevel, tribal, signals } = conditions
	return catalog.services.map(({ key, curve, drivers }) => {
		if (key === catalog.tribalService) {
			if (signals.has("family:tribal")) return TRIBAL_FAMILY_WEIGHT
			const { turnout, until, gone } = catalog.tribes
			const share = Math.min(MOST_TRIBAL, tribal)
			const enduring = MATH.clamp01((gone - techLevel) / (gone - until))
			return ((turnout * share) / (1 - share)) * enduring
		}
		const { weight } = weigh({ base: 1, drivers, signals })
		return shareAt({ curve, techLevel }) * weight
	})
}

function armShares<Service extends string, Arm extends string>({
	catalog,
	conditions,
}: SharesParams<Service, Arm>): Map<Arm, number> {
	const { techLevel, mounted, signals } = conditions
	const shares = new Map<Arm, number>()
	let left = 100
	for (const { key, curve, drivers } of catalog.arms) {
		if (key === catalog.restArm) continue
		const { weight } = weigh({ base: 1, drivers, signals })
		const share =
			shareAt({ curve, techLevel }) * Math.max(LOWEST_FACTOR, weight)
		shares.set(
			key,
			key === catalog.mountedArm
				? Math.min(LARGEST_HORSE_SHARE, share * mounted)
				: share,
		)
	}
	if (catalog.restArm === null) return shares
	for (const share of shares.values()) left -= share
	shares.set(catalog.restArm, Math.max(LEAST_REST, left))
	return shares
}

function armTotals<Service extends string, Arm extends string>(
	entries: WeighedUnit<Service, Arm>[],
): Map<Arm, number> {
	const totals = new Map<Arm, number>()
	for (const { unit, weight } of entries)
		totals.set(unit.arm, (totals.get(unit.arm) ?? 0) + weight)
	return totals
}

function candidates<Service extends string, Arm extends string>({
	catalog,
	conditions,
	service,
}: PoolParams<Service, Arm>): WeighedUnit<Service, Arm>[] {
	const { techLevel, signals } = conditions
	const pool: WeighedUnit<Service, Arm>[] = []
	for (const unit of catalog.units) {
		if (unit.service !== service) continue
		const use = inUse({ window: unit.window, techLevel })
		const able = Object.entries(unit.needs).every(
			([key, least]) => (signals.get(key) ?? 0) >= least,
		)
		if (use === 0 || !able) continue
		const { weight, caused } = weigh({
			base: unit.base,
			drivers: unit.drivers,
			signals,
		})
		if (weight > 0) pool.push({ unit, weight: weight * use, caused })
	}
	if (service !== catalog.splitService) return pool
	const shares = armShares({ catalog, conditions })
	const totals = armTotals(pool)
	return pool.map((entry) => ({
		...entry,
		weight:
			(entry.weight * (shares.get(entry.unit.arm) ?? 0)) /
			(totals.get(entry.unit.arm) ?? 1),
	}))
}

function kinds<Service extends string, Arm extends string>({
	catalog,
	service,
	count,
}: PoolParams<Service, Arm>): number {
	const { slope, offset, least, most } = catalog.kinds
	return (
		catalog.otherKinds[service] ??
		MATH.clamp({
			value: Math.round(slope * Math.log10(Math.max(1, count))) + offset,
			lo: least,
			hi: most,
		})
	)
}

function fill<Service extends string, Arm extends string>(
	params: PoolParams<Service, Arm>,
): ForceUnit[] {
	const { catalog, count } = params
	const pool = candidates(params).sort((a, b) => b.weight - a.weight)
	const total = pool.reduce((sum, { weight }) => sum + weight, 0)
	const least = Math.max(SMALLEST_UNIT, catalog.fewest / count) * total
	const seen = new Map<Arm, number>()
	const [leaders, others] = [
		[] as WeighedUnit<Service, Arm>[],
		[] as WeighedUnit<Service, Arm>[],
	]
	for (const entry of pool) {
		if (entry.weight < least && entry !== pool[0]) continue
		const { arm } = entry.unit
		const taken = seen.get(arm) ?? 0
		const leading = taken < catalog.leaders[arm]
		;(leading ? leaders : others).push(entry)
		seen.set(arm, taken + 1)
	}
	const rank = ({ weight, caused }: WeighedUnit<Service, Arm>) =>
		weight * (caused ? CAUSED_FIRST : 1)
	others.sort((a, b) => rank(b) - rank(a))
	const chosen = [...leaders, ...others].slice(0, kinds(params))
	const pooled = armTotals(pool)
	const chosenTotals = armTotals(chosen)
	const counts = MATH.apportion({
		shares: chosen.map(
			({ unit: { arm }, weight }) =>
				(weight * (pooled.get(arm) ?? 0)) / (chosenTotals.get(arm) ?? 1),
		),
		total: count,
	})
	return chosen
		.map(({ unit: { name } }, index) => ({ name, count: counts[index] }))
		.filter((unit) => unit.count > 0)
		.sort((a, b) => b.count - a.count)
}

function compose<Service extends string, Arm extends string>({
	catalog,
	conditions,
	total,
}: ComposeParams<Service, Arm>): ForceMakeup<Service> {
	const weights = serviceWeights({ catalog, conditions })
	const whole = weights.reduce((sum, weight) => sum + weight, 0)
	const shares = weights.map((weight) =>
		weight >= SMALLEST_SERVICE * whole ? weight : 0,
	)
	const counts = MATH.apportion({ shares, total })
	return {
		total,
		services: catalog.services
			.map(({ key, name }, index) => ({
				key,
				name,
				count: counts[index],
				units: fill({
					catalog,
					conditions,
					service: key,
					count: counts[index],
				}),
			}))
			.filter((service) => service.count > 0)
			.sort((a, b) => b.count - a.count),
	}
}

export const FORCE = { techLevels: TECH_LEVELS, inUse, compose }
