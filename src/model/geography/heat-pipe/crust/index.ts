import type { BuildHeatPipeCrustParams } from "@/model/geography/heat-pipe/crust/types"
import { HEAT_PIPE_CONFIG } from "@/model/geography/heat-pipe/heat-pipe-config"
import { LID_RECORD } from "@/model/geography/lid/crust-record"
import { SWELLS } from "@/model/geography/lid/swells"
import { CRUST } from "@/model/geography/tectonics/crust"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type {
	GeologicRecord,
	RecordGeologyParams,
} from "@/model/geography/tectonics/geologic-record/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"

const C = HEAT_PIPE_CONFIG.crust
const ASH_SALT = 0xf601

function build({
	space,
	seed,
	sample,
	ground,
}: BuildHeatPipeCrustParams): CrustRaster {
	const n = space.mesh.numRegions
	const crust = CRUST.create(n)
	const wind = SWELLS.waves({ mesh: space.mesh, seed: (seed ^ ASH_SALT) >>> 0 })
	const { heightKm, ridgeKm, domeOf, lava, vents } = ground
	for (let c = 0; c < n; c++) {
		const r = sample.regionOfCell[c]
		crust.plate[c] = -1
		if (heightKm[r] <= 0) {
			crust.type[c] = CRUST.TYPE.OCEAN
			crust.formedAt[c] = -C.seaMyr
			continue
		}
		crust.type[c] = CRUST.TYPE.CONTINENT
		crust.formedAt[c] = -C.lavaMyr
		if (ridgeKm[r] > C.ridgeFromKm) {
			const height = MATH.clamp01(ridgeKm[r] / C.ridgeHighKm)
			crust.formedAt[c] = -C.ridgeMyr
			crust.oroType[c] = CRUST.OROGENY.INTRAPLATE
			crust.oroStart[c] = -C.ridgeMyr
			crust.beltU[c] = height
			crust.exhumKm[c] = MATH.within({ range: C.exhumKm, at: height })
			crust.unroofKm[c] = crust.exhumKm[c]
			continue
		}
		const at = VEC3.at({ xyz: space.mesh.r_xyz, cell: c })
		const nearestKm = vents.reduce(
			(least, vent) =>
				vent.kind === "landHotspot" || vent.kind === "hotspot"
					? Math.min(least, SWELLS.apartKm({ a: at, b: vent.at }))
					: least,
			Infinity,
		)
		const reachKm = MATH.within({
			range: C.ashReachKm,
			at: MATH.clamp01(
				0.5 + C.ashWave * wind({ r: c, km: C.ashWaveKm, octaves: 4 }),
			),
		})
		const ash = lava.lakeOf[r] < 0 && nearestKm < reachKm
		const bare = lava.lakeOf[r] >= 0 || nearestKm < C.seldomFrom * reachKm
		const lavaMyr = bare ? C.lavaMyr : C.seldomMyr
		crust.volcType[c] = ash ? CRUST.VOLCANIC.ASH : CRUST.VOLCANIC.TRACK
		crust.volcAt[c] = -(ash ? C.ashMyr : lavaMyr)
		crust.volcKm[c] = ash ? C.ashKm : C.lavaKm
		crust.volcSource[c] = domeOf[r] + 1
	}
	return crust
}

function record(world: RecordGeologyParams): GeologicRecord {
	return LID_RECORD.build({
		...world,
		settings: HEAT_PIPE_CONFIG.sediment,
		cratonFlags: 0,
		cratonExhumKm: 0,
		lavaMyr: C.lavaMyr,
		lavaKm: C.lavaKm,
	})
}

export const HEAT_PIPE_CRUST = { build, record }
