import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export function getReligionIndexForProvince(
	world: Pick<SerializedGenesisWorld, "religions">,
	provinceIdx: number,
): number {
	return world.religions?.assignment[provinceIdx] ?? -1
}

export function getReligionTypeIndexForProvince(
	world: Pick<SerializedGenesisWorld, "religions" | "religionTypes">,
	provinceIdx: number,
): number {
	if (!world.religionTypes) return -1
	const religionIdx = getReligionIndexForProvince(world, provinceIdx)
	if (religionIdx < 0) return -1
	return world.religionTypes[religionIdx] ?? -1
}

export function getReligionColorForProvince(
	world: Pick<SerializedGenesisWorld, "religions">,
	provinceIdx: number,
): readonly [number, number, number] | null {
	const religionIdx = getReligionIndexForProvince(world, provinceIdx)
	if (religionIdx < 0 || !world.religions) return null
	const base = religionIdx * 3
	if (base + 2 >= world.religions.colors.length) return null
	return [
		world.religions.colors[base],
		world.religions.colors[base + 1],
		world.religions.colors[base + 2],
	]
}
