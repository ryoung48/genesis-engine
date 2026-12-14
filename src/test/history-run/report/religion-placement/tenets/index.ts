import { RELIGION } from "@/model/history/sim/religion"
import { RELIGION_TENETS } from "@/model/history/sim/religion/tenets"
import { TENET_CATALOG } from "@/model/history/sim/religion/tenets/catalog"
import { TIMING } from "@/model/shared/timing"
import type {
	PairReport,
	PairStats,
	TenetsReport,
	TenetsReportParams,
} from "@/test/history-run/report/religion-placement/tenets/types"

const PER = RELIGION_TENETS.perReligion
const ENTRIES = TENET_CATALOG.entries
const HOMELAND = new Set(
	ENTRIES.filter(
		(entry) =>
			entry.eligibility !== "always" && entry.eligibility !== "syncretism",
	).map((entry) => entry.key),
)
const SHARE_DIGITS = 4

function rounded(value: number): number {
	return Number(value.toFixed(SHARE_DIGITS))
}

function stageMs({
	world,
	stage,
}: {
	world: TenetsReportParams["world"]
	stage: string
}) {
	return (
		TIMING.flatten(world.timings ?? []).find((entry) => entry.Stage === stage)
			?.ms ?? 0
	)
}

function pairStats({ world }: TenetsReportParams): PairReport {
	const { religionTenets, religionFamilies, religions } = world
	if (
		!religionTenets ||
		!religionFamilies ||
		!religions ||
		!world.religionTypes
	)
		throw new Error("World has no tenets")
	const sums = {
		same: { pairs: 0, shared: 0 },
		cross: { pairs: 0, shared: 0 },
	}
	for (let a = 0; a < religions.count; a++) {
		const left = Array.from(religionTenets.tenets.slice(a * PER, (a + 1) * PER))
		for (let b = a + 1; b < religions.count; b++) {
			const bucket =
				religionFamilies[a] === religionFamilies[b] ? sums.same : sums.cross
			bucket.pairs++
			for (let slot = 0; slot < PER; slot++)
				if (left.includes(religionTenets.tenets[b * PER + slot]))
					bucket.shared++
		}
	}
	const finish = (bucket: (typeof sums)["same"]): PairStats => ({
		pairs: bucket.pairs,
		meanSharedTenets: rounded(bucket.pairs ? bucket.shared / bucket.pairs : 0),
	})
	return { sameFamily: finish(sums.same), crossFamily: finish(sums.cross) }
}

function tenets({ world }: TenetsReportParams): TenetsReport {
	const { religionTenets, religionTypes, religions } = world
	if (!religionTenets || !religionTypes || !religions)
		throw new Error("World has no tenets")
	const names = RELIGION.religionTypeNames
	const perType = names.map((type, typeIndex) => {
		const slots = new Map<string, number>()
		let count = 0
		let homeland = 0
		let syncretic = 0
		for (let religion = 0; religion < religions.count; religion++) {
			if (religionTypes[religion] !== typeIndex) continue
			count++
			const keys = Array.from(
				religionTenets.tenets.slice(religion * PER, (religion + 1) * PER),
			).map((index) => ENTRIES[index].key)
			for (const key of keys) slots.set(key, (slots.get(key) ?? 0) + 1)
			if (keys.some((key) => HOMELAND.has(key))) homeland++
			if (religionTenets.syncretism[religion] >= 0) syncretic++
		}
		return {
			type,
			religions: count,
			homelandRate: rounded(count ? homeland / count : 0),
			syncretismRate: rounded(count ? syncretic / count : 0),
			shares: Object.fromEntries(
				[...slots]
					.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
					.map(([key, used]) => [key, rounded(used / (count * PER))]),
			),
		}
	})
	const total = perType.reduce((sum, entry) => sum + entry.religions, 0)
	const weighted = (pick: (entry: (typeof perType)[number]) => number) =>
		rounded(
			total
				? perType.reduce(
						(sum, entry) => sum + pick(entry) * entry.religions,
						0,
					) / total
				: 0,
		)
	return {
		religions: total,
		homelandRate: weighted((entry) => entry.homelandRate),
		syncretismRate: weighted((entry) => entry.syncretismRate),
		perType,
		pairs: pairStats({ world }),
		stageMs: {
			tenets: rounded(stageMs({ world, stage: "tenets" })),
		},
	}
}

export const TENETS_REPORT = { tenets }
