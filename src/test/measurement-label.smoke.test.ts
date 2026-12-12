import { describe, expect, it } from "vitest"
import { projectMapMeasurementLabel } from "@/ui/genesis/renderer/measurement-overlay"
import type { MapMeasurementLabelParams } from "@/ui/genesis/renderer/types"

const anchors: MapMeasurementLabelParams["anchors"] = [
	[1, 0, 0],
	[0, 1, 0],
	[0, 0, 1],
]
const viewport = { width: 800, height: 400 }

describe("flat map measurement label", () => {
	it("uses the visible wrapped midpoint before falling back to an endpoint", () => {
		expect(
			projectMapMeasurementLabel({
				...viewport,
				anchors,
				project: ([x], offset) => {
					if (x === 1) return offset === 2 * Math.PI ? [400, 200] : [-20, 200]
					return [600, 200]
				},
			}),
		).toEqual([400, 200])
	})

	it("uses a visible endpoint when the midpoint is outside the viewport", () => {
		expect(
			projectMapMeasurementLabel({
				...viewport,
				anchors,
				project: ([, y]) => (y === 1 ? [600, 200] : [400, -20]),
			}),
		).toEqual([600, 200])
	})

	it("hides the label when every anchor is outside the viewport", () => {
		expect(
			projectMapMeasurementLabel({
				...viewport,
				anchors,
				project: () => [810, 200],
			}),
		).toBeNull()
	})
})
