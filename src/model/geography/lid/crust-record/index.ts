import type { RecordLidCrustParams } from "@/model/geography/lid/crust-record/types"
import { CRUST } from "@/model/geography/tectonics/crust"
import type { GeologicRecord } from "@/model/geography/tectonics/geologic-record/types"

function build({
	crust,
	land,
	cratonFlags,
	cratonExhumKm,
	lavaMyr,
	lavaKm,
}: RecordLidCrustParams): GeologicRecord {
	const n = crust.numCells
	const shares = { land: 0, craton: 0, lava: 0 }
	for (let c = 0; c < n; c++) {
		if (!land[c]) continue
		shares.land++
		if (crust.type[c] === CRUST.TYPE.CRATON) {
			shares.craton++
			crust.geoFlags[c] |= cratonFlags
			crust.exhumKm[c] = cratonExhumKm
			crust.unroofKm[c] = cratonExhumKm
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
		crust.volcAt[c] = -lavaMyr
		crust.volcKm[c] = lavaKm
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

export const LID_RECORD = { build }
