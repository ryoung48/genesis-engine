import { expect, it } from "vitest"
import { PROVINCE_STATUS } from "@/model/history/record/status"
import { LAND_STATUS } from "@/ui/genesis/shared/land-status"

it("paints only currently uninhabited regions gray", () => {
	const rgb = Float32Array.of(1, 0, 0, 1, 1, 1, 0.2, 0.3, 0.4, 0, 0, 1)
	const original = rgb.slice()
	const painted = LAND_STATUS.paintUninhabited({
		rgb,
		provinceStatus: Uint8Array.of(
			PROVINCE_STATUS.code.stateless,
			PROVINCE_STATUS.code.uninhabited,
			PROVINCE_STATUS.code.desolate,
		),
		regionProvince: Int32Array.of(0, 1, 2, -1),
		elevationKm: new Float32Array(4),
	})
	expect(Array.from(painted.slice(3, 6))).toEqual(
		LAND_STATUS.color({ status: "uninhabited" }),
	)
	expect(painted.slice(0, 3)).toEqual(original.slice(0, 3))
	expect(painted.slice(6)).toEqual(original.slice(6))
	expect(rgb).toEqual(original)
})
