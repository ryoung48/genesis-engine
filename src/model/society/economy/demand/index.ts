import type {
	AccessibleParams,
	Affordability,
	AffordabilityParams,
	AssignParams,
	ConsumerNeedUnitsParams,
	Consumers,
	ConsumersParams,
	LuxuryParams,
	MetParams,
	NeedsMet,
	NeedUnitsParams,
	ReferenceNeedParams,
	SharesParams,
} from "@/model/society/economy/demand/types"
import { ECONOMY_TUNING } from "@/model/society/economy/economy-tuning"
import { GOODS } from "@/model/society/economy/goods"

const C = GOODS.categories.length
const G = GOODS.all.length
const FOOD = GOODS.categories.indexOf("food")
const LUXURY = GOODS.categories.indexOf("luxury")
const COVERAGE = Float64Array.from(
	{ length: C * G },
	(_, k) => GOODS.all[k % G].coverage[Math.floor(k / G)],
)
const LUXURY_GOODS = GOODS.all.filter((good) => good.coverage[LUXURY] > 0)

const COVERAGE_COST: Float64Array = Float64Array.from(
	GOODS.categories,
	(_, c) => {
		const usable = GOODS.all.filter(
			(good) =>
				good.coverage[c] > 0 &&
				good.minTechLevel <= ECONOMY_TUNING.needReferenceTechLevel,
		)
		if (c === LUXURY) {
			const total = usable.reduce((sum, good) => sum + good.tasteUrban, 0)
			let cost = 0
			for (const good of usable)
				cost += (good.tasteUrban / total) * (good.value / good.coverage[c])
			return cost
		}
		const weights = usable.map(
			(good) => (good.value / good.coverage[c]) ** -ECONOMY_TUNING.variety,
		)
		const total = weights.reduce((sum, weight) => sum + weight, 0)
		let coveragePerDucat = 0
		usable.forEach((good, k) => {
			coveragePerDucat += ((weights[k] / total) * good.coverage[c]) / good.value
		})
		return 1 / coveragePerDucat
	},
)

function consumers({ input }: ConsumersParams): Consumers {
	const S = input.settlementProvince.length
	const R = input.ruralProvince.length
	return {
		count: S + R,
		settlements: S,
		market: Int32Array.from([...input.settlementMarket, ...input.ruralMarket]),
		province: Int32Array.from([
			...input.settlementProvince,
			...input.ruralProvince,
		]),
		points: Float64Array.from([
			...input.settlementPoints,
			...input.ruralPoints,
		]),
		productivity: Float64Array.from([
			...input.settlementProductivity,
			...input.ruralProductivity,
		]),
		techLevel: Float32Array.from([
			...input.settlementTechLevel,
			...input.ruralTechLevel,
		]),
	}
}

function unitsOf({
	points,
	productivity,
	category: c,
}: NeedUnitsParams): number {
	return (
		(points *
			ECONOMY_TUNING.needShares[c] *
			ECONOMY_TUNING.ruralValuePerPoint *
			productivity ** ECONOMY_TUNING.needElasticity[c]) /
		COVERAGE_COST[c]
	)
}

function needUnits({ consumers: who }: ConsumerNeedUnitsParams): Float64Array {
	const units = new Float64Array(who.count * C)
	for (let i = 0; i < who.count; i++)
		for (let c = 0; c < C; c++)
			units[i * C + c] = unitsOf({
				points: who.points[i],
				productivity: who.productivity[i],
				category: c,
			})
	return units
}

