import { expect, it } from "vitest"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { SPRAWL_DOWNTOWN } from "@/ui/genesis/renderer/settlement-sprawl/downtown"
import { ERA_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras"
import { WONDER_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/wonders"
import { FABLED_WONDERS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/wonders/fabled"
import { INVENTED_WONDERS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/wonders/invented"
import { SPRAWL_LAYOUT } from "@/ui/genesis/renderer/settlement-sprawl/layout"
import type {
	HouseKind,
	TownGround,
	TownLayout,
	TownSite,
	WayKind,
	WonderKind,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import { SPRAWL_ROADS } from "@/ui/genesis/renderer/settlement-sprawl/roads"
import type { PaveParams } from "@/ui/genesis/renderer/settlement-sprawl/roads/types"
import { WONDERS } from "@/ui/genesis/renderer/settlement-sprawl/wonders"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const CIVIC_KINDS: ReadonlySet<HouseKind> = new Set([
	"theatre",
	"bathhouse",
	"university",
	"park",
	"shipyard",
])

interface ShapedParams {
	form: TownLayout["form"]
	ground: TownGround
	style: SettlementStyle
}

interface CivicTownParams {
	ground: TownGround
	population: number
	style: SettlementStyle
}

const HOUSE = 0.0012
const town: TownSite = {
	at: [1, 0, 0] as Vec3,
	pole: [0, 0, 1] as Vec3,
	stretch: 1,
	population: 20_000,
	isCapital: true,
	walled: false,
	style: "gabled",
	wonder: null,
	famed: null,
	seed: 4,
}
const land = { dry: true, heightAt: () => 0 }
const SHORE = 0.001
const sea = {
	dry: false,
	heightAt: (at: Vec3) => (at[1] > SHORE ? null : 0),
}
const river = {
	dry: false,
	heightAt: (at: Vec3) => (at[1] > SHORE && at[1] < SHORE + 0.0008 ? null : 0),
}
/** A road that runs due east through the town. */
const east = {
	id: 7,
	first: 0,
	major: false,
	points: Array.from(
		{ length: 81 },
		(_, k): Vec3 => VEC3.unit([1, (k - 40) * 0.0008, 0]),
	),
}
const ways = (laid: TownLayout, ...kinds: WayKind[]) =>
	laid.ways.filter(({ kind }) => kinds.includes(kind))

it("spreads more houses for more people, the same way each time", () => {
	const { houses } = SPRAWL_LAYOUT.layout({ town, ground: land, roads: [] })
	expect(houses).toEqual(
		SPRAWL_LAYOUT.layout({ town, ground: land, roads: [] }).houses,
	)
	expect(houses.filter(({ kind }) => kind === "keep")).toHaveLength(1)
	expect(houses.some(({ outlying }) => outlying)).toBe(true)
	const city = SPRAWL_LAYOUT.layout({
		town: { ...town, population: 500_000 },
		ground: land,
		roads: [],
	})
	expect(city.houses.length).toBeGreaterThan(houses.length)
})

it("builds no house where none can stand", () => {
	const { houses } = SPRAWL_LAYOUT.layout({ town, ground: sea, roads: [] })
	expect(houses.length).toBeGreaterThan(0)
	for (const { at, kind } of houses)
		if (!["ship", "skiff", "lighthouse"].includes(kind))
			expect(at[1]).toBeLessThanOrEqual(SHORE)
})

it("walls larger towns and lesser capitals, until walls go out of use", () => {
	const walled = (population: number, isCapital: boolean, techLevel = 3) =>
		SPRAWL_LAYOUT.isWalled({ population, isCapital, techLevel })
	expect(walled(8_000, false)).toBe(false)
	expect(walled(8_000, true)).toBe(true)
	expect(walled(20_000, false)).toBe(true)
	expect(walled(20_000, false, 6)).toBe(false)
})

it("closes the wall of an inland town, with streets in from its gates", () => {
	const laid = SPRAWL_LAYOUT.layout({
		town: { ...town, walled: true },
		ground: land,
		roads: [],
	})
	const wall = ways(laid, "wall", "farWall")
	expect(wall.length).toBeGreaterThanOrEqual(6)
	expect(wall.at(-1)?.to.at).toEqual(wall[0].from.at)
	expect(laid.houses.some(({ kind }) => kind === "gate")).toBe(true)
	expect(ways(laid, "street").length).toBeGreaterThan(0)
	expect(ways(laid, "quay", "pier", "bridge")).toHaveLength(0)
})

it("opens a port to the sea, and bridges a river", () => {
	const walled = { ...town, walled: true }
	const port = SPRAWL_LAYOUT.layout({ town: walled, ground: sea, roads: [] })
	expect(ways(port, "wall", "farWall").length).toBeGreaterThan(0)
	expect(ways(port, "pier").length).toBeGreaterThan(0)
	expect(ways(port, "bridge")).toHaveLength(0)
	const crossing = SPRAWL_LAYOUT.layout({
		town: walled,
		ground: river,
		roads: [east],
	})
	expect(ways(crossing, "bridge")).toHaveLength(1)
	expect(ways(crossing, "pier")).toHaveLength(0)
})

it("leads a passing road in and out through the gates, and keeps the houses close but not packed", () => {
	const laid = SPRAWL_LAYOUT.layout({
		town: { ...town, population: 120_000, walled: true },
		ground: land,
		roads: [east],
	})
	expect(laid.roadEnds.map(({ id, out }) => [id, out]).sort()).toEqual([
		[7, -1],
		[7, 1],
	])
	const gates = laid.houses.filter(
		({ kind }) => kind === "gate" || kind === "spire",
	)
	for (const { spot } of laid.roadEnds)
		expect(
			Math.min(
				...gates.map(({ at }) =>
					Math.hypot(
						at[0] - spot.at[0],
						at[1] - spot.at[1],
						at[2] - spot.at[2],
					),
				),
			),
		).toBeLessThan(0.0005)
	// The wall of the older town stands inside the ring of the new one.
	expect(ways(laid, "wall", "farWall").length).toBeGreaterThan(16)
	const inside = laid.houses.filter(({ outlying }) => !outlying)
	const area = Math.PI * 0.78 * (laid.reach / 0.0012) ** 2
	// A great temple and a second market take the ground of several houses.
	expect(inside.length / area).toBeGreaterThan(0.8)
	expect(inside.length / area).toBeLessThan(1.3)
	expect(laid.covers({ at: laid.heart.at, margin: 0 })).toBe(true)
	expect(laid.covers({ at: east.points[0], margin: 0 })).toBe(false)
})

it("keeps houses from being hidden behind a castle", () => {
	const { houses } = SPRAWL_LAYOUT.layout({
		town: { ...town, population: 120_000, isCapital: true, walled: true },
		ground: land,
		roads: [east],
	})
	const keep = houses.find(({ kind }) => kind === "keep")
	if (!keep) throw new Error("no keep")
	const homes = houses.filter(({ kind }) =>
		["gable", "gableLeft", "long", "tall", "terrace"].includes(kind),
	)
	const hidden = homes.filter(({ at }) => {
		const across = Math.abs(at[1] - keep.at[1]) / 0.0012
		const up = (at[2] - keep.at[2]) / 0.0012
		return across < 0.5 * keep.size && up > -0.3 && up < 0.5 * keep.size
	})
	expect(hidden).toHaveLength(0)
})

it("paves a road up to the towns on it, and shares bridges", () => {
	const wet = new Set([20, 21].map((k) => east.points[k]))
	const params: PaveParams = {
		stretch: { road: east, from: 0, to: 40 },
		ends: [
			{
				id: 7,
				along: 30,
				out: -1,
				spot: { at: east.points[31], elevation: 0 },
			},
		],
		heightAt: (at: Vec3) => (wet.has(at) ? null : 0),
		covered: () => false,
		bridges: [],
	}
	const first = SPRAWL_ROADS.pave(params)
	expect(first.filter(({ kind }) => kind === "bridge")).toHaveLength(1)
	expect(first.some(({ from }) => from.at === east.points[35])).toBe(false)
	const second = SPRAWL_ROADS.pave(params)
	expect(second.filter(({ kind }) => kind === "bridge")).toHaveLength(0)
	expect(second).toHaveLength(first.length + 1)
})

/** A river that bends round the town on all sides but the south. */
const bend = {
	dry: false,
	heightAt: (at: Vec3) => {
		const away = Math.hypot(at[1], at[2]) / HOUSE
		return away > 4 && away < 6 && at[2] > -1.5 * HOUSE ? null : 0
	},
}
const rough = {
	dry: true,
	heightAt: (at: Vec3) => (at[2] > 0 ? 0.3 : 0),
}
const large = { ...town, population: 90_000, walled: true }
/** The first town of a run of seeds that takes a shape. */
function shaped({ form, ground, style }: ShapedParams): TownLayout {
	for (let seed = 0; seed < 40; seed++) {
		const laid = SPRAWL_LAYOUT.layout({
			town: { ...large, seed, style },
			ground,
			roads: [east],
		})
		if (laid.form === form) return laid
	}
	throw new Error(`no ${form} town`)
}

it("builds both banks of a river, with a bridge between them", () => {
	const laid = shaped({ form: "twin", ground: river, style: "gabled" })
	expect(ways(laid, "bridge").length).toBeGreaterThan(0)
	const homes = laid.houses.filter(
		({ kind, outlying }) => !outlying && kind === "gable",
	)
	expect(homes.some(({ at }) => at[1] < SHORE)).toBe(true)
	expect(homes.some(({ at }) => at[1] > SHORE + 0.0008)).toBe(true)
	// The road on the far side starts again at the far half's own gate.
	expect(laid.roadEnds.map(({ out }) => out).sort()).toEqual([-1, 1])
})

it("settles in the bend of a river and walls only the neck", () => {
	const laid = shaped({ form: "loop", ground: bend, style: "gabled" })
	expect(ways(laid, "quay").length).toBeGreaterThan(
		ways(laid, "wall", "farWall").length,
	)
})

it("crowns rough ground with a citadel that no house stands in front of", () => {
	const laid = shaped({ form: "hill", ground: rough, style: "gabled" })
	expect(ways(laid, "slope").length).toBeGreaterThan(10)
	expect(ways(laid, "steps")).toHaveLength(1)
	expect(laid.houses.filter(({ kind }) => kind === "keep")).toHaveLength(1)
	const [steps] = ways(laid, "steps")
	const blocking = laid.houses.filter(
		({ at, kind }) =>
			kind === "gable" &&
			Math.abs(at[1] - steps.from.at[1]) < 0.5 * HOUSE &&
			at[2] > steps.from.at[2] &&
			at[2] < steps.to.at[2],
	)
	expect(blocking).toHaveLength(0)
})

/** Ground that climbs steadily to the north. */
const slope = {
	dry: true,
	heightAt: (at: Vec3) => Math.max(0, 0.3 + (0.03 * at[2]) / HOUSE),
}

it("digs canals in from the water, with a footbridge wherever a street meets one", () => {
	const ring = SPRAWL_LAYOUT.layout({
		town: { ...large, famed: "canal", style: "tibetan" },
		ground: sea,
		roads: [],
	})
	expect(ring.form).toBe("canal")
	expect(ways(ring, "footbridge").length).toBeGreaterThan(0)
	const canal = ways(ring, "canal")
	expect(canal[0].from.at[1]).toBeGreaterThan(SHORE)
	// No house stands in the water.
	for (const { at, kind } of ring.houses) {
		if (kind !== "gable") continue
		const nearest = Math.min(
			...canal.map(({ from, to }) =>
				Math.hypot(
					at[1] - (from.at[1] + to.at[1]) / 2,
					at[2] - (from.at[2] + to.at[2]) / 2,
				),
			),
		)
		expect(nearest).toBeGreaterThan(0.05 * HOUSE)
	}
	expect(
		SPRAWL_LAYOUT.layout({
			town: { ...large, famed: "canal" },
			ground: land,
			roads: [],
		}).form,
	).not.toBe("canal")
})

it("builds up a mountainside in terraces, with rock in place of a wall behind", () => {
	const laid = shaped({ form: "mountain", ground: slope, style: "gabled" })
	expect(ways(laid, "ridge").length).toBeGreaterThan(5)
	expect(ways(laid, "steps").length).toBeGreaterThan(1)
	expect(laid.houses.filter(({ kind }) => kind === "keep")).toHaveLength(1)
	const top = Math.max(...ways(laid, "ridge").map(({ to }) => to.at[2]))
	for (const { at, outlying } of laid.houses)
		if (!outlying) expect(at[2]).toBeLessThan(top)
	expect(laid.roadEnds.map(({ out }) => out).sort()).toEqual([-1, 1])
	const north = {
		...east,
		points: east.points.map((at): Vec3 => [at[0], at[2], at[1]]),
	}
	expect(
		SPRAWL_LAYOUT.layout({
			town: { ...large, famed: "mountain" },
			ground: slope,
			roads: [north],
		}).form,
	).not.toBe("mountain")
})

it("gives each world a few wonders of its own, far apart", () => {
	const styles = ["domed", "gabled", "pagoda", "norse", "indic"] as const
	const towns = Array.from({ length: 200 }, (_, id) => ({
		id,
		at: VEC3.unit([
			Math.cos(2.4 * id),
			Math.sin(2.4 * id),
			Math.tan(Math.asin((id - 99.5) / 100)),
		]),
		population: 1000 * id,
		style: styles[id % styles.length],
	}))
	const given = (seed: number) =>
		WONDERS.assign({
			towns,
			earth: false,
			seed,
			wet: ({ id }) => id % 4 < 2,
			crowded: ({ id }) => id % 9 === 0,
		})
	expect(given(1)).toEqual(given(1))
	expect([...given(1).values()].sort()).not.toEqual(
		[...given(2).values()].sort(),
	)
	expect(new Set(given(1).values()).size).toBe(8)
	expect(given(1).size).toBe(8)
	const own: readonly string[] = Object.keys({
		...INVENTED_WONDERS.glyphs,
		...FABLED_WONDERS.glyphs,
	})
	const invented = [...given(1).values()].filter((kind) => own.includes(kind))
	expect(invented.length).toBeGreaterThanOrEqual(3)
	expect(invented.length).toBeLessThan(8)
	const places = towns.filter(({ id }) => given(1).has(id))
	for (const { id, at, population } of places) {
		expect(population).toBeGreaterThanOrEqual(12_000)
		expect(id % 9).not.toBe(0)
		for (const other of places)
			if (other.id !== id)
				expect(Math.acos(VEC3.dot({ a: at, b: other.at }))).toBeGreaterThan(0.1)
	}
})

it("finds a place for every wonder, in or outside the town", () => {
	for (const wonder of Object.keys(WONDER_GLYPHS.glyphs) as WonderKind[])
		for (const population of [1500, 12_000, 60_000])
			for (const ground of [land, sea])
				expect(
					SPRAWL_LAYOUT.layout({
						town: { ...town, population, wonder },
						ground,
						roads: [],
					}).houses.filter(({ kind }) => kind === wonder),
					`${wonder} ${population} ${ground.dry}`,
				).toHaveLength(1)
})

it("stands a colossus and a sea gate in the water of a small harbour", () => {
	for (const wonder of [
		"colossus",
		"seaGate",
		"seaSerpent",
		"lotusPalace",
		"krakenArms",
	] as const) {
		const { houses } = SPRAWL_LAYOUT.layout({
			town: { ...town, population: 12_000, wonder },
			ground: sea,
			roads: [],
		})
		const giant = houses.find(({ kind }) => kind === wonder)
		expect(giant && sea.heightAt(giant.at)).toBeNull()
	}
})

it("builds by the era of the world's tech level", () => {
	const eras = [0, 1.47, 3.15, 5.4, 7.8].map((techLevel) =>
		ERA_GLYPHS.of({ techLevel }),
	)
	expect(eras).toEqual([
		"stone",
		"ancient",
		"traditional",
		"industrial",
		"modern",
	])
	expect(ERA_GLYPHS.builtAs({ era: "ancient", kind: "windmill" })).toBe("gable")
	expect(ERA_GLYPHS.drawings.traditional).toEqual({})
})

it("raises more skyscrapers at the heart of a larger city", () => {
	const towers = (population: number) => {
		const layout = SPRAWL_LAYOUT.layout({
			town: { ...town, population },
			ground: { dry: true, heightAt: () => 0 },
			roads: [],
		})
		const built = SPRAWL_DOWNTOWN.raise({
			houses: layout.houses,
			heart: layout.heart,
			population,
		})
		expect(built).toHaveLength(layout.houses.length)
		return built.filter(({ kind }) =>
			["setback", "slanted", "needle"].includes(kind),
		).length
	}
	expect(towers(10_000)).toBe(0)
	expect(towers(200_000)).toBeGreaterThan(0)
	expect(towers(5_000_000)).toBeGreaterThan(towers(200_000))
})

it("gives cities public buildings of their own, and ports a shipyard on dry ground", () => {
	const civic = ({ ground, population, style }: CivicTownParams) =>
		Array.from({ length: 12 }, (_, seed) =>
			SPRAWL_LAYOUT.layout({
				town: { ...large, population, style, seed },
				ground,
				roads: [],
			}).houses.filter(({ kind }) => CIVIC_KINDS.has(kind)),
		).flat()
	expect(
		civic({ ground: sea, population: 8_000, style: "gabled" }),
	).toHaveLength(0)
	const inland = civic({
		ground: land,
		population: 200_000,
		style: "mediterranean",
	})
	expect(new Set(inland.map(({ kind }) => kind))).toEqual(
		new Set(["theatre", "bathhouse", "university", "park"]),
	)
	const yards = civic({
		ground: sea,
		population: 400_000,
		style: "gabled",
	}).filter(({ kind }) => kind === "shipyard")
	expect(yards.length).toBeGreaterThan(0)
	for (const { at } of yards) expect(at[1]).toBeLessThan(SHORE)
	// The people of the ice build none of them.
	expect(
		civic({ ground: sea, population: 200_000, style: "arctic" }),
	).toHaveLength(0)
})

it("raises one great temple at most, in a very large city, and opens it a second market", () => {
	const built = (population: number) =>
		Array.from({ length: 12 }, (_, seed) => {
			const { houses } = SPRAWL_LAYOUT.layout({
				town: { ...large, population, seed },
				ground: land,
				roads: [],
			})
			return (["greatTemple", "market"] as const).map(
				(wanted) => houses.filter(({ kind }) => kind === wanted).length,
			)
		})
	expect(built(20_000).every(([temples]) => temples === 0)).toBe(true)
	const cities = built(300_000)
	expect(Math.max(...cities.map(([temples]) => temples))).toBe(1)
	expect(Math.max(...cities.map(([, markets]) => markets))).toBe(2)
})

it("fills open squares with stalls, which no house stands among", () => {
	const towns = Array.from({ length: 12 }, (_, seed) =>
		SPRAWL_LAYOUT.layout({
			town: { ...large, population: 150_000, style: "pyramid", seed },
			ground: land,
			roads: [],
		}),
	)
	const wells = towns.map(({ houses }) =>
		houses.filter(({ kind }) => kind === "well"),
	)
	expect(Math.max(...wells.map(({ length }) => length))).toBe(2)
	for (const [town, { houses }] of towns.entries()) {
		expect(
			houses.filter(({ kind }) => kind === "stall").length,
		).toBeGreaterThan(3)
		for (const well of wells[town])
			for (const { at, kind } of houses)
				if (kind === "gable")
					expect(
						Math.hypot(at[1] - well.at[1], at[2] - well.at[2]) / HOUSE,
					).toBeGreaterThan(0.5)
	}
})
