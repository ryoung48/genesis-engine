import { VEGETATION } from "@/model/climate/classification/vegetation"
import { CELL_FIELD } from "@/model/geography/terrain/local-terrain/cell-field"
import { LATTICE } from "@/model/geography/terrain/local-terrain/lattice"
import { ROCKS } from "@/model/geography/terrain/rocks"
import type { RockKind } from "@/model/geography/terrain/rocks/types"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"
import type {
	CoverParams,
	GroundCover,
} from "@/ui/genesis/local-terrain/cover/types"
import { satelliteRegionColors } from "@/ui/genesis/shared/colors/vegetation"

const STRIDE = 16
// Cells reach this many cell spacings, and their edges wander by a share of one
const REACH = 1.5
const WANDER = 0.35
const NOISE_SALT = 409
const LAPSE_C_PER_KM = 6
const NUMBERS = 12
// The sea has a climate, but no plants and no rock
const FIRST_OF_CLIMATE = 8

const TREES: Record<(typeof VEGETATION.biomeLabels)[number], number> = {
	ocean: 0,
	desert: 0,
	sparse: 0.03,
	grasslands: 0.06,
	woods: 0.42,
	forest: 0.85,
	jungle: 0.97,
}

// Weathered rock as it looks in sunlight, not the map's key colours
const ROCK_COLORS: Record<RockKind, [number, number, number]> = {
	sea: [150, 145, 135],
	young: [160, 145, 115],
	sandstone: [176, 132, 92],
	shale: [120, 112, 100],
	limestone: [178, 174, 162],
	salt: [205, 200, 190],
	basalt: [72, 68, 66],
	volcanic: [104, 100, 94],
	granite: [158, 148, 142],
	slate: [104, 108, 110],
	gneiss: [126, 120, 116],
	shield: [146, 130, 122],
	greenstone: [92, 100, 90],
	ophiolite: [84, 92, 84],
	anorthosite: [180, 178, 176],
}

function of({ world, grid }: CoverParams): GroundCover {
	const { mesh, params, isLand, vegetation, rock, climate, elevation_km } =
		world
	const spec = LATTICE.specOf(params.planetRadiusKm)
	const across = (grid.columns - 1) * grid.stride
	const side = across / STRIDE + 1
	const coarse = { ...grid, columns: side, rows: side, stride: STRIDE }
	const points = LATTICE.pointsOf({ spec, grid: coarse, jitter: null })
	const spacing = Math.sqrt((4 * Math.PI) / mesh.numRegions)
	const { center, reach } = LATTICE.boundsOf({ spec, grid: coarse })
	const xyz = mesh.r_xyz
	const near: number[] = []
	for (let cell = 0; cell < mesh.numRegions; cell++)
		if (
			Math.hypot(
				xyz[3 * cell] - center[0],
				xyz[3 * cell + 1] - center[1],
				xyz[3 * cell + 2] - center[2],
			) <
			reach + 3 * spacing
		)
			near.push(cell)
	const colorOf = satelliteRegionColors({ world, observed: false })
	const cells = near.map((cell) => {
		const lift = LAPSE_C_PER_KM * Math.max(0, elevation_km[cell])
		const kind = ROCKS.kinds[rock?.[cell] ?? 0]
		return {
			at: xyz.subarray(3 * cell, 3 * cell + 3),
			land: isLand[cell],
			values: [
				...(colorOf?.(cell) ?? [0.3, 0.3, 0.2]),
				TREES[VEGETATION.biomeLabels[vegetation[cell]]],
				...ROCK_COLORS[kind].map((value) => value / 255),
				world.youngKind?.[cell] === ROCKS.youngCode.erg ? 1 : 0,
				climate.temperature_max[cell] + lift,
				climate.temperature_min[cell] + lift,
				world.rainfall.annual[cell],
				1,
			],
		}
	})
	const count = side * side
	const layers = [0, 1, 2].map(() => new Float32Array(4 * count))
	const noise = new SimplexNoise(params.seed + NOISE_SALT)
	const reach2 = (REACH * spacing) ** 2
	const sum = new Float64Array(NUMBERS)
	for (let at = 0; at < count; at++) {
		const [x, y, z] = points.subarray(3 * at, 3 * at + 3)
		const wander = (axis: number) =>
			WANDER *
			spacing *
			noise.fbm(x / spacing + 7 * axis, y / spacing, z / spacing, 4, 0.6)
		const px = x + wander(0)
		const py = y + wander(1)
		const pz = z + wander(2)
		sum.fill(0)
		let total = 0
		let dry = 0
		for (const { at: cell, land, values } of cells) {
			const share = CELL_FIELD.kernel(
				((cell[0] - px) ** 2 + (cell[1] - py) ** 2 + (cell[2] - pz) ** 2) /
					reach2,
			)
			if (share <= 0) continue
			total += share
			if (land) dry += share
			for (let k = land ? 0 : FIRST_OF_CLIMATE; k < NUMBERS; k++)
				sum[k] += share * values[k]
		}
		for (let k = 0; k < NUMBERS; k++)
			layers[k >> 2][4 * at + (k & 3)] =
				sum[k] / ((k < FIRST_OF_CLIMATE ? dry : total) || 1)
	}
	return {
		side,
		stride: STRIDE,
		plants: layers[0],
		rock: layers[1],
		climate: layers[2],
	}
}

export const GROUND_COVER = { of }
