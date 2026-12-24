import { INLETS } from "@/model/geography/terrain/sea-level/inlets"
import type {
	DrainCutOffParams,
	OpenRiftParams,
	Water,
	WaterParams,
} from "@/model/geography/young/rift-mouths/types"
import { YOUNG_CONFIG } from "@/model/geography/young/young-config"
import { MATH } from "@/model/shared/math/core"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"
import { SPREAD } from "@/model/shared/spread"
import { UNITS } from "@/model/shared/units"

const C = YOUNG_CONFIG.rift
const M = C.mouth
const EARTH_KM = YOUNG_CONFIG.referenceRadiusKm
const MOUTH_SALT = 0x71f3

function water({ mesh, heightKm }: WaterParams): Water {
	const isLand = Uint8Array.from(heightKm, (km) => (km > 0 ? 1 : 0))
	return {
		...SPREAD.components({
			mesh,
			isMember: (r) => !isLand[r],
			canConnect: () => true,
		}),
		leastSea: INLETS.maxPocketRegions(isLand),
	}
}

function drainCutOff({
	mesh,
	raised,
	cratered,
	heightKm,
}: DrainCutOffParams): void {
	const { cells, leastSea } = water({ mesh, heightKm })
	for (const pocket of cells) {
		const dry = pocket.filter((r) => raised.valley[r] && !cratered[r])
		if (pocket.length - dry.length >= leastSea) continue
		for (const r of dry) heightKm[r] = C.dryFloorKm
	}
}

function open({
	mesh,
	belt,
	raised,
	seed,
	eroded,
	cratered,
	heightKm,
}: OpenRiftParams): void {
	const n = mesh.numRegions
	const edgeKm = UNITS.meanEdgeLengthKm({ mesh, planetRadiusKm: EARTH_KM })
	const noise = new SimplexNoise((seed ^ MOUTH_SALT) >>> 0)
	const { label, cells, leastSea } = water({ mesh, heightKm })
	const spread = ({
		isStart,
		maxKm,
	}: {
		isStart: (r: number) => boolean
		maxKm: number
	}) => {
		const dist = Float64Array.from(heightKm, (_, r) =>
			isStart(r) ? 0 : Infinity,
		)
		SPREAD.km({
			mesh,
			radiusKm: EARTH_KM,
			dist,
			maxKm,
			canEnter: ({ to }) =>
				!cratered[to] &&
				belt.within[to] > M.leastWithin &&
				Math.abs(belt.acrossKm[to]) < Math.max(M.coreKm, edgeKm) &&
				heightKm[to] < M.headKm,
			onReach: () => undefined,
		})
		return dist
	}
	const toSea = spread({
		isStart: (r) => label[r] >= 0 && cells[label[r]].length >= leastSea,
		maxKm: M.reachKm,
	})
	const toLand = spread({ isStart: (r) => eroded[r] > 0, maxKm: M.leadKm })
	for (let r = 0; r < n; r++) {
		if (toSea[r] === Infinity || toLand[r] === Infinity) continue
		const inland = toSea[r] / M.reachKm
		const half =
			Math.max(M.halfKm, 1.6 * edgeKm) *
			(1 + M.flare * Math.exp(-toSea[r] / M.flareKm)) *
			(1 +
				M.fray * noise.noise3D(belt.alongKm[r] / M.frayKm, belt.path[r], 4.7))
		const share =
			1 -
			MATH.smoothstep({
				edge0: 0.6,
				edge1: 1,
				x: Math.abs(belt.acrossKm[r]) / half,
			})
		const floor = -M.floorKm * (1 - 0.8 * inland)
		if (heightKm[r] > floor) heightKm[r] += (floor - heightKm[r]) * share
	}
	drainCutOff({ mesh, raised, cratered, heightKm })
}

export const RIFT_MOUTHS = { open }
