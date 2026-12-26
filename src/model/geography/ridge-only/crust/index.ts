import { LID_RECORD } from "@/model/geography/lid/crust-record"
import type { BuildRidgeOnlyCrustParams } from "@/model/geography/ridge-only/crust/types"
import { RIDGE_ONLY_CONFIG } from "@/model/geography/ridge-only/ridge-only-config"
import { CRUST } from "@/model/geography/tectonics/crust"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type {
	GeologicRecord,
	RecordGeologyParams,
} from "@/model/geography/tectonics/geologic-record/types"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { MATH } from "@/model/shared/math/core"

const C = RIDGE_ONLY_CONFIG.crust
const F = RIDGE_ONLY_CONFIG.folds

function build({
	space,
	sample,
	ground: { inlandKm, heightKm, liftKm, foldShare },
}: BuildRidgeOnlyCrustParams): CrustRaster {
	const n = space.mesh.numRegions
	const crust = CRUST.create(n)
	for (let c = 0; c < n; c++) {
		const r = sample.regionOfCell[c]
		crust.plate[c] = -1
		crust.formedAt[c] = -C.freshMyr
		if (heightKm[r] <= 0) {
			crust.type[c] = CRUST.TYPE.OCEAN
			continue
		}
		crust.type[c] = CRUST.TYPE.CONTINENT
		if (inlandKm[r] <= 0) {
			crust.volcType[c] = CRUST.VOLCANIC.TRACK
			crust.volcAt[c] = -C.freshMyr
			crust.volcKm[c] = C.lavaKm
			continue
		}
		const lift = Math.max(0, liftKm[r])
		crust.formedAt[c] = -C.keelMyr
		const folded = foldShare[r] > F.leastShare
		if (folded || lift > C.plateauFromKm) {
			crust.oroType[c] = CRUST.OROGENY.HIMALAYAN
			crust.oroStart[c] = -(folded ? C.foldMyr : C.plateauMyr)
			crust.oroLast[c] = -(folded ? 0 : C.plateauLastMyr)
			crust.beltReach[c] = folded ? C.foldReachKm : C.plateauReachKm
			crust.beltU[c] = folded
				? 1 - MATH.clamp01(foldShare[r])
				: 1 - MATH.clamp01(lift / C.highKm)
			crust.exhumKm[c] = MATH.within({
				range: folded ? C.foldExhumKm : C.plateauExhumKm,
				at: MATH.clamp01(lift / C.highKm),
			})
			crust.unroofKm[c] = crust.exhumKm[c]
			continue
		}
		crust.type[c] = CRUST.TYPE.CRATON
	}
	const keels = SIM_MESH.components({
		space,
		isMember: (cell) => crust.type[cell] === CRUST.TYPE.CRATON,
	})
	for (let c = 0; c < n; c++) crust.terrane[c] = keels.label[c] + 1
	return crust
}

function record(world: RecordGeologyParams): GeologicRecord {
	return LID_RECORD.build({
		...world,
		settings: RIDGE_ONLY_CONFIG.sediment,
		cratonFlags: 0,
		cratonExhumKm: C.keelExhumKm,
		lavaMyr: C.freshMyr,
		lavaKm: C.lavaKm,
	})
}

export const RIDGE_ONLY_CRUST = { build, record }
