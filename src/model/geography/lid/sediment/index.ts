import type {
	FillCratersParams,
	LaySedimentParams,
} from "@/model/geography/lid/sediment/types"
import { LID_SEDIMENT_CONFIG } from "@/model/geography/lid/sediment-config"
import { CRUST } from "@/model/geography/tectonics/crust"
import { GEOLOGIC_RECORD } from "@/model/geography/tectonics/geologic-record"
import type { GeologicRecord } from "@/model/geography/tectonics/geologic-record/types"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { HASH } from "@/model/shared/random/hash"
import { SPREAD } from "@/model/shared/spread"

const C = LID_SEDIMENT_CONFIG
const O = CRUST.OROGENY
const QUIET_SALT = 0x5ed1
const PUSHED = new Set<number>([O.HIMALAYAN, O.INTRAPLATE])

function raise({ space, crust, land, heightKm }: LaySedimentParams): void {
	const smooth = SPREAD.neighbourAverage({
		mesh: space.mesh,
		field: heightKm,
		include: land,
		passes: C.smoothPasses,
	})
	const cells: number[] = []
	for (let c = 0; c < crust.numCells; c++) if (land[c]) cells.push(c)
	cells.sort((a, b) => smooth[a] - smooth[b])
	const steps = C.lowGroundKm.length - 1
	cells.forEach((c, i) => {
		const at = (steps * i) / cells.length
		const step = Math.floor(at)
		crust.baseKm[c] = MATH.within({
			range: [C.lowGroundKm[step], C.lowGroundKm[step + 1]],
			at: at - step,
		})
		const belt = crust.oroType[c] !== O.NONE
		crust.upliftKm[c] = Math.max(
			0,
			heightKm[c] - (belt ? C.beltFromKm : C.plainFromKm),
		)
		if (belt)
			crust.thickKm[c] = MATH.clamp({
				value: C.rootPerKm * (heightKm[c] - C.rootFromKm),
				lo: 0,
				hi: C.rootMaxKm,
			})
	})
}

function edgeBelts({ space, crust, land, settings }: LaySedimentParams): void {
	if (settings.forelandKm === 0) return
	const { adjOffset, adjList } = space.mesh
	for (let c = 0; c < crust.numCells; c++) {
		if (!land[c] || crust.oroType[c] === O.NONE) continue
		for (let k = adjOffset[c]; k < adjOffset[c + 1]; k++)
			if (land[adjList[k]] && crust.oroType[adjList[k]] === O.NONE)
				crust.beltU[c] = 1
	}
}

function quietBelts({
	space,
	crust,
	seed,
	land,
	settings: { quietMyr },
}: LaySedimentParams): void {
	if (quietMyr === 0) return
	const belts = SIM_MESH.components({
		space,
		isMember: (c) => land[c] === 1 && PUSHED.has(crust.oroType[c]),
	})
	belts.cells.forEach((cells, channel) => {
		const at = HASH.unit({ seed, channel, salt: QUIET_SALT })
		const quiet = quietMyr * Math.max(0, (at - C.liveShare) / (1 - C.liveShare))
		for (const c of cells) {
			crust.oroLast[c] = -quiet
			crust.oroStart[c] = Math.min(crust.oroStart[c], -quiet - C.buildMyr)
		}
	})
}

function craterFill({
	space,
	sample,
	crust,
	craters,
	settings,
}: FillCratersParams): Float32Array {
	const sinkKm = new Float32Array(crust.numCells)
	if (settings.craterFillKm === 0) return sinkKm
	const { r_xyz } = space.mesh
	for (const { region, diameterKm } of craters) {
		const centre = VEC3.at({ xyz: r_xyz, cell: sample.cellOfRegion[region] })
		const floorCos = Math.cos((C.craterFloor * diameterKm) / space.radiusKm)
		for (let c = 0; c < crust.numCells; c++)
			if (
				crust.volcType[c] !== CRUST.VOLCANIC.LIP &&
				VEC3.dot({ a: centre, b: VEC3.at({ xyz: r_xyz, cell: c }) }) > floorCos
			)
				sinkKm[c] = settings.craterFillKm
	}
	return sinkKm
}

function lay(params: LaySedimentParams): GeologicRecord {
	const { space, crust, seed, land, settings } = params
	raise(params)
	edgeBelts(params)
	quietBelts(params)
	const exhumKm = crust.exhumKm.slice()
	const unroofKm = crust.unroofKm.slice()
	const record = GEOLOGIC_RECORD.build({
		space,
		crust,
		seed,
		land,
		settings,
		sinkKm: craterFill(params),
	})
	crust.exhumKm.set(exhumKm)
	crust.unroofKm.set(unroofKm)
	for (let c = 0; c < crust.numCells; c++) {
		if (
			crust.volcType[c] === CRUST.VOLCANIC.NONE ||
			crust.volcAt[c] <= -C.freshLavaMyr
		)
			continue
		crust.coverKm[c] = 0
		crust.coverMaxKm[c] = 0
	}
	return record
}

export const LID_SEDIMENT = { lay }
