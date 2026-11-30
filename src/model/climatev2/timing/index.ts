import type {
	ClimateTiming,
	TemperatureTimingProfile,
} from "@/model/climatev2/timing/types"
import type { StageTiming } from "@/model/shared/timing/types"

function temperature(
	profile: TemperatureTimingProfile | null,
): ClimateTiming[] {
	if (!profile) return []
	return [
		{ stage: "Setup", ms: profile.setup, children: [] },
		{ stage: "Forcing", ms: profile.forcing, children: [] },
		{ stage: "Harmonic solves", ms: profile.harmonics, children: [] },
		{ stage: "Output", ms: profile.output, children: [] },
	]
}

function toStages(timings: ClimateTiming[]): StageTiming[] {
	return timings.map((entry) => ({
		Stage: entry.stage,
		ms: entry.ms,
		children: toStages(entry.children),
	}))
}

export const CLIMATEV2_TIMING = { temperature, toStages }
