import { MATH } from "@/model/shared/math/core"
import type { LeaderAtParams } from "@/model/society/tech-level/schedule/types"

// Leading TL against Earth years, from the leader table in
// docs/terrestrial/population/tech-levels.md. It supplies durations only; the
// last point (2025, TL 7.8) is the end of Earth data, so the schedule stops
// there.
const LEADER_DATES = {
	domain: [0, 0.5, 1.4, 2.0, 2.5, 3.15, 4.1, 5.0, 6.1, 7.0, 7.8],
	range: [-50000, -10000, -3000, -1000, 1, 900, 1500, 1800, 1900, 1950, 2025],
}

const CAP = LEADER_DATES.domain[LEADER_DATES.domain.length - 1]

function leaderAt({ startLeader, elapsedYears }: LeaderAtParams): number {
	if (startLeader >= CAP) return startLeader
	const startYear = MATH.piecewise({ ...LEADER_DATES, x: startLeader })
	return MATH.piecewise({
		domain: LEADER_DATES.range,
		range: LEADER_DATES.domain,
		x: startYear + elapsedYears,
	})
}

export const TECH_SCHEDULE = { leaderAt }
