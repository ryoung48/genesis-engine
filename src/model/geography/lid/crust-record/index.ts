import type { RecordLidCrustParams } from "@/model/geography/lid/crust-record/types"
import { LID_SEDIMENT } from "@/model/geography/lid/sediment"
import { CRUST } from "@/model/geography/tectonics/crust"
import type { GeologicRecord } from "@/model/geography/tectonics/geologic-record/types"

function build({
	cratonFlags,
	cratonExhumKm,
	lavaMyr,
	lavaKm,
	...sediment
}: RecordLidCrustParams): GeologicRecord {
	const { crust, land } = sediment
	for (let c = 0; c < crust.numCells; c++) {
		if (!land[c]) continue
		if (crust.type[c] === CRUST.TYPE.CRATON) {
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
		crust.volcType[c] = CRUST.VOLCANIC.TRACK
		crust.volcAt[c] = -lavaMyr
		crust.volcKm[c] = lavaKm
	}
	return LID_SEDIMENT.lay(sediment)
}

export const LID_RECORD = { build }
