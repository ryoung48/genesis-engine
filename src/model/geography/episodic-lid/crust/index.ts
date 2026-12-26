import type {
	BuildEpisodicCrustParams,
	RecordEpisodicCrustParams,
} from "@/model/geography/episodic-lid/crust/types"
import { EPISODIC_CONFIG } from "@/model/geography/episodic-lid/episodic-config"
import { LID_RECORD } from "@/model/geography/lid/crust-record"
import { SWELLS } from "@/model/geography/lid/swells"
import { CRUST } from "@/model/geography/tectonics/crust"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { GeologicRecord } from "@/model/geography/tectonics/geologic-record/types"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { MATH } from "@/model/shared/math/core"

const C = EPISODIC_CONFIG.crust
const LAVA_SALT = 0x7e81

function build({
	space,
	seed,
	sample,
	ground,
}: BuildEpisodicCrustParams): CrustRaster {
	const n = space.mesh.numRegions
	const crust = CRUST.create(n)
	const lava = SWELLS.waves({
		mesh: space.mesh,
		seed: (seed ^ LAVA_SALT) >>> 0,
	})
	const { inlandKm, liftKm, foldOf, folds, sutures, margins, marginOf } = ground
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
		const margin = margins[marginOf[r]]
		if (margin) {
			const { shore, alongKm, acrossKm, insetKm } = margin
			const ashore =
				shore !== null && alongKm[r] >= shore.fromKm && alongKm[r] <= shore.toKm
			crust.type[c] = ashore ? CRUST.TYPE.CONTINENT : CRUST.TYPE.ARC
			crust.oroType[c] = ashore ? CRUST.OROGENY.ANDEAN : CRUST.OROGENY.ARC
			crust.oroStart[c] = ashore ? -C.marginMyr : -C.arcMyr
			crust.formedAt[c] = ashore ? -C.lavaMyr : -C.arcMyr
			crust.beltReach[c] = C.marginReachKm
			crust.beltU[c] = MATH.clamp01((acrossKm[r] - insetKm) / C.marginReachKm)
			crust.exhumKm[c] = MATH.within({
				range: C.marginExhumKm,
				at: MATH.clamp01(liftKm[r] / 2.5),
			})
			crust.unroofKm[c] = crust.exhumKm[c]
			continue
		}
		const fold = folds[foldOf[r]]
		if (fold && liftKm[r] > C.raisedFromKm) {
			if (foldOf[r] >= sutures) {
				crust.volcType[c] = CRUST.VOLCANIC.TRACK
				crust.volcAt[c] = -C.freshMyr
				crust.volcKm[c] = C.lavaKm
				continue
			}
			const height = liftKm[r] / fold.peakKm
			crust.oroType[c] = CRUST.OROGENY.HIMALAYAN
			crust.oroStart[c] = -C.sutureMyr
			crust.beltReach[c] = fold.halfKm
			crust.exhumKm[c] = C.sutureExhumKm * MATH.clamp01(height)
			crust.unroofKm[c] = crust.exhumKm[c]
			if (height > C.sutureLineFrom) crust.flags[c] |= CRUST.FLAG.SUTURE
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

function record({ crust, land }: RecordEpisodicCrustParams): GeologicRecord {
	return LID_RECORD.build({
		crust,
		land,
		cratonFlags: 0,
		cratonExhumKm: C.keelExhumKm,
		lavaMyr: C.lavaMyr,
		lavaKm: C.lavaKm,
	})
}

export const EPISODIC_CRUST = { build, record }
