import type {
	BuildDripCrustParams,
	RecordDripCrustParams,
} from "@/model/geography/drip-plume/crust/types"
import { DRIP_PLUME_CONFIG } from "@/model/geography/drip-plume/drip-plume-config"
import { LID_RECORD } from "@/model/geography/lid/crust-record"
import { SWELLS } from "@/model/geography/lid/swells"
import { CRUST } from "@/model/geography/tectonics/crust"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { GeologicRecord } from "@/model/geography/tectonics/geologic-record/types"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { MATH } from "@/model/shared/math/core"

const C = DRIP_PLUME_CONFIG.crust
const LAVA_SALT = 0x3d31

function build({
	space,
	seed,
	sample,
	uplands,
}: BuildDripCrustParams): CrustRaster {
	const n = space.mesh.numRegions
	const crust = CRUST.create(n)
	const lava = SWELLS.waves({
		mesh: space.mesh,
		seed: (seed ^ LAVA_SALT) >>> 0,
	})
	const { inlandKm, liftKm, domeOf, domes } = uplands
	for (let c = 0; c < n; c++) {
		const r = sample.regionOfCell[c]
		const inland = inlandKm[r]
		crust.plate[c] = -1
		crust.formedAt[c] = -C.lavaMyr
		if (inland <= 0) {
			crust.type[c] = CRUST.TYPE.OCEAN
			continue
		}
		const dome = domeOf[r]
		const fed =
			dome >= 0 &&
			(domes[dome].island || liftKm[r] > DRIP_PLUME_CONFIG.domes.highlandFromKm)
		if (fed) {
			crust.type[c] = CRUST.TYPE.CONTINENT
			crust.volcType[c] = CRUST.VOLCANIC.TRACK
			crust.volcAt[c] = -C.plumeMyr
			crust.volcKm[c] = C.lavaKm
			crust.volcSource[c] = dome + 1
			continue
		}
		const plain =
			lava({ r: c, km: C.lavaPlainKm, octaves: 3 }) > C.lavaPlainFrom
		crust.type[c] = plain ? CRUST.TYPE.CONTINENT : CRUST.TYPE.CRATON
		if (plain) continue
		crust.formedAt[c] = -C.keelMyr
		crust.coverKm[c] = C.apronKm * (1 - MATH.clamp01(inland / C.apronReachKm))
	}
	const keels = SIM_MESH.components({
		space,
		isMember: (cell) => crust.type[cell] === CRUST.TYPE.CRATON,
	})
	for (let c = 0; c < n; c++) crust.terrane[c] = keels.label[c] + 1
	return crust
}

function record({ crust, land }: RecordDripCrustParams): GeologicRecord {
	return LID_RECORD.build({
		crust,
		land,
		cratonFlags: 0,
		cratonExhumKm: C.keelExhumKm,
		lavaMyr: C.lavaMyr,
		lavaKm: C.lavaKm,
	})
}

export const DRIP_PLUME_CRUST = { build, record }
