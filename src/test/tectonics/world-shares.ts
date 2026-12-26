import { ROCKS } from "@/model/geography/terrain/rocks"
import type { RockKind } from "@/model/geography/terrain/rocks/types"
import type { GenesisWorld } from "@/model/pipelines/types"

export function landShare({ mesh, isLand }: GenesisWorld): number {
	let land = 0
	for (let r = 0; r < mesh.numRegions; r++)
		if (isLand[r]) land += mesh.regionArea[r]
	return land / (4 * Math.PI)
}

export function rockShare({
	world,
	kind,
}: {
	world: GenesisWorld
	kind: RockKind
}): number {
	const code = ROCKS.kinds.indexOf(kind)
	let land = 0
	let found = 0
	for (let r = 0; r < world.mesh.numRegions; r++) {
		if (!world.isLand[r]) continue
		land++
		if (world.rock![r] === code) found++
	}
	return found / land
}
