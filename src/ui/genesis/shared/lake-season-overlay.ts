import { LAKE_SEASON } from "@/model/geography/terrain/lakes/season"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { darkenVegetationAtElevation } from "@/ui/genesis/shared/color-helpers"
import { OCEAN_LIGHT_BLUE } from "@/ui/genesis/shared/colors/misc"
import { getLakeKindColor } from "@/ui/genesis/shared/region-colors/palette"

// Wide lake stripes, solid for a seasonal lake and see-through for a drying one
const LAKE_STRIPES = 3
const FAINT_LAKE_STRIPES = 4

const grounds = new WeakMap<SerializedGenesisWorld, Int32Array>()

function isStriped(code: number): boolean {
	const season = LAKE_SEASON.of(code)
	return season === "seasonal" || season === "drying"
}

// Between a seasonal lake's stripes the land around it shows: each of its regions takes the most common topography
// among the land regions touching the lake, and this returns one such land region per lake region (-1 elsewhere)
export function computeLakeSeasonGround(
	world: SerializedGenesisWorld,
): Int32Array {
	const cached = grounds.get(world)
	if (cached) return cached
	const { mesh, rivers, isLand, topography } = world
	const N = mesh.numRegions
	const ground = new Int32Array(N).fill(-1)
	const seen = new Uint8Array(N)
	for (let start = 0; start < N; start++) {
		if (seen[start] || !isStriped(rivers.lakeSeason[start])) continue
		const cells: number[] = []
		const stack = [start]
		seen[start] = 1
		const shore = new Map<string, { region: number; count: number }>()
		while (stack.length > 0) {
			const r = stack.pop() as number
			cells.push(r)
			for (let j = mesh.adjOffset[r]; j < mesh.adjOffset[r + 1]; j++) {
				const nb = mesh.adjList[j]
				if (rivers.lakeSeason[nb] !== 0) {
					if (!seen[nb]) {
						seen[nb] = 1
						stack.push(nb)
					}
					continue
				}
				if (!isLand[nb]) continue
				const key = `${topography?.[nb] ?? 0}:${rivers.lakeKind[nb]}`
				const entry = shore.get(key)
				if (entry) entry.count++
				else shore.set(key, { region: nb, count: 1 })
			}
		}
		let pick = -1
		let most = 0
		for (const { region, count } of shore.values())
			if (count > most) {
				pick = region
				most = count
			}
		for (const r of cells) ground[r] = pick
	}
	grounds.set(world, ground)
	return ground
}

export function computeLakeSeasonOverlay(
	world: SerializedGenesisWorld,
): Float32Array | null {
	const { topography, rivers } = world
	if (!topography) return null
	const N = topography.length
	const overlay = new Float32Array(N * 4)
	const brackish = darkenVegetationAtElevation(OCEAN_LIGHT_BLUE, 0)
	let hasAny = false
	for (let r = 0; r < N; r++) {
		if (!isStriped(rivers.lakeSeason[r])) continue
		const season = LAKE_SEASON.of(rivers.lakeSeason[r])
		const [cr, cg, cb] =
			getLakeKindColor({ code: topography[r], lakeKind: rivers.lakeKind[r] }) ??
			brackish
		const base = r * 4
		overlay[base] = cr
		overlay[base + 1] = cg
		overlay[base + 2] = cb
		overlay[base + 3] = season === "drying" ? FAINT_LAKE_STRIPES : LAKE_STRIPES
		hasAny = true
	}
	return hasAny ? overlay : null
}
