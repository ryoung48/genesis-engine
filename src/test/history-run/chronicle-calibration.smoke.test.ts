import { it } from "vitest"
import { CHRONICLE_CALIBRATION } from "@/test/history-run/chronicle-calibration"

const baselineMode = process.env.CHRONICLE_BASELINE === "1"

it.skipIf(!baselineMode)(
	"captures today's calibration baseline",
	{ timeout: 3_600_000 },
	() => {
		const worlds: { seed: number; anchors: unknown[] }[] = []
		for (const seed of CHRONICLE_CALIBRATION.worldSeeds) {
			let previousSeats: Int32Array | null = null
			const anchors = CHRONICLE_CALIBRATION.anchors.map((leaderLevel) => {
				const { seats, ...measure } = CHRONICLE_CALIBRATION.measureGenerated({
					seed,
					leaderLevel,
					previousSeats,
				})
				previousSeats = seats
				CHRONICLE_CALIBRATION.log({
					line: `baseline ${seed} ${leaderLevel} error=${measure.sizeErrorPp.toFixed(1)} realms=${measure.realms}/${measure.countTarget} generation=${measure.generationMs.toFixed(0)}ms`,
				})
				return measure
			})
			worlds.push({ seed, anchors })
			CHRONICLE_CALIBRATION.writeStats({
				file: `${CHRONICLE_CALIBRATION.statsDir}/baseline.json`,
				value: { worlds },
			})
		}
	},
)
