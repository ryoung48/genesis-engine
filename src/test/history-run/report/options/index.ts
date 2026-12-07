import { TECH_LEVEL } from "@/model/society/tech-level"
import { HISTORY_OUTPUT } from "@/test/history-run/output"
import type {
	HistoryReportOptions,
	ReportEnvParams,
} from "@/test/history-run/report/options/types"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const DEFAULT_SEED = 14963991

const DEFAULT_YEARS = 300

// Year 1800 quantile from the original 933-year history baseline.
const DEFAULT_LATE_TECH_LEVEL_BAND = 4.296478320318625

function optionsFromEnv({ env, log }: ReportEnvParams): HistoryReportOptions {
	const techLevel = Number(
		env.HISTORY_TECH_LEVEL ?? TECH_LEVEL.defaultTechLevel,
	)
	if (!Number.isFinite(techLevel) || techLevel < 0 || techLevel > 7.78)
		throw new Error("HISTORY_TECH_LEVEL must be a number from 0 to 7.78")
	const seed = Number(env.HISTORY_SEEDS ?? DEFAULT_SEED)
	if (!Number.isInteger(seed) || env.HISTORY_SEEDS?.trim() === "")
		throw new Error("HISTORY_SEEDS must contain exactly one integer seed")
	const years = Number(env.HISTORY_YEARS ?? DEFAULT_YEARS)
	return {
		lateTechLevelBand: Number(
			env.HISTORY_LATE_TECH_LEVEL ?? DEFAULT_LATE_TECH_LEVEL_BAND,
		),
		seeds: [seed],
		techLevel,
		numPoints: Number(env.HISTORY_POINTS ?? DEFAULT_WORLD_PARAMS.numPoints),
		years,
		startYear: env.HISTORY_START ? Number(env.HISTORY_START) : undefined,
		reachKm: Number(env.HISTORY_REACH_KM ?? 400),
		cohesionStep: Number(env.HISTORY_COHESION_STEP ?? 0.1),
		outPath: HISTORY_OUTPUT.path({ env, years, kind: "report" }),
		baselinePath: env.HISTORY_BASELINE ?? null,
		log,
	}
}

export const HISTORY_REPORT_OPTIONS = { fromEnv: optionsFromEnv }
