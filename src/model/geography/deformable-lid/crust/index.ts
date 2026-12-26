import type { BuildDeformableCrustParams } from "@/model/geography/deformable-lid/crust/types"
import { DEFORMABLE_CONFIG } from "@/model/geography/deformable-lid/deformable-config"
import { LID_RECORD } from "@/model/geography/lid/crust-record"
import { SWELLS } from "@/model/geography/lid/swells"
import { CRUST } from "@/model/geography/tectonics/crust"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type {
	GeologicRecord,
	RecordGeologyParams,
} from "@/model/geography/tectonics/geologic-record/types"
import { MATH } from "@/model/shared/math/core"

const C = DEFORMABLE_CONFIG.crust
const LAVA_SALT = 0x6d51

function build({
	space,
	seed,
	sample,
	ground,
}: BuildDeformableCrustParams): CrustRaster {
	const n = space.mesh.numRegions
	const crust = CRUST.create(n)
	const lava = SWELLS.waves({
		mesh: space.mesh,
		seed: (seed ^ LAVA_SALT) >>> 0,
	})
	for (let c = 0; c < n; c++) {
		const r = sample.regionOfCell[c]
		crust.plate[c] = -1
		crust.formedAt[c] = -C.renewedMyr
		if (ground.heightKm[r] <= 0) {
			crust.type[c] = CRUST.TYPE.OCEAN
			continue
		}
		crust.type[c] = CRUST.TYPE.CONTINENT
		const folded =
			ground.inlandKm[r] > 0 &&
			(ground.crest[r] > C.foldedFromCrest ||
				lava({ r: c, km: C.lavaPlainKm, octaves: 3 }) < C.lavaPlainFrom)
		if (!folded) continue
		crust.oroType[c] = CRUST.OROGENY.INTRAPLATE
		crust.oroStart[c] = -C.foldMyr
		crust.beltReach[c] = C.foldReachKm
		crust.exhumKm[c] = MATH.within({
			range: C.foldExhumKm,
			at: ground.crest[r],
		})
		crust.unroofKm[c] = crust.exhumKm[c]
	}
	return crust
}

function record(world: RecordGeologyParams): GeologicRecord {
	return LID_RECORD.build({
		...world,
		settings: DEFORMABLE_CONFIG.sediment,
		cratonFlags: 0,
		cratonExhumKm: 0,
		lavaMyr: C.renewedMyr,
		lavaKm: C.lavaKm,
	})
}

export const DEFORMABLE_CRUST = { build, record }
