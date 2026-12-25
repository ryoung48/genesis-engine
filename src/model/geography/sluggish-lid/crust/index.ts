import { LID_RECORD } from "@/model/geography/lid/crust-record"
import { SWELLS } from "@/model/geography/lid/swells"
import type {
	BuildSluggishCrustParams,
	RecordSluggishCrustParams,
} from "@/model/geography/sluggish-lid/crust/types"
import { SLUGGISH_CONFIG } from "@/model/geography/sluggish-lid/sluggish-config"
import { CRUST } from "@/model/geography/tectonics/crust"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { GeologicRecord } from "@/model/geography/tectonics/geologic-record/types"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { MATH } from "@/model/shared/math/core"

const C = SLUGGISH_CONFIG.crust
const LAVA_SALT = 0x8f71

function build({
	space,
	seed,
	sample,
	ground,
}: BuildSluggishCrustParams): CrustRaster {
	const n = space.mesh.numRegions
	const crust = CRUST.create(n)
	const lava = SWELLS.waves({
		mesh: space.mesh,
		seed: (seed ^ LAVA_SALT) >>> 0,
	})
	const { inlandKm, heightKm, liftKm, beltOf, belts, arcKm } = ground
	for (let c = 0; c < n; c++) {
		const r = sample.regionOfCell[c]
		crust.plate[c] = -1
		crust.formedAt[c] = -C.lavaMyr
		if (heightKm[r] <= 0) {
			crust.type[c] = CRUST.TYPE.OCEAN
			continue
		}
		const inland = inlandKm[r]
		if (inland <= 0) {
			const arc = arcKm[r] > 0
			crust.type[c] = arc ? CRUST.TYPE.ARC : CRUST.TYPE.CONTINENT
			crust.formedAt[c] = arc ? -C.arcMyr : -C.freshMyr
			if (arc) {
				crust.oroType[c] = CRUST.OROGENY.ARC
				crust.oroStart[c] = -C.arcMyr
				continue
			}
			crust.volcType[c] = CRUST.VOLCANIC.TRACK
			crust.volcAt[c] = -C.freshMyr
			crust.volcKm[c] = C.lavaKm
			continue
		}
		crust.type[c] = CRUST.TYPE.CONTINENT
		const belt = belts[beltOf[r]]
		if (belt && liftKm[r] > C.beltFrom) {
			const height = MATH.clamp01(liftKm[r] / 2.2)
			crust.oroType[c] = CRUST.OROGENY.HIMALAYAN
			crust.oroStart[c] = -C.beltMyr
			crust.beltReach[c] = belt.halfKm
			crust.beltU[c] = MATH.clamp01(Math.abs(belt.acrossKm[r]) / belt.halfKm)
			crust.exhumKm[c] = MATH.within({ range: C.beltExhumKm, at: height })
			crust.unroofKm[c] = crust.exhumKm[c]
			if (height > C.sutureFrom) crust.flags[c] |= CRUST.FLAG.SUTURE
			continue
		}
		if (lava({ r: c, km: C.lavaPlainKm, octaves: 3 }) > C.lavaPlainFrom)
			continue
		crust.type[c] = CRUST.TYPE.CRATON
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

function record({ crust, land }: RecordSluggishCrustParams): GeologicRecord {
	return LID_RECORD.build({
		crust,
		land,
		cratonFlags: 0,
		cratonExhumKm: C.keelExhumKm,
		lavaMyr: C.lavaMyr,
		lavaKm: C.lavaKm,
	})
}

export const SLUGGISH_CRUST = { build, record }
