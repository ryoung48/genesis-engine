import * as THREE from "three"
import { uiParchment } from "@/ui/components/tokens"
import { MAP_UNITS_PER_RADIAN } from "@/ui/genesis/renderer/map-projection"
import type {
	ClearingField,
	ClearingUniforms,
	SprawlClearing,
	StampParams,
	TownDisc,
	TownDiscsParams,
} from "@/ui/genesis/renderer/town-clearings/types"
import { cameraPixel } from "@/ui/genesis/renderer/world-per-pixel"

const CELL_PX = 8
const MOST_COLUMNS = 512
/** Distances beyond this count as clear; it is more than the reach of the largest icon. */
const FARTHEST_PX = 96
/** Share of an icon's half width that its drawing fills. */
const DRAWN = 0.88
/** Towns this far out, against half the screen, can still reach into it. */
const NEARBY = 1.6

const GLSL = `
uniform sampler2D clearField;
float townDistance(vec2 screen) {
	return texture2D(clearField, screen).r * ${FARTHEST_PX.toFixed(1)};
}
`

const world = new THREE.Vector3()
const spot = new THREE.Vector3()
const toCamera = new THREE.Vector3()

/** The settlement drawings on show. Plain dots are too small to need room. */
function discs({ groups, camera, width, height }: TownDiscsParams): TownDisc[] {
	const result: TownDisc[] = []
	const flat = camera instanceof THREE.OrthographicCamera
	const pixel = cameraPixel({ camera, height })
	const eye = camera.position
	for (const group of groups) {
		if (!group?.visible) continue
		const units = flat ? MAP_UNITS_PER_RADIAN : 1
		const housePx = (uiParchment.sprawl.house * units) / pixel
		const sprawls = housePx > uiParchment.sprawl.appearPx
		const addClearings = (clearings: readonly SprawlClearing[]) => {
			for (const { at, reach, outlying } of clearings) {
				if (outlying && housePx < uiParchment.sprawl.outskirtsPx) continue
				spot.copy(at).applyMatrix4(group.matrixWorld)
				if (!flat && toCamera.copy(eye).sub(spot).dot(spot) <= 0) continue
				spot.project(camera)
				if (Math.max(Math.abs(spot.x), Math.abs(spot.y)) > NEARBY) continue
				result.push({
					x: (spot.x * 0.5 + 0.5) * width,
					y: (spot.y * 0.5 + 0.5) * height,
					radius: (reach * units) / pixel,
				})
			}
		}
		for (const marker of group.children) {
			const clearings: SprawlClearing[] = marker.userData.sprawlClearings ?? []
			if (marker instanceof THREE.LOD && sprawls) addClearings(clearings)
			if (!marker.userData.iconScale) continue
			// A town's houses stay on show where its mark was crowded out.
			if (!marker.visible && !sprawls) continue
			world.setFromMatrixPosition(marker.matrixWorld)
			if (!flat && toCamera.copy(eye).sub(world).dot(world) <= 0) continue
			const half =
				marker instanceof THREE.Sprite ? 0.5 : marker.userData.baseRadius
			world.project(camera)
			const x = (world.x * 0.5 + 0.5) * width
			const y = (world.y * 0.5 + 0.5) * height
			if (sprawls && Math.max(Math.abs(world.x), Math.abs(world.y)) < NEARBY)
				addClearings(clearings)
			if (!marker.visible) continue
			const radius = (DRAWN * half * marker.scale.x) / pixel
			const rise = 2 * (marker.userData.iconRise ?? 0) * radius
			result.push({ x, y: y + rise, radius })
		}
	}
	return result
}

function stamp({ town, field }: StampParams): void {
	const { values, columns, rows, cell } = field
	const reach = town.radius + FARTHEST_PX
	const left = Math.max(0, Math.floor((town.x - reach) / cell))
	const right = Math.min(columns - 1, Math.ceil((town.x + reach) / cell))
	const bottom = Math.max(0, Math.floor((town.y - reach) / cell))
	const top = Math.min(rows - 1, Math.ceil((town.y + reach) / cell))
	for (let row = bottom; row <= top; row++) {
		const dy = (row + 0.5) * cell - town.y
		for (let column = left; column <= right; column++) {
			const dx = (column + 0.5) * cell - town.x
			const at = row * columns + column
			// Most cells are already nearer to some town, which squares can tell without a root.
			const limit = town.radius + (values[at] * FARTHEST_PX) / 255
			const square = dx * dx + dy * dy
			if (square >= limit * limit) continue
			const distance = Math.max(0, Math.sqrt(square) - town.radius)
			values[at] = (255 * distance) / FARTHEST_PX
		}
	}
}

function texture({ values, columns, rows }: ClearingField): THREE.DataTexture {
	const result = new THREE.DataTexture(values, columns, rows, THREE.RedFormat)
	result.unpackAlignment = 1
	result.magFilter = THREE.LinearFilter
	result.minFilter = THREE.LinearFilter
	return result
}

/** Tells the map's own drawings how far each point of the screen is from a town, so that they can keep clear of it. */
function create() {
	let field: ClearingField = {
		values: new Uint8Array([255]),
		columns: 1,
		rows: 1,
		cell: CELL_PX,
	}
	const uniforms: ClearingUniforms = {
		clearField: { value: texture(field) },
		clearProjection: { value: new THREE.Matrix4() },
		clearPixel: { value: 1 },
	}
	uniforms.clearField.value.needsUpdate = true

	/** Call after the towns to show have been chosen and sized for this camera. */
	function update(params: TownDiscsParams) {
		const { camera, width, height } = params
		if (width <= 0 || height <= 0) return
		const cell = Math.max(CELL_PX, width / MOST_COLUMNS)
		const columns = Math.ceil(width / cell)
		const rows = Math.ceil(height / cell)
		if (columns !== field.columns || rows !== field.rows) {
			field = {
				values: new Uint8Array(columns * rows),
				columns,
				rows,
				cell,
			}
			uniforms.clearField.value.dispose()
			uniforms.clearField.value = texture(field)
		}
		field.cell = cell
		field.values.fill(255)
		for (const town of discs(params)) stamp({ town, field })
		uniforms.clearField.value.needsUpdate = true
		uniforms.clearProjection.value.copy(camera.projectionMatrix)
		uniforms.clearPixel.value = cameraPixel({ camera, height })
	}

	const dispose = () => uniforms.clearField.value.dispose()

	return { uniforms, update, dispose }
}

export const TOWN_CLEARINGS = { create, glsl: GLSL }
