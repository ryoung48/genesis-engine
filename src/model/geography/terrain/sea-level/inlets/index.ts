import type {
	BreachInletsParams,
	WaterComponents,
	WaterComponentsParams,
} from "@/model/geography/terrain/sea-level/inlets/types"

const POCKET_LAND_SHARE = 0.001

function maxPocketRegions(isLand: Uint8Array): number {
	let land = 0
	for (let r = 0; r < isLand.length; r++) if (isLand[r]) land++
	return Math.max(1, Math.floor(land * POCKET_LAND_SHARE))
}

function waterComponents({
	mesh,
	isLand,
}: WaterComponentsParams): WaterComponents {
	const { numRegions, adjOffset, adjList } = mesh
	const label = new Int32Array(numRegions).fill(-1)
	const size: number[] = []
	for (let r = 0; r < numRegions; r++) {
		if (isLand[r] || label[r] >= 0) continue
		const id = size.length
		let count = 0
		const stack = [r]
		label[r] = id
		while (stack.length > 0) {
			const c = stack.pop() as number
			count++
			for (let j = adjOffset[c]; j < adjOffset[c + 1]; j++) {
				const nb = adjList[j]
				if (isLand[nb] || label[nb] >= 0) continue
				label[nb] = id
				stack.push(nb)
			}
		}
		size.push(count)
	}
	return { label, size }
}

function breach({
	mesh,
	isLand,
	elevation,
	elevationKm,
}: BreachInletsParams): number {
	const { numRegions, adjOffset, adjList } = mesh
	const limit = maxPocketRegions(isLand)
	const { label, size } = waterComponents({ mesh, isLand })
	const inlet = new Int32Array(size.length).fill(-1)
	for (let r = 0; r < numRegions; r++) {
		if (!isLand[r]) continue
		let sea = false
		const pockets: number[] = []
		for (let j = adjOffset[r]; j < adjOffset[r + 1]; j++) {
			const id = label[adjList[j]]
			if (id < 0) continue
			if (size[id] >= limit) sea = true
			else pockets.push(id)
		}
		if (!sea) continue
		for (const id of pockets)
			if (inlet[id] < 0 || elevation[r] < elevation[inlet[id]]) inlet[id] = r
	}
	let opened = 0
	for (const r of new Set(inlet)) {
		if (r < 0) continue
		isLand[r] = 0
		elevation[r] = 0
		elevationKm[r] = 0
		opened++
	}
	return opened
}

export const INLETS = { waterComponents, maxPocketRegions, breach }
