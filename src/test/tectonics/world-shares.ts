import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { ROCKS } from "@/model/geography/terrain/rocks"
import type { RockKind } from "@/model/geography/terrain/rocks/types"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"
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

const SEDIMENTARY = ROCKS.kinds.filter(
	(kind) => ROCKS.info[kind].family === "sedimentary",
)

export function sedimentaryShare(world: GenesisWorld): number {
	return SEDIMENTARY.reduce((sum, kind) => sum + rockShare({ world, kind }), 0)
}

export function cutOffRifts({
	mesh,
	elevation_km,
	terrainFeatures,
}: GenesisWorld): { open: number; cutOff: number } {
	const rift = 1 << (TERRAIN_FEATURES.genesisTerrainFeature.RIFT_VALLEY - 1)
	const isLand = Uint8Array.from(elevation_km, (km) => (km > 0 ? 1 : 0))
	const { label, size } = INLETS.waterComponents({ mesh, isLand })
	const flooded = new Map<number, number>()
	terrainFeatures!.featureMask.forEach((mask, r) => {
		if (mask & rift && !isLand[r])
			flooded.set(label[r], (flooded.get(label[r]) ?? 0) + 1)
	})
	const open = [...flooded].filter(
		([id, cells]) => size[id] - cells >= INLETS.maxPocketRegions(isLand),
	)
	return { open: open.length, cutOff: flooded.size - open.length }
}
