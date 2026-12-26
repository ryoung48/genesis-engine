import type {
	BuildDistributedCrustParams,
	RecordDistributedCrustParams,
} from "@/model/geography/distributed/crust/types"
import { DISTRIBUTED_CONFIG } from "@/model/geography/distributed/distributed-config"
import { LID_RECORD } from "@/model/geography/lid/crust-record"
import { SWELLS } from "@/model/geography/lid/swells"
import { CRUST } from "@/model/geography/tectonics/crust"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { GeologicRecord } from "@/model/geography/tectonics/geologic-record/types"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { MATH } from "@/model/shared/math/core"

const C = DISTRIBUTED_CONFIG.crust
const LAVA_SALT = 0xd601

function build({
	space,
	seed,
	sample,
	ground,
}: BuildDistributedCrustParams): CrustRaster {
	const n = space.mesh.numRegions
	const crust = CRUST.create(n)
	const lava = SWELLS.waves({
		mesh: space.mesh,
		seed: (seed ^ LAVA_SALT) >>> 0,
	})
	const { inlandKm, heightKm, liftKm, arcKm, swellKm, stretched } = ground
	for (let c = 0; c < n; c++) {
		const r = sample.regionOfCell[c]
		crust.plate[c] = -1
		crust.formedAt[c] = -C.lavaMyr
		if (heightKm[r] <= 0) {
			crust.type[c] = CRUST.TYPE.OCEAN
			continue
		}
		if (arcKm[r] > 0) {
			crust.type[c] = CRUST.TYPE.ARC
			crust.formedAt[c] = -C.arcMyr
			crust.oroType[c] = CRUST.OROGENY.ARC
			crust.oroStart[c] = -C.arcMyr
			continue
		}
		crust.type[c] = CRUST.TYPE.CONTINENT
		if (swellKm[r] > 0) {
			crust.formedAt[c] = -C.freshMyr
			crust.volcType[c] = CRUST.VOLCANIC.TRACK
			crust.volcAt[c] = -C.freshMyr
			crust.volcKm[c] = C.lavaKm
			continue
		}
		const range = ground.ranges[ground.rangeOf[r]]
		if (range && liftKm[r] > C.rangeFromKm) {
			const height = MATH.clamp01(liftKm[r] / C.highKm)
			crust.oroType[c] = range.coastal
				? CRUST.OROGENY.ANDEAN
				: CRUST.OROGENY.HIMALAYAN
			crust.oroStart[c] = -C.rangeMyr
			crust.beltReach[c] = Math.max(1, range.widthKm[r])
			crust.beltU[c] = MATH.clamp01(range.distKm[r] / crust.beltReach[c])
			crust.exhumKm[c] = MATH.within({ range: C.exhumKm, at: height })
			crust.unroofKm[c] = crust.exhumKm[c]
			if (!range.coastal && height > C.sutureFrom)
				crust.flags[c] |= CRUST.FLAG.SUTURE
			continue
		}
		if (
			stretched[r] ||
			lava({ r: c, km: C.lavaPlainKm, octaves: 3 }) > C.lavaPlainFrom
		)
			continue
		crust.type[c] = CRUST.TYPE.CRATON
		crust.formedAt[c] = -C.keelMyr
		crust.coverKm[c] =
			C.apronKm * (1 - MATH.clamp01(inlandKm[r] / C.apronReachKm))
	}
	const keels = SIM_MESH.components({
		space,
		isMember: (cell) => crust.type[cell] === CRUST.TYPE.CRATON,
	})
	for (let c = 0; c < n; c++) crust.terrane[c] = keels.label[c] + 1
	return crust
}

function record({ crust, land }: RecordDistributedCrustParams): GeologicRecord {
	return LID_RECORD.build({
		crust,
		land,
		cratonFlags: 0,
		cratonExhumKm: C.keelExhumKm,
		lavaMyr: C.lavaMyr,
		lavaKm: C.lavaKm,
	})
}

export const DISTRIBUTED_CRUST = { build, record }
