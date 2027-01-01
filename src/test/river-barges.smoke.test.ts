import { expect, it } from "vitest"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { SPRAWL_BARGES } from "@/ui/genesis/renderer/settlement-sprawl/barges"
import type {
	Barge,
	FloatParams,
} from "@/ui/genesis/renderer/settlement-sprawl/barges/types"
import { SPRAWL_LAYOUT } from "@/ui/genesis/renderer/settlement-sprawl/layout"

const HOUSE = 0.0012
const town: FloatParams["town"] = {
	at: [1, 0, 0],
	pole: [0, 0, 1],
	stretch: 1,
	population: 60_000,
	isCapital: false,
	walled: false,
	style: "gabled",
	wonder: null,
	famed: null,
	seed: 4,
}
const land = { dry: true, heightAt: () => 0 }

interface SailParams extends Partial<FloatParams> {
	/** Half the width of the river, in house widths. */
	half: number
	/** 1 for a river that runs east, and -1 for west. */
	flow: 1 | -1
}

/** A barge on a straight river along the equator. */
function sail({ half, flow, ...params }: SailParams): Barge | null {
	const along = (k: number): Vec3 => VEC3.unit([1, flow * k * 0.3 * HOUSE, 0])
	return SPRAWL_BARGES.float({
		town,
		others: [],
		streams: Array.from({ length: 40 }, (_, k) => ({
			from: along(k - 20),
			to: along(k - 19),
			half: half * HOUSE,
		})),
		ground: {
			dry: false,
			heightAt: (at) => (Math.abs(at[2]) < half * HOUSE ? null : 0),
		},
		coast: land,
		clear: () => true,
		...params,
	})
}

it("sails a barge down a wide river, the way the water runs", () => {
	const barge = sail({ half: 0.6, flow: 1 })
	expect(barge?.size).toBe(1.25)
	expect(barge?.heading).toBe(1)
	expect(sail({ half: 0.6, flow: 1 })).toEqual(barge)
	expect(sail({ half: 0.6, flow: -1 })?.heading).toBe(-1)
})

it("leaves out a barge that the water cannot hold", () => {
	expect(sail({ half: 0.1, flow: 1 })).toBeNull()
	const sea = { dry: false, heightAt: (): null => null }
	expect(sail({ half: 0.6, flow: 1, coast: sea })).toBeNull()
})

it("keeps clear of towns, bridges and other barges", () => {
	expect(sail({ half: 0.6, flow: 1, clear: () => false })).toBeNull()
	const other = sail({ half: 0.6, flow: 1 })!
	expect(sail({ half: 0.6, flow: 1, others: [other] })).toBeNull()
})

it("sends barges out from cities only", () => {
	const layout = SPRAWL_LAYOUT.layout({ town, ground: land, roads: [] })
	expect(SPRAWL_BARGES.reach({ town, layout })).toBeGreaterThan(layout.reach)
	const market = { ...town, population: 20_000 }
	expect(SPRAWL_BARGES.reach({ town: market, layout })).toBeNull()
})
