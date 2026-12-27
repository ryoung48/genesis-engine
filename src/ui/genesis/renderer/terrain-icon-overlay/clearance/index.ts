import type {
	CellKeyParams,
	ClearedParams,
	FieldGrid,
} from "@/ui/genesis/renderer/terrain-icon-overlay/clearance/types"
import type { IconTier } from "@/ui/genesis/renderer/terrain-icon-overlay/placement/types"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"

/** Half of a field and of a plant icon that must not overlap, as a share of their tiles. */
const FIELD_REACH = 0.4
const PLANT_REACH = 0.18
/** Wider than any field reaches from its middle. */
const CELL_REGIONS = 4
const NEIGHBORS = [-1, 0, 1]
const CELL_RANGE = 4096

function cellKey({ x, y, z }: CellKeyParams): number {
	return (x * CELL_RANGE + y) * CELL_RANGE + z
}

function gridOf(fields: IconTier): FieldGrid {
	const { anchor, regionSpacing } = fields
	const cell = CELL_REGIONS * regionSpacing
	const near = new Map<number, number[]>()
	for (let field = 0; field < anchor.length / 3; field++) {
		const [x, y, z] = anchor
			.subarray(3 * field, 3 * field + 3)
			.map((value) => Math.floor(value / cell))
		for (const dx of NEIGHBORS)
			for (const dy of NEIGHBORS)
				for (const dz of NEIGHBORS) {
					const key = cellKey({ x: x + dx, y: y + dy, z: z + dz })
					const list = near.get(key)
					if (list) list.push(field)
					else near.set(key, [field])
				}
	}
	return { fields, cell, near }
}

/**
 * Range of icon sizes at which a field covers each icon, as pairs. Fields and icons keep their size on screen, so a tree that a field
 * covers from afar can stand clear of it close up.
 */
function cleared({ tier, grid }: ClearedParams): Float32Array {
	const { anchor, tile, icon } = tier
	const count = icon.length / 3
	const ranges = new Float32Array(count * 2)
	const { fields, cell, near } = grid
	for (let i = 0; i < count; i++) {
		const x = anchor[3 * i]
		const y = anchor[3 * i + 1]
		const z = anchor[3 * i + 2]
		const candidates = near.get(
			cellKey({
				x: Math.floor(x / cell),
				y: Math.floor(y / cell),
				z: Math.floor(z / cell),
			}),
		)
		if (!candidates) continue
		if (TERRAIN_ICONS.reliefKinds.has(TERRAIN_ICONS.kinds[tile[2 * i + 1]]))
			continue
		let from = Infinity
		let to = 0
		for (const field of candidates) {
			const distance = Math.hypot(
				x - fields.anchor[3 * field],
				y - fields.anchor[3 * field + 1],
				z - fields.anchor[3 * field + 2],
			)
			const covers =
				distance /
				(FIELD_REACH * fields.icon[3 * field] + PLANT_REACH * icon[3 * i])
			const shown = fields.icon[3 * field + 1]
			if (covers >= shown) continue
			from = Math.min(from, covers)
			to = Math.max(to, shown)
		}
		if (to > 0) ranges.set([from, to], 2 * i)
	}
	return ranges
}

export const ICON_CLEARANCE = { gridOf, cleared }
