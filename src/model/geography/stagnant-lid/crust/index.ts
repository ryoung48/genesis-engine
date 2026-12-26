import { LID_RECORD } from "@/model/geography/lid/crust-record"
import { SWELLS } from "@/model/geography/lid/swells"
import type {
	BuildStagnantCrustParams,
	RecordStagnantCrustParams,
} from "@/model/geography/stagnant-lid/crust/types"
import { STAGNANT_CONFIG } from "@/model/geography/stagnant-lid/stagnant-config"
import { CRUST } from "@/model/geography/tectonics/crust"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { GeologicRecord } from "@/model/geography/tectonics/geologic-record/types"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"

const C = STAGNANT_CONFIG.crust
const LAVA_SALT = 0x4c31

function build({
	space,
	seed,
	sample,
	ground,
	cracks,
}: BuildStagnantCrustParams): CrustRaster {
	const n = space.mesh.numRegions
	const crust = CRUST.create(n)
	const lava = SWELLS.waves({
		mesh: space.mesh,
		seed: (seed ^ LAVA_SALT) >>> 0,
	})
	for (let c = 0; c < n; c++) {
		const r = sample.regionOfCell[c]
		crust.plate[c] = -1
		crust.formedAt[c] = -C.plainMyr
		if (ground.inlandKm[r] <= 0) {
			crust.type[c] = CRUST.TYPE.OCEAN
			continue
		}
		if (ground.liftKm[r] > STAGNANT_CONFIG.bulges.highlandFromKm) {
			crust.type[c] = CRUST.TYPE.CONTINENT
			crust.volcType[c] = CRUST.VOLCANIC.TRACK
			crust.volcAt[c] = -C.bulgeMyr
			crust.volcKm[c] = C.lavaKm
			continue
		}
		const upland = ground.uplandEdge[r] > 0
		if (
			!upland &&
			lava({ r: c, km: C.lavaPlainKm, octaves: 3 }) > C.lavaPlainFrom
		) {
			crust.type[c] = CRUST.TYPE.CONTINENT
			continue
		}
		crust.type[c] = CRUST.TYPE.CRATON
		crust.formedAt[c] = -C.keelMyr
		if (!upland) crust.coverKm[c] = C.coverKm
	}
	const keels = SIM_MESH.components({
		space,
		isMember: (cell) => crust.type[cell] === CRUST.TYPE.CRATON,
	})
	for (let c = 0; c < n; c++) crust.terrane[c] = keels.label[c] + 1
	for (const { at, kind } of cracks) {
		if (kind !== "rift") continue
		const cell = space.nearest({ x: at[0], y: at[1], z: at[2] })
		crust.flags[cell] |= CRUST.FLAG.FAILED_RIFT
		crust.riftAt[cell] = -C.riftMyr
	}
	return crust
}

function record({ crust, land }: RecordStagnantCrustParams): GeologicRecord {
	return LID_RECORD.build({
		crust,
		land,
		cratonFlags: 0,
		cratonExhumKm: C.keelExhumKm,
		lavaMyr: C.plainMyr,
		lavaKm: C.lavaKm,
	})
}

export const STAGNANT_CRUST = { build, record }
