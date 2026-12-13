import { expect, it } from "vitest"
import { PROVINCE_SELECTION } from "@/ui/genesis/shared/province-selection"

it("routes Nations to the owner and all other modes to a province without requiring history", () => {
	const base = {
		province: 3,
		owner: 7,
		colorMode: "nations" as const,
		populationMode: "markets" as const,
		market: 2,
		toolActive: false,
	}
	expect(PROVINCE_SELECTION.clickTarget(base)).toEqual({
		kind: "nation",
		id: 7,
	})
	expect(PROVINCE_SELECTION.clickTarget({ ...base, owner: null })).toEqual({
		kind: "province",
		id: 3,
	})
	expect(
		PROVINCE_SELECTION.clickTarget({ ...base, colorMode: "precipitation" }),
	).toEqual({ kind: "province", id: 3 })
	expect(
		PROVINCE_SELECTION.clickTarget({ ...base, colorMode: "temperature" }),
	).toEqual({ kind: "province", id: 3 })
	expect(
		PROVINCE_SELECTION.clickTarget({ ...base, toolActive: true }).kind,
	).toBe("none")
	expect(
		PROVINCE_SELECTION.clickTarget({ ...base, colorMode: "manufactures" }),
	).toEqual({ kind: "market", id: 2 })
	expect(
		PROVINCE_SELECTION.clickTarget({ ...base, colorMode: "population" }),
	).toEqual({ kind: "market", id: 2 })
	expect(
		PROVINCE_SELECTION.clickTarget({
			...base,
			colorMode: "manufactures",
			market: -1,
		}),
	).toEqual({ kind: "province", id: 3 })
	expect(PROVINCE_SELECTION.clickTarget({ ...base, province: null }).kind).toBe(
		"none",
	)
})
