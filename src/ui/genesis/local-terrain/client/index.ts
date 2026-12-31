import type {
	TerrainWindow,
	WindowId,
} from "@/model/geography/terrain/local-terrain/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type {
	LocalScenery,
	MakeParams,
	TerrainClient,
	TerrainHand,
	TerrainRequest,
	TerrainResponse,
	TerrainWaiting,
} from "@/ui/genesis/local-terrain/client/types"
import { DEVICE } from "@/ui/genesis/local-terrain/device"

const DISPOSED = "Local terrain closed"
// How much of the bar each part of the work takes
const SURVEY_SHARE = 0.12
const CARVE_SHARE = 0.8

// Workers let go of their oldest windows, so past this many the client asks for each one afresh
const MOST_REMEMBERED = 60

const keyOf = ({ stage, face, column, row }: WindowId) =>
	`${stage},${face},${column},${row}`

function hire(): TerrainHand {
	const worker = new Worker(
		new URL("../local-terrain.worker.ts", import.meta.url),
		{ type: "module" },
	)
	const waiting = new Map<number, TerrainWaiting>()
	let next = 0
	function stop(error: Error) {
		for (const { reject } of waiting.values()) reject(error)
		waiting.clear()
		worker.terminate()
	}
	worker.onmessage = ({ data }: MessageEvent<TerrainResponse>) => {
		const item = waiting.get(data.id)
		waiting.delete(data.id)
		if ("message" in data) item?.reject(new Error(data.message))
		else item?.resolve(data.result)
	}
	worker.onerror = (event) =>
		stop(new Error(event.message || "Local terrain worker failed to start"))
	const run = (job: TerrainRequest["job"]) =>
		new Promise((resolve, reject) => {
			const id = ++next
			waiting.set(id, { resolve, reject })
			worker.postMessage({ id, job } satisfies TerrainRequest)
		})
	return {
		run: run as TerrainHand["run"],
		dispose: () => stop(new Error(DISPOSED)),
	}
}

function create(world: SerializedGenesisWorld): TerrainClient {
	const hands = Array.from({ length: DEVICE.workers() }, hire)
	const [lead, ...others] = hands
	const carved = new Set<string>()
	let opened: Promise<void> | null = null

	async function openAll() {
		const { mesh, params, elevation, elevation_km, isLand, topography, rock } =
			world
		const survey = await lead.run<"survey">({
			kind: "survey",
			world: {
				mesh: {
					numRegions: mesh.numRegions,
					r_xyz: mesh.r_xyz,
					adjOffset: mesh.adjOffset,
					adjList: mesh.adjList,
					neighborDist: mesh.neighborDist,
				},
				params: {
					seed: params.seed,
					planetRadiusKm: params.planetRadiusKm,
					maxElevation: params.maxElevation,
				},
				elevation,
				elevation_km,
				isLand,
				topography,
				rock,
				landformSites: world.landformSites,
				rivers: {
					flow: world.rivers.flow,
					drawn: world.rivers.drawn,
					drainTarget: world.rivers.drainTarget,
					lakeKind: world.rivers.lakeKind,
					waterLevel: world.rivers.waterLevel,
					lines: world.rivers.lines,
					minFlow: world.rivers.minFlow,
					maxFlow: world.rivers.maxFlow,
				},
			},
		})
		await Promise.all(
			others.map((hand) => hand.run<"open">({ kind: "open", survey })),
		)
	}

	async function make({
		request,
		onProgress,
	}: MakeParams): Promise<LocalScenery> {
		onProgress(0)
		opened ??= openAll()
		await opened
		onProgress(SURVEY_SHARE)
		const { grid, windows } = await lead.run<"plan">({ kind: "plan", request })
		const fresh = (ids: WindowId[]) =>
			ids.filter((id) => !carved.has(keyOf(id)))
		const wide = fresh(windows.wide)
		const close = fresh(windows.close)
		// A close window takes about twice as long as a wide one
		const total = wide.length + 2 * close.length
		let done = 0
		// Each worker takes the next window as soon as it is free
		async function shareOut(ids: WindowId[]) {
			const queue = [...ids]
			const made: TerrainWindow[] = []
			await Promise.all(
				hands.map(async (hand) => {
					for (let id = queue.shift(); id; id = queue.shift()) {
						made.push(await hand.run<"carve">({ kind: "carve", window: id }))
						done += id.stage === "wide" ? 1 : 2
						onProgress(SURVEY_SHARE + (CARVE_SHARE * done) / total)
					}
				}),
			)
			return made
		}
		const wideMade = await shareOut(wide)
		await Promise.all(
			hands.map((hand) =>
				hand.run<"keep">({ kind: "keep", windows: wideMade }),
			),
		)
		const closeMade = await shareOut(close)
		await lead.run<"keep">({ kind: "keep", windows: closeMade })
		if (carved.size > MOST_REMEMBERED) carved.clear()
		for (const { id } of [...wideMade, ...closeMade]) carved.add(keyOf(id))
		const scenery = await lead.run<"area">({ kind: "area", grid })
		onProgress(1)
		return scenery
	}

	function dispose() {
		for (const hand of hands) hand.dispose()
	}
	return { make, dispose }
}

export const TERRAIN_CLIENT = { create }
