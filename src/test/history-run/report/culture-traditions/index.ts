import { CULTURE_TRADITIONS } from "@/model/history/sim/culture/traditions"
import { TRADITION_CATALOG } from "@/model/history/sim/culture/traditions/catalog"
import { TIMING } from "@/model/shared/timing"
import type {
	TraditionPairStats,
	TraditionsReport,
	TraditionsReportParams,
} from "@/test/history-run/report/culture-traditions/types"

const SLOTS = CULTURE_TRADITIONS.slots
const NONE = CULTURE_TRADITIONS.none
const SHARE_DIGITS = 4

function rounded(value: number): number {
	return Number(value.toFixed(SHARE_DIGITS))
}

function summarize({ world }: TraditionsReportParams): TraditionsReport {
	const { cultureTraditions, heritages } = world
	if (!cultureTraditions || !heritages)
		throw new Error("World has no traditions")
	const { ethos, traditions } = cultureTraditions
	const held = Array.from(ethos.keys(), (culture) =>
		Array.from(
			traditions.subarray(culture * SLOTS, (culture + 1) * SLOTS),
		).filter((index) => index !== NONE),
	)
	const active = Array.from(ethos.keys()).filter(
		(culture) => ethos[culture] !== NONE,
	)
	const ethosCounts = TRADITION_CATALOG.ethoses.map(() => 0)
	const countCounts = Array.from({ length: SLOTS + 1 }, () => 0)
	const traditionCounts = new Map<string, number>()
	let uses = 0
	let gated = 0
	for (const culture of active) {
		ethosCounts[ethos[culture]]++
		countCounts[held[culture].length]++
		for (const index of held[culture]) {
			const entry = TRADITION_CATALOG.entries[index]
			uses++
			if (entry.terms.length > 0) gated++
			traditionCounts.set(entry.key, (traditionCounts.get(entry.key) ?? 0) + 1)
		}
	}
	const sums = {
		same: { pairs: 0, shared: 0 },
		cross: { pairs: 0, shared: 0 },
	}
	for (let a = 0; a < active.length; a++)
		for (let b = a + 1; b < active.length; b++) {
			const left = active[a]
			const right = active[b]
			const bucket =
				heritages.assignment[left] === heritages.assignment[right]
					? sums.same
					: sums.cross
			bucket.pairs++
			bucket.shared += held[left].filter((index) =>
				held[right].includes(index),
			).length
		}
	const finish = (bucket: (typeof sums)["same"]): TraditionPairStats => ({
		pairs: bucket.pairs,
		meanSharedTraditions: rounded(
			bucket.pairs ? bucket.shared / bucket.pairs : 0,
		),
	})
	const total = Math.max(1, active.length)
	return {
		cultures: active.length,
		ethosShares: Object.fromEntries(
			TRADITION_CATALOG.ethoses.map((entry, index) => [
				entry.key,
				rounded(ethosCounts[index] / total),
			]),
		),
		countShares: countCounts.map((count) => rounded(count / total)),
		meanTraditions: rounded(uses / total),
		gatedShare: rounded(uses ? gated / uses : 0),
		pairs: {
			sameHeritage: finish(sums.same),
			crossHeritage: finish(sums.cross),
		},
		traditionShares: Object.fromEntries(
			[...traditionCounts]
				.sort((a, b) => b[1] - a[1])
				.map(([key, count]) => [key, rounded(count / Math.max(1, uses))]),
		),
		stageMs:
			TIMING.flatten(world.timings ?? []).find(
				(entry) => entry.Stage === "traditions",
			)?.ms ?? 0,
	}
}

export const CULTURE_TRADITIONS_REPORT = { summarize }
