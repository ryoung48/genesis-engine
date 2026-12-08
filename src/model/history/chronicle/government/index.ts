import type {
	FormParams,
	GovernmentStepParams,
} from "@/model/history/chronicle/government/types"
import { CHRONICLE_LOG } from "@/model/history/chronicle/log"
import { CHRONICLE_REALMS } from "@/model/history/chronicle/realms"
import { STEERING } from "@/model/history/chronicle/steering"
import { GOVERNMENT } from "@/model/history/sim/nations/government"
import { GOVERNMENT_TABLES } from "@/model/society/government/tables"

const GOVERNMENT_YEARS = 100
const SOVEREIGN_FAMILIES = 4
const PERCENT = 100

function table({ ctx }: GovernmentStepParams) {
	const { runtime } = ctx.chronicle
	if (runtime.government?.leadingTechLevel !== ctx.targets.level)
		runtime.government = GOVERNMENT.drawTable({
			leadingTechLevel: ctx.targets.level,
		})
	return runtime.government
}

function form({ ctx, size, colony }: FormParams): number {
	return GOVERNMENT.draw({
		table: table({ ctx }),
		size,
		colony,
		rng: ctx.chronicle.runtime.rng,
	})
}

function step({ ctx }: GovernmentStepParams): void {
	const { chronicle, dt, targets } = ctx
	const { state, runtime } = chronicle
	const { realms } = state
	const chance = 1 - Math.exp(-dt / GOVERNMENT_YEARS)
	const shares = GOVERNMENT_TABLES.familyShares({
		leadingTechLevel: targets.level,
	})
		.slice(0, SOVEREIGN_FAMILIES)
		.map(({ share }) => share / PERCENT)
	for (let realm = 0; realm < realms.count; realm++) {
		if (
			!realms.alive[realm] ||
			realms.tie[realm] === CHRONICLE_REALMS.colonyTie ||
			runtime.random() >= chance
		)
			continue
		const government = form({
			ctx,
			size: realms.provinces[realm],
			colony: false,
		})
		if (government === realms.government[realm]) continue
		const delta = STEERING.governmentDelta({
			counts: state.familyCounts,
			shares,
			from: CHRONICLE_REALMS.familySlot({
				government: realms.government[realm],
			}),
			to: CHRONICLE_REALMS.familySlot({ government }),
		})
		if (!STEERING.accept({ delta, random: runtime.random })) continue
		CHRONICLE_LOG.record({
			chronicle,
			kind: "government",
			a: realm,
			b: government,
			c: 0,
		})
	}
}

export const CHRONICLE_GOVERNMENT = { form, step }
