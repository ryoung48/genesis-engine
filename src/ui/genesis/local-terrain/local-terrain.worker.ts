import { LOCAL_TERRAIN } from "@/model/geography/terrain/local-terrain"
import type { LocalTerrainMaker } from "@/model/geography/terrain/local-terrain/types"
import type {
	TerrainJob,
	TerrainRequest,
	TerrainResponse,
	TerrainResults,
} from "@/ui/genesis/local-terrain/client/types"
import { DRAWN_RIVERS } from "@/ui/genesis/local-terrain/drawn-rivers"

let maker: LocalTerrainMaker | null = null

function run(job: TerrainJob): TerrainResults[TerrainJob["kind"]] {
	if (job.kind === "survey") {
		const survey = LOCAL_TERRAIN.survey({
			world: job.world,
			rivers: DRAWN_RIVERS.of(job.world),
		})
		maker = LOCAL_TERRAIN.open(survey)
		return survey
	}
	if (job.kind === "open") {
		maker = LOCAL_TERRAIN.open(job.survey)
		return null
	}
	if (!maker) throw new Error("Local terrain has no survey yet")
	switch (job.kind) {
		case "plan": {
			const grid = maker.place(job.request)
			return { grid, windows: maker.plan(grid) }
		}
		case "carve":
			return maker.window(job.window)
		case "keep":
			for (const window of job.windows) maker.keep(window)
			return null
		case "area":
			return {
				area: maker.area(job.grid),
				surroundings: maker.surroundings(job.grid),
			}
	}
}

self.onmessage = ({ data: { id, job } }: MessageEvent<TerrainRequest>) => {
	let response: TerrainResponse
	try {
		response = { id, result: run(job) }
	} catch (error) {
		response = {
			id,
			message: error instanceof Error ? error.message : String(error),
		}
	}
	self.postMessage(response)
}
