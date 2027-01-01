import { describe, expect, it } from "vitest"
import { HASH } from "@/model/shared/random/hash"
import { ICON_LAYOUT } from "@/ui/genesis/renderer/terrain-icon-overlay/layout"
import type { IconLayoutParams } from "@/ui/genesis/renderer/terrain-icon-overlay/layout/types"

const COUNT = 3000
const LARGEST = 0.4
const SMALLEST = 0.01

function largestFittingSize(params: IconLayoutParams) {
	const steps = [...ICON_LAYOUT.steps(params)]
	return steps[steps.length - 1].fits
}

function field() {
	const positions = new Float32Array(COUNT * 3)
	for (let i = 0; i < COUNT; i++) {
		positions[3 * i] = 4 * HASH.unit({ seed: 1, channel: 0, salt: i }) - 2
		positions[3 * i + 1] = 2 * HASH.unit({ seed: 1, channel: 1, salt: i }) - 1
	}
	const spacing = Float32Array.from({ length: COUNT }, (_, i) =>
		i % 5 === 0 ? 1.8 : 0.6,
	)
	return { positions, spacing }
}

describe("terrain icon layout", () => {
	const { positions, spacing } = field()
	const fits = largestFittingSize({
		positions,
		spacing,
		order: Int32Array.from({ length: COUNT }, (_, i) => i),
		largestConsidered: new Float32Array(COUNT).fill(LARGEST),
		once: new Uint8Array(COUNT),
		largest: LARGEST,
		smallest: SMALLEST,
		rank: new Uint8Array(COUNT),
	})

	it("keeps shown icons clear of each other at every size", () => {
		for (const size of [LARGEST, 0.13, 0.05, 0.02, SMALLEST]) {
			const shown = [...fits.keys()].filter((i) => fits[i] >= size)
			let crowded = 0
			for (let a = 0; a < shown.length; a++)
				for (let b = a + 1; b < shown.length; b++) {
					const i = shown[a]
					const j = shown[b]
					const distance = Math.hypot(
						positions[3 * i] - positions[3 * j],
						positions[3 * i + 1] - positions[3 * j + 1],
					)
					if (distance < (size * (spacing[i] + spacing[j])) / 2 - 1e-6)
						crowded++
				}
			expect(crowded).toBe(0)
		}
	})

	it("lets a higher rank stand among icons that settled first", () => {
		const pair = {
			positions: new Float32Array([0, 0, 0, 0.001, 0, 0]),
			spacing: new Float32Array([1, 1]),
			order: Int32Array.from([0, 1]),
			largestConsidered: new Float32Array([LARGEST, LARGEST]),
			once: new Uint8Array(2),
			largest: LARGEST,
			smallest: SMALLEST,
		}
		const fitOfSecond = (rank: number) =>
			largestFittingSize({
				...pair,
				rank: Uint8Array.from([0, rank]),
			})[1]
		expect(fitOfSecond(0)).toBe(0)
		expect(fitOfSecond(1)).toBeCloseTo(LARGEST)
	})

	it("always shows the first icon and adds more as icons shrink", () => {
		expect(fits[0]).toBeCloseTo(LARGEST)
		const shownAt = (size: number) => fits.filter((fit) => fit >= size).length
		expect(shownAt(0.02)).toBeGreaterThan(4 * shownAt(0.2))
	})
})