function luxuryShares({
	techLevel,
	urban,
	produced,
	access,
}: LuxuryParams): Float64Array {
	const shares = new Float64Array(G)
	let total = 0
	for (const good of LUXURY_GOODS) {
		if (!produced[good.index] || good.minTechLevel > techLevel) continue
		total += urban ? good.tasteUrban : good.tasteRural
	}
	let stranded = total > 0 ? 0 : 1
	if (total > 0)
		for (const good of LUXURY_GOODS) {
			if (!produced[good.index] || good.minTechLevel > techLevel) continue
			const weight = urban ? good.tasteUrban : good.tasteRural
			if (weight <= 0) continue
			const share = weight / total
			if (!access || access[good.index] > 0) shares[good.index] = share
			else stranded += share
		}
	if (!access || stranded <= 0) return shares
	let reachable = 0
	for (const good of LUXURY_GOODS)
		if (good.minTechLevel <= techLevel)
			reachable += good.coverage[LUXURY] * access[good.index]
	if (reachable <= 0) return shares
	for (const good of LUXURY_GOODS)
		if (good.minTechLevel <= techLevel)
			shares[good.index] +=
				(stranded * good.coverage[LUXURY] * access[good.index]) / reachable
	return shares
}

function referenceNeed({
	consumers: who,
	needUnits: units,
	marketCount: M,
	marketTechLevel,
	produced,
	access,
}: ReferenceNeedParams): Float64Array {
	const need = new Float64Array(M * G)
	const marketUnits = new Float64Array(M * C)
	const tastes = new Map<string, Float64Array>()
	for (let i = 0; i < who.count; i++) {
		const m = who.market[i]
		for (let c = 0; c < C; c++) marketUnits[m * C + c] += units[i * C + c]
		const urban = i < who.settlements
		const key = `${urban}|${who.techLevel[i]}`
		let shares = tastes.get(key)
		if (!shares) {
			shares = luxuryShares({
				techLevel: who.techLevel[i],
				urban,
				produced,
				access: null,
			})
			tastes.set(key, shares)
		}
		for (let g = 0; g < G; g++)
			if (shares[g] > 0)
				need[m * G + g] +=
					(units[i * C + LUXURY] * shares[g]) / GOODS.all[g].coverage[LUXURY]
	}
	for (let m = 0; m < M; m++)
		for (let c = 0; c < C; c++) {
			if (c === LUXURY || marketUnits[m * C + c] <= 0) continue
			let total = 0
			for (const good of GOODS.all)
				if (good.minTechLevel <= marketTechLevel[m])
					total += good.coverage[c] * access[m * G + good.index]
			if (total <= 0) continue
			for (const good of GOODS.all)
				if (good.coverage[c] > 0 && good.minTechLevel <= marketTechLevel[m])
					need[m * G + good.index] +=
						(marketUnits[m * C + c] * access[m * G + good.index]) / total
		}
	return need
}

function accessible({
	marketCount: M,
	production,
	distance,
	reachDecimas,
}: AccessibleParams): Float64Array {
	const access = new Float64Array(M * G)
	const { distanceElasticity } = ECONOMY_TUNING
	for (let s = 0; s < M; s++)
		for (let g = 0; g < G; g++) {
			const output = production[s * G + g]
			if (output <= 0) continue
			const { carriage, value } = GOODS.all[g]
			for (let m = 0; m < M; m++) {
				const decimas = distance[s * M + m]
				if (decimas > reachDecimas[g]) continue
				access[m * G + g] +=
					output * (1 + (carriage * decimas) / value) ** -distanceElasticity
			}
		}
	return access
}

function shares({
	consumers: who,
	marketCount: M,
	access,
	produced,
	scope,
	into,
}: SharesParams): Float64Array {
	const marketShares = new Float64Array(M * C * G)
	const included = (c: number) => (c === FOOD) === (scope === "food")
	for (let m = 0; m < M; m++)
		for (let c = 0; c < C; c++) {
			if (c === LUXURY || !included(c)) continue
			let total = 0
			for (let g = 0; g < G; g++)
				total += COVERAGE[c * G + g] * access[m * G + g]
			if (total <= 0) continue
			for (let g = 0; g < G; g++)
				marketShares[(m * C + c) * G + g] =
					(COVERAGE[c * G + g] * access[m * G + g]) / total
		}
	const result = into
	const tastes = new Map<string, Float64Array>()
	for (let i = 0; i < who.count; i++) {
		const m = who.market[i]
		for (let c = 0; c < C; c++) {
			if (c === LUXURY || !included(c)) continue
			result.set(
				marketShares.subarray((m * C + c) * G, (m * C + c + 1) * G),
				(i * C + c) * G,
			)
		}
		if (scope === "food") continue
		const urban = i < who.settlements
		const key = `${m}|${urban}|${who.techLevel[i]}`
		let taste = tastes.get(key)
		if (!taste) {
			taste = luxuryShares({
				techLevel: who.techLevel[i],
				urban,
				produced,
				access: access.subarray(m * G, (m + 1) * G),
			})
			tastes.set(key, taste)
		}
		result.set(taste, (i * C + LUXURY) * G)
	}
	return result
}

