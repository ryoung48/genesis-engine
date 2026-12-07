import type { Quake } from "@/model/geography/terrain/earthquakes/types"
import type { Eruption } from "@/model/geography/terrain/eruptions/types"
import { TSUNAMI_CONFIG } from "@/model/geography/terrain/tsunami-config"
import { TSUNAMI_COAST } from "@/model/geography/terrain/tsunamis/coast"
import { TSUNAMI_WAVE } from "@/model/geography/terrain/tsunamis/propagation"
import { TSUNAMI_SOURCE } from "@/model/geography/terrain/tsunamis/source"
import type { TsunamiSource } from "@/model/geography/terrain/tsunamis/source/types"
import type {
	ComputeTsunamisParams,
	EmptyTsunamisParams,
	GenesisTsunamis,
	Tsunami,
} from "@/model/geography/terrain/tsunamis/types"
import { UNITS } from "@/model/shared/units"

const C = TSUNAMI_CONFIG
const M_PER_KM = 1000
const SECONDS_PER_MINUTE = 60

function empty({ numRegions }: EmptyTsunamisParams): GenesisTsunamis {
	return {
		events: [],
		heightM: new Float32Array(numRegions),
		depthM: new Float32Array(numRegions),
		arrivalMin: new Float32Array(numRegions),
		event: new Int32Array(numRegions).fill(-1),
	}
}

function severity(heightM: number): number {
	if (heightM < C.minHeightM) return -1
	return Math.min(C.maxSeverity, Math.floor(Math.log2(heightM))) + 1
}

function label(severityClass: number): string {
	return C.severityLabels[severityClass]
}

interface Candidate {
	cause: Tsunami["cause"]
	setting: Tsunami["setting"]
	region: number
	years: number
	size: number
	source: TsunamiSource
	sources: number[]
}

function candidates({
	params,
	edgeKm,
}: {
	params: ComputeTsunamisParams
	edgeKm: number
}): Candidate[] {
	const { mesh, openWater, quakes, eruptions } = params
	const fromQuakes = quakes
		.filter(
			(quake: Quake) =>
				quake.setting === "subduction" &&
				quake.magnitude >= C.minMagnitude &&
				openWater[quake.region] === 1,
		)
		.map(
			(quake): Candidate => ({
				cause: "quake",
				setting: quake.setting,
				region: quake.region,
				years: quake.years,
				size: quake.magnitude,
				source: TSUNAMI_SOURCE.fromQuake({
					magnitude: quake.magnitude,
					edgeKm,
				}),
				sources: [quake.region],
			}),
		)
	const fromEruptions = eruptions
		.filter((eruption: Eruption) => eruption.vei >= C.minVei)
		.flatMap((eruption): Candidate[] => {
			const sources = openWater[eruption.region]
				? [eruption.region]
				: Array.from(
						mesh.adjList.subarray(
							mesh.adjOffset[eruption.region],
							mesh.adjOffset[eruption.region + 1],
						),
					).filter((nb) => openWater[nb] === 1)
			if (sources.length === 0) return []
			return [
				{
					cause: "eruption",
					setting: eruption.setting,
					region: eruption.region,
					years: eruption.years,
					size: eruption.vei,
					source: TSUNAMI_SOURCE.fromEruption({ vei: eruption.vei, edgeKm }),
					sources,
				},
			]
		})
	return [...fromQuakes, ...fromEruptions]
}

function compute(params: ComputeTsunamisParams): GenesisTsunamis {
	const { mesh, elevationKm, isLand, openWater, relief, planetRadiusKm } =
		params
	const out = empty({ numRegions: mesh.numRegions })
	const edgeKm = UNITS.meanEdgeLengthKm({ mesh, planetRadiusKm })
	const depthM = new Float32Array(mesh.numRegions)
	for (let r = 0; r < mesh.numRegions; r++)
		if (openWater[r]) depthM[r] = Math.max(0, -elevationKm[r]) * M_PER_KM
	const speedMs = TSUNAMI_WAVE.speeds({ depthM })
	const workspace = TSUNAMI_WAVE.workspace({ numRegions: mesh.numRegions })
	for (const candidate of candidates({ params, edgeKm })) {
		const wave = TSUNAMI_WAVE.sweep({
			mesh,
			depthM,
			speedMs,
			openWater,
			sources: candidate.sources,
			source: candidate.source,
			sourceDepthM: Math.max(
				C.refDepthM,
				...candidate.sources.map((r) => depthM[r]),
			),
			planetRadiusKm,
			workspace,
		})
		const flood = TSUNAMI_COAST.inundate({
			mesh,
			elevationKm,
			isLand,
			planetRadiusKm,
			strike: TSUNAMI_COAST.strike({ mesh, isLand, relief, wave }),
		})
		if (flood.regions.length === 0) continue
		const index = out.events.length
		out.events.push({
			cause: candidate.cause,
			setting: candidate.setting,
			region: candidate.region,
			years: candidate.years,
			size: candidate.size,
			amplitudeM: candidate.source.amplitudeM,
			maxHeightM: flood.heightM.reduce((a, b) => Math.max(a, b), 0),
			struckRegions: flood.regions.length,
		})
		flood.regions.forEach((r, i) => {
			if (flood.heightM[i] <= out.heightM[r]) return
			out.heightM[r] = flood.heightM[i]
			out.depthM[r] = flood.depthM[i]
			out.arrivalMin[r] = flood.arrivalS[i] / SECONDS_PER_MINUTE
			out.event[r] = index
		})
	}
	return out
}

export const TSUNAMIS = { compute, empty, severity, label }
