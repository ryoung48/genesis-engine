import { STATE } from "@/model/history/sim/engine/state"
import { GOVERNMENT_AXES } from "@/model/society/government"
import type {
	GovernmentReport,
	GovernmentReportParams,
} from "@/test/history-run/report/government/types"

function summarize({ engine }: GovernmentReportParams): GovernmentReport {
	const report: GovernmentReport = {
		formAuthority: {},
		forms: {},
		successions: {},
	}
	let total = 0
	for (let realm = 0; realm < engine.P; realm++) {
		if (
			engine.desolate[realm] ||
			engine.stateless[realm] ||
			!STATE.isSovereign({ state: engine, p: realm })
		)
			continue
		const axes = GOVERNMENT_AXES.decode(engine.governmentType[realm])
		if (!axes) throw new RangeError("Invalid government in history report")
		const { form, authority, succession } = axes
		report.forms[form] = (report.forms[form] ?? 0) + 1
		report.successions[succession] = (report.successions[succession] ?? 0) + 1
		const count = (report.formAuthority[form + "/" + authority] ??= {
			realms: 0,
			populationShare: 0,
			sizeBands: { "1": 0, "2–4": 0, "5–9": 0, "10–19": 0, "20+": 0 },
		})
		const provinces = STATE.getNationProvinces({ state: engine, root: realm })
		const population = STATE.getNationPopulation({ state: engine, root: realm })
		const size = provinces.length
		count.realms++
		count.sizeBands[
			size === 1
				? "1"
				: size <= 4
					? "2–4"
					: size <= 9
						? "5–9"
						: size <= 19
							? "10–19"
							: "20+"
		]++
		count.populationShare += population
		total += population
	}
	for (const count of Object.values(report.formAuthority))
		count.populationShare /= Math.max(1, total)
	return report
}

export const GOVERNMENT_REPORT = { summarize }
