import { writeFileSync } from "node:fs"
import { expect, it } from "vitest"
import { CHRONICLE } from "@/model/history/chronicle"
import { CHRONICLE_RECORD } from "@/model/history/chronicle/record"
import { DATE } from "@/model/history/earth/date"
import { HISTORY } from "@/model/history/record"
import { PROCEDURAL_RECORD } from "@/model/history/record/procedural"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import { RETIME } from "@/model/pipelines/retime"
import type { GenesisWorld } from "@/model/pipelines/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { CHRONICLE_RETIME } from "@/test/history-run/chronicle-retime"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const SEED = 14963991
const FIRST_LEVEL = 3.15
const SECOND_LEVEL = 4.1
const SAMPLED_YEARS = 6
const OUT = "stats/chronicle/retime.json"

function generate(level: number): GenesisWorld {
	return GENERATE_WORLD.generateGenesisWorld({
		params: {
			...DEFAULT_WORLD_PARAMS,
			seed: SEED,
			targetTechLevel: level,
			tideLock: null,
		},
	})
}

function fingerprint(world: GenesisWorld) {
	return {
		techLevel: Array.from(world.population?.techLevel ?? []),
		assignment: Array.from(world.nations?.assignment ?? []),
		governments: Array.from(world.nations?.nationColonizer ?? []),
		urban: Array.from(world.urbanPopulation ?? []),
	}
}

it(
	"retimes a procedural world deterministically, without terrain or environment stages, into a valid record",
	{ timeout: 900_000 },
	() => {
		const first = generate(FIRST_LEVEL)
		const forward = RETIME.retime({
			world: first,
			targetTechLevel: SECOND_LEVEL,
		})
		const again = RETIME.retime({
			world: first,
			targetTechLevel: SECOND_LEVEL,
		})
		const fresh = generate(SECOND_LEVEL)
		const back = RETIME.retime({
			world: forward,
			targetTechLevel: FIRST_LEVEL,
		})
		const original = generate(FIRST_LEVEL)

		const stages = CHRONICLE_RETIME.stageNames({ timings: forward.timings })
		const cache = forward.chronicle
		if (!cache || !forward.population) throw new Error("No chronicle")
		const yearOffset = forward.population.startYear - cache.year
		const record = CHRONICLE_RECORD.build({
			chronicle: cache.chronicle,
			world: forward as unknown as SerializedGenesisWorld,
			endYear: cache.year,
			yearOffset,
		})
		const state = PROCEDURAL_RECORD.stateFromRecord({
			world: forward as unknown as SerializedGenesisWorld,
			record,
		})
		const mismatches: { year: number; provinces: number }[] = []
		for (let i = 1; i <= SAMPLED_YEARS; i++) {
			const year =
				cache.year -
				((cache.year - (record.minTimeMs / DATE.historyYearMs - yearOffset)) *
					(SAMPLED_YEARS - i)) /
					SAMPLED_YEARS
			const owner = CHRONICLE.stateAt({
				chronicle: cache.chronicle,
				year,
			}).owner
			const frame = HISTORY.frameAt({
				state,
				timeMs: (year + yearOffset) * DATE.historyYearMs,
			})
			let wrong = 0
			for (let p = 0; p < owner.length; p++)
				if (frame.provinceNation[p] !== owner[p]) wrong++
			mismatches.push({ year, provinces: wrong })
		}
		const report = {
			forwardEqualsAgain:
				JSON.stringify(fingerprint(forward)) ===
				JSON.stringify(fingerprint(again)),
			forwardEqualsFresh:
				JSON.stringify(fingerprint(forward)) ===
				JSON.stringify(fingerprint(fresh)),
			backEqualsOriginal:
				JSON.stringify(fingerprint(back)) ===
				JSON.stringify(fingerprint(original)),
			stages,
			retimeMs: forward.timings[0].ms,
			recordNations: record.nations.length,
			recordPipeline: record.pipeline,
			mismatches,
			cacheYear: cache.year,
			yearOffset,
		}
		writeFileSync(OUT, JSON.stringify(report, null, 1))
		expect(report.forwardEqualsAgain).toBe(true)
		expect(report.forwardEqualsFresh).toBe(true)
		expect(report.backEqualsOriginal).toBe(true)
		expect(stages.some((stage) => /terrain|environment/i.test(stage))).toBe(
			false,
		)
		expect(stages).toContain("Retime")
		expect(record.pipeline).toBe("chronicle")
		expect(record.titles).toBeNull()
		expect(mismatches.every((entry) => entry.provinces === 0)).toBe(true)
	},
)
