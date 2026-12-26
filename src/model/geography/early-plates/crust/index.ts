import { DISTRIBUTED_CRUST } from "@/model/geography/distributed/crust"
import type {
	BeltSpan,
	BuildEarlyCrustParams,
	DateBeltsParams,
} from "@/model/geography/early-plates/crust/types"
import { EARLY_CONFIG } from "@/model/geography/early-plates/early-config"
import { CRUST } from "@/model/geography/tectonics/crust"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import { MATH } from "@/model/shared/math/core"
import { HASH } from "@/model/shared/random/hash"

const C = EARLY_CONFIG.crust
const SPAN_SALT = 0xe901

function spans({
	seed,
	ground: { ranges, collisions },
}: DateBeltsParams): BeltSpan[] {
	const joined = new Set(collisions.map(({ track }) => track))
	return ranges.map(({ coastal, strand }, channel) => {
		const at = HASH.unit({ seed, channel, salt: SPAN_SALT })
		if (coastal)
			return {
				startMyr: MATH.within({ range: C.belt.startMyr, at }),
				lastMyr: 0,
			}
		if (joined.has(strand.track))
			return {
				startMyr: MATH.within({ range: C.seam.startMyr, at }),
				lastMyr: 0,
			}
		const round = C.rounds[Math.floor(at * C.rounds.length)]
		return { startMyr: round[0], lastMyr: round[1] }
	})
}

function build({
	space,
	seed,
	sample,
	ground,
}: BuildEarlyCrustParams): CrustRaster {
	const crust = DISTRIBUTED_CRUST.build({
		space,
		seed,
		sample,
		ground,
		shape: C,
	})
	const dates = spans({ seed, ground })
	for (let c = 0; c < crust.numCells; c++) {
		if (crust.type[c] === CRUST.TYPE.OCEAN) continue
		const r = sample.regionOfCell[c]
		const lift = Math.max(0, ground.liftKm[r])
		crust.upliftKm[c] = lift
		crust.baseKm[c] = Math.max(0, ground.heightKm[r] - lift)
		crust.thickKm[c] = C.thickPerLift * lift
		if (crust.oroType[c] === CRUST.OROGENY.ARC) crust.arcMyr[c] = C.arcMyr
		const span = dates[ground.rangeOf[r]]
		if (
			!span ||
			(crust.oroType[c] !== CRUST.OROGENY.ANDEAN &&
				crust.oroType[c] !== CRUST.OROGENY.HIMALAYAN)
		)
			continue
		crust.oroStart[c] = -span.startMyr
		crust.oroLast[c] = -span.lastMyr
		if (crust.oroType[c] === CRUST.OROGENY.ANDEAN)
			crust.arcMyr[c] = span.startMyr
	}
	return crust
}

export const EARLY_CRUST = { build }
