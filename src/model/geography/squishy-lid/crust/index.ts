import { LID_RECORD } from "@/model/geography/lid/crust-record"
import { SWELLS } from "@/model/geography/lid/swells"
import type {
	BuildSquishyCrustParams,
	RecordSquishyCrustParams,
} from "@/model/geography/squishy-lid/crust/types"
import { SQUISHY_CONFIG } from "@/model/geography/squishy-lid/squishy-config"
import { CRUST } from "@/model/geography/tectonics/crust"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { GeologicRecord } from "@/model/geography/tectonics/geologic-record/types"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { MATH } from "@/model/shared/math/core"

const C = SQUISHY_CONFIG.crust
const FOLD = SQUISHY_CONFIG.fold
const LAVA_SALT = 0x5b51

function build({
	space,
	seed,
	sample,
	ground,
}: BuildSquishyCrustParams): CrustRaster {
	const n = space.mesh.numRegions
	const crust = CRUST.create(n)
	const lava = SWELLS.waves({
		mesh: space.mesh,
		seed: (seed ^ LAVA_SALT) >>> 0,
	})
	const { inlandKm, liftKm, foldOf, folds, rifts } = ground
	for (let c = 0; c < n; c++) {
		const r = sample.regionOfCell[c]
		const inland = inlandKm[r]
		crust.plate[c] = -1
		crust.formedAt[c] = -C.lavaMyr
		if (inland <= 0) {
			crust.type[c] = CRUST.TYPE.OCEAN
			continue
		}
		crust.type[c] = CRUST.TYPE.CONTINENT
		const high = liftKm[r] > FOLD.highlandFromKm
		if (high && foldOf[r] >= 0 && folds[foldOf[r]].plateau) {
			crust.oroType[c] = CRUST.OROGENY.INTRAPLATE
			crust.oroStart[c] = -C.plateauMyr
			crust.beltReach[c] = folds[foldOf[r]].halfKm
			crust.exhumKm[c] =
				C.plateauExhumKm * MATH.clamp01(liftKm[r] / folds[foldOf[r]].peakKm)
			crust.unroofKm[c] = crust.exhumKm[c]
			continue
		}
		if (high) {
			crust.volcType[c] = CRUST.VOLCANIC.TRACK
			crust.volcAt[c] = -C.freshMyr
			crust.volcKm[c] = C.lavaKm
			continue
		}
		const rifted = rifts.some(
			({ track, alongKm, acrossKm }) =>
				Math.abs(acrossKm[r]) < C.riftReachKm &&
				alongKm[r] >= 0 &&
				alongKm[r] <= track.lengthKm,
		)
		if (rifted) {
			crust.oroType[c] = CRUST.OROGENY.RIFT
			crust.oroStart[c] = -C.riftMyr
			crust.beltReach[c] = C.riftReachKm
			crust.flags[c] |= CRUST.FLAG.RIFT_MARGIN
			crust.riftAt[c] = -C.riftMyr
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

function record({ crust, land }: RecordSquishyCrustParams): GeologicRecord {
	return LID_RECORD.build({
		crust,
		land,
		cratonFlags: 0,
		cratonExhumKm: C.keelExhumKm,
		lavaMyr: C.lavaMyr,
		lavaKm: C.lavaKm,
	})
}

export const SQUISHY_CRUST = { build, record }