function affordability({
	consumers: who,
	shares: split,
	needUnits: units,
	income,
	price,
}: AffordabilityParams): Affordability {
	const factor = new Float64Array(who.count * C).fill(1)
	const spending = new Float64Array(who.count)
	const basket = new Float64Array(C)
	for (let i = 0; i < who.count; i++) {
		const m = who.market[i]
		for (let c = 0; c < C; c++) {
			let perCoverage = 0
			for (let g = 0; g < G; g++) {
				const share = split[(i * C + c) * G + g]
				if (share > 0)
					perCoverage += (share * price[m * G + g]) / COVERAGE[c * G + g]
			}
			basket[c] = units[i * C + c] * perCoverage
		}
		const left = Math.max(0, income[i] - basket[FOOD])
		let rest = 0
		for (let c = 0; c < C; c++) if (c !== FOOD) rest += basket[c]
		const other = rest > 0 ? Math.min(1, left / rest) : 1
		for (let c = 0; c < C; c++) if (c !== FOOD) factor[i * C + c] = other
		for (let c = 0; c < C; c++) spending[i] += basket[c] * factor[i * C + c]
	}
	return { factor, spending }
}

function assign({
	consumers: who,
	shares: split,
	needUnits: units,
	factor,
}: AssignParams): Float64Array {
	const assigned = new Float64Array(who.count * C * G)
	for (let i = 0; i < who.count; i++)
		for (let c = 0; c < C; c++) {
			const wanted = units[i * C + c] * factor[i * C + c]
			if (wanted <= 0) continue
			for (let g = 0; g < G; g++) {
				const share = split[(i * C + c) * G + g]
				if (share > 0)
					assigned[(i * C + c) * G + g] = (wanted * share) / COVERAGE[c * G + g]
			}
		}
	return assigned
}

function met({
	consumers: who,
	assigned,
	needUnits: units,
	fill,
	provinceCount: P,
	marketCount: M,
}: MetParams): NeedsMet {
	const required = new Float64Array(P * C)
	const received = new Float64Array(P * C)
	const need = new Float64Array(M * C)
	const supplied = new Float64Array(M * C)
	for (let i = 0; i < who.count; i++) {
		const p = who.province[i]
		const m = who.market[i]
		for (let c = 0; c < C; c++) {
			required[p * C + c] += units[i * C + c]
			need[m * C + c] += units[i * C + c]
			let coverage = 0
			for (let g = 0; g < G; g++) {
				const amount = assigned[(i * C + c) * G + g]
				if (amount > 0)
					coverage += amount * fill[m * G + g] * COVERAGE[c * G + g]
			}
			received[p * C + c] += coverage
			supplied[m * C + c] += coverage
		}
	}
	const needsMet = new Float32Array(P * C).fill(Number.NaN)
	const needsMetOverall = new Float32Array(P).fill(Number.NaN)
	for (let p = 0; p < P; p++) {
		let totalRequired = 0
		let totalMet = 0
		for (let c = 0; c < C; c++) {
			const wanted = required[p * C + c]
			if (wanted <= 0) continue
			const covered = Math.min(wanted, received[p * C + c])
			needsMet[p * C + c] = covered / wanted
			totalRequired += wanted
			totalMet += covered
		}
		if (totalRequired > 0) needsMetOverall[p] = totalMet / totalRequired
	}
	return { needsMet, needsMetOverall, need, supplied }
}

export const DEMAND = {
	consumers,
	needUnits,
	referenceNeed,
	accessible,
	shares,
	affordability,
	assign,
	met,
}
