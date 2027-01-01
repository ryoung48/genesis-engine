import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { Spot } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { AroundParams } from "@/ui/genesis/renderer/settlement-sprawl/tiles/types"

/** Side of the cubes that share out the ground, in radians. */
const SIZE = 0.08

function keyOf([x, y, z]: Vec3): string {
	return `${Math.floor(x / SIZE)}:${Math.floor(y / SIZE)}:${Math.floor(z / SIZE)}`
}

/** Tiles that touch the ground around a spot. */
function around({ at, reach }: AroundParams): string[] {
	const [from, to] = [-reach, reach].map((off) =>
		at.map((value) => Math.floor((value + off) / SIZE)),
	)
	const keys: string[] = []
	for (let x = from[0]; x <= to[0]; x++)
		for (let y = from[1]; y <= to[1]; y++)
			for (let z = from[2]; z <= to[2]; z++) keys.push(`${x}:${y}:${z}`)
	return keys
}

/** The spot on the ground nearest to the middle of a tile. */
function centreOf(tile: string): Spot {
	const [x, y, z] = tile.split(":").map((cell) => (Number(cell) + 0.5) * SIZE)
	return { at: VEC3.unit([x, y, z]), elevation: 0 }
}

export const SPRAWL_TILES = { keyOf, centreOf, around, size: SIZE }
