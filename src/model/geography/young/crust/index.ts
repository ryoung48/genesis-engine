import { CRUST } from "@/model/geography/tectonics/crust"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { GeologicRecord } from "@/model/geography/tectonics/geologic-record/types"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { WORLD_SAMPLE } from "@/model/geography/tectonics/world-sample"
import type {
	BuildYoungCrustParams,
	CalmPlumesParams,
	RecordYoungCrustParams,
} from "@/model/geography/young/crust/types"
import { YOUNG_CONFIG } from "@/model/geography/young/young-config"
import { VEC3 } from "@/model/shared/math/vec3"

const C = YOUNG_CONFIG.crust
const LAVA_FLOOR = 0.9

function build({
	space,
	sample,
	inlandKm,
	belt,
	basins,
	craters,
}: BuildYoungCrustParams): CrustRaster {
	const n = space.mesh.numRegions
	const crust = CRUST.create(n)
	const inland = WORLD_SAMPLE.gather({ sample, field: inlandKm })
	const rift = WORLD_SAMPLE.gather({ sample, field: belt.within })
	const across = WORLD_SAMPLE.gather({ sample, field: belt.acrossKm })
	for (let c = 0; c < n; c++) {
		if (inland[c] <= 0) {
			crust.type[c] = CRUST.TYPE.OCEAN
			crust.formedAt[c] = -C.lowlandMyr
			continue
		}
		const high = inland[c] > C.highlandFromKm
		crust.type[c] = high ? CRUST.TYPE.CRATON : CRUST.TYPE.CONTINENT
		crust.formedAt[c] = high ? -C.highlandMyr : -C.lowlandMyr
		if (rift[c] < YOUNG_CONFIG.rift.crustShare) continue
		crust.type[c] = CRUST.TYPE.CONTINENT
		crust.oroType[c] = CRUST.OROGENY.RIFT
		crust.oroStart[c] = -C.riftMyr
		crust.beltReach[c] = YOUNG_CONFIG.rift.halfWidthKm
		crust.beltU[c] = Math.min(
			1,
			Math.abs(across[c]) / YOUNG_CONFIG.rift.halfWidthKm,
		)
		crust.flags[c] |= CRUST.FLAG.RIFT_MARGIN
		crust.riftAt[c] = -C.riftMyr
	}
	const highlands = SIM_MESH.components({
		space,
		isMember: (cell) => crust.type[cell] === CRUST.TYPE.CRATON,
	})
	for (let c = 0; c < n; c++) crust.terrane[c] = highlands.label[c] + 1
	const flooded = [
		...basins,
		...craters.filter(
			({ diameterKm }) => diameterKm > YOUNG_CONFIG.craters.ringFromKm,
		),
	]
	for (const { region, diameterKm } of flooded) {
		const centre = sample.cellOfRegion[region]
		const from = VEC3.at({ xyz: space.mesh.r_xyz, cell: centre })
		const reachRad =
			(LAVA_FLOOR * 0.5 * diameterKm) / YOUNG_CONFIG.referenceRadiusKm
		const reachCos = Math.cos(reachRad)
		for (let c = 0; c < n; c++) {
			const at = VEC3.at({ xyz: space.mesh.r_xyz, cell: c })
			if (VEC3.dot({ a: from, b: at }) < reachCos) continue
			crust.volcType[c] = CRUST.VOLCANIC.LIP
			crust.volcAt[c] = -C.lavaMyr
			crust.volcKm[c] = C.lavaKm
			crust.flags[c] |= CRUST.FLAG.LIP
		}
	}
	return crust
}

function calmPlumes({ crust }: CalmPlumesParams): void {
	for (let c = 0; c < crust.numCells; c++) {
		if (crust.volcType[c] !== CRUST.VOLCANIC.LIP || !crust.volcSource[c])
			continue
		crust.volcKm[c] = C.plumeLavaKm
		crust.volcWornKm[c] = 0
	}
}

function record({ crust, land }: RecordYoungCrustParams): GeologicRecord {
	const n = crust.numCells
	const shares = { land: 0, highland: 0, lava: 0 }
	for (let c = 0; c < n; c++) {
		if (!land[c]) continue
		shares.land++
		if (crust.type[c] === CRUST.TYPE.CRATON) {
			shares.highland++
			crust.geoFlags[c] |= CRUST.GEO.ANORTHOSITE
			crust.exhumKm[c] = C.exhumKm
			crust.unroofKm[c] = C.exhumKm
			continue
		}
		if (crust.type[c] === CRUST.TYPE.OCEAN) crust.type[c] = CRUST.TYPE.CONTINENT
		if (
			crust.volcType[c] !== CRUST.VOLCANIC.NONE ||
			crust.oroType[c] !== CRUST.OROGENY.NONE
		)
			continue
		shares.lava++
		crust.volcType[c] = CRUST.VOLCANIC.TRACK
		crust.volcAt[c] = -C.lowlandMyr
		crust.volcKm[c] = C.lavaKm
	}
	return {
		oldLip: {
			age: new Float32Array(n),
			worn: new Float32Array(n),
			cells: 0,
			provinces: 0,
		},
		shares,
	}
}

export const YOUNG_CRUST = { build, calmPlumes, record }
