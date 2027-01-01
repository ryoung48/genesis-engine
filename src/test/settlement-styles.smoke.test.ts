import { expect, it } from "vitest"
import { PASTA } from "@/model/climate/classification/pasta"
import type { WorldFrame } from "@/model/history/world-frame/types"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import type { GovernmentType } from "@/model/society/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { SETTLEMENT_STYLES } from "@/ui/genesis/shared/settlement-styles"
import { GOVERNMENT_LEAN } from "@/ui/genesis/shared/settlement-styles/government-lean"
import type {
	HeritageGraph,
	PeopledWorld,
} from "@/ui/genesis/shared/settlement-styles/heritage-graph/types"
import { STYLE_AFFINITY } from "@/ui/genesis/shared/settlement-styles/style-affinity"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

it("gives Earth settlements the style of their culture's heritage", () => {
	const keys = ["tuscan", "japanese", "ainu", "unknown", "inca", "inuit"]
	const styles = SETTLEMENT_STYLES.byProvince({
		world: {
			isEarthImport: true,
			provinces: { count: 7 },
		} as SerializedGenesisWorld,
		frame: {
			provinceCulture: Int32Array.of(0, 1, 2, 3, -1, 4, 5),
			cultures: keys.map((key, id) => ({
				id,
				key,
				name: key,
				color: [0, 0, 0],
			})),
		} as unknown as WorldFrame,
		heritageByCulture: new Map([
			["tuscan", "latin"],
			["japanese", "japanese_g"],
			["ainu", "japanese_g"],
			["inca", "andean_group"],
			["inuit", "eskaleut"],
		]),
	})
	expect(styles).toEqual([
		"mediterranean",
		"japanese",
		"japanese",
		"gabled",
		"gabled",
		"andean",
		"arctic",
	])
})

const DESERT_STYLES = [
	"domed",
	"mudbrick",
	"thatched",
	"indic",
	"pueblo",
	"towerhouse",
]

/** A straight strip of heritages with one culture of one province each. */
function strip(labels: (typeof PASTA.pastaLabels)[number][]) {
	const count = labels.length
	const each = Int32Array.from(labels, (_, k) => k)
	const near = labels.map((_, k) =>
		[k - 1, k + 1].filter((other) => other >= 0 && other < count),
	)
	const adjOffset = new Int32Array(count + 1)
	for (let k = 0; k < count; k++)
		adjOffset[k + 1] = adjOffset[k] + near[k].length
	const layer = {
		count,
		assignment: each,
		seeds: each,
		adjOffset,
		adjList: Int32Array.from(near.flat()),
	}
	const flat = new Uint8Array(count)
	return {
		params: { seed: 5, planetRadiusKm: 6371 },
		pastaClimate: Uint8Array.from(labels, (label) =>
			PASTA.pastaLabels.indexOf(label),
		),
		mesh: {
			r_xyz: Float32Array.from(
				labels.flatMap((_, k) => [Math.cos(k / 20), Math.sin(k / 20), 0]),
			),
		},
		provinces: { ...layer, regionProvince: each },
		cultures: layer,
		heritages: layer,
		topography: flat,
		vegetation: flat,
		coastal: flat,
		rivers: { visible: flat },
	} as unknown as SerializedGenesisWorld
}

function generatedStyles(world: SerializedGenesisWorld) {
	return SETTLEMENT_STYLES.byProvince({
		world,
		frame: null,
		heritageByCulture: null,
	})
}

it("shares one style across a region of neighbouring generated heritages", () => {
	const styles = generatedStyles(strip(new Array(8).fill("Aha")))
	expect(DESERT_STYLES).toContain(styles[0])
	expect(new Set(styles).size).toBe(1)
	expect(generatedStyles(strip(new Array(8).fill("Aha")))).toEqual(styles)
})

it("lets a generated heritage break from its region when its climate rules the style out", () => {
	const styles = generatedStyles(
		strip(["Aha", "Aha", "Aha", "CFa", "Aha", "Aha", "Aha"]),
	)
	const [region] = styles
	expect(styles.filter((style) => style === region)).toHaveLength(6)
	expect(DESERT_STYLES).not.toContain(styles[3])
})

it("finds terrace building fitter in highlands than on level land", () => {
	const footing = (highland: number) =>
		STYLE_AFFINITY.footing({ style: "andean", highland })
	expect(footing(1)).toBeGreaterThan(1)
	expect(footing(0)).toBeLessThan(1)
	expect(STYLE_AFFINITY.footing({ style: "domed", highland: 1 })).toBe(1)
})

it("lets only styles at home on the ice stand there, snow houses first", () => {
	const fit = (style: SettlementStyle) =>
		STYLE_AFFINITY.fit({ style, climate: "polar" })
	expect(fit("gabled")).toBe(0)
	expect(fit("arctic")).toBeGreaterThan(fit("lodge"))
})

/** Styles of twenty one-heritage regions whose people all live under one kind of rule, or none. */
function ruled({
	climate,
	government,
	base = "gabled",
}: {
	climate: "boreal" | "temperate" | "polar" | "desert"
	government: GovernmentType | null
	// [JUSTIFICATION] Most cases start from gabled building.
	base?: SettlementStyle
}) {
	const count = 20
	const each = Int32Array.from({ length: count }, (_, k) => k)
	const world = {
		params: { seed: 5 },
		provinces: { count },
		cultures: { assignment: each },
		heritages: { count, assignment: each },
		population: { population: new Float32Array(count).fill(1) },
		nations: {
			assignment: government ? each : new Int32Array(count).fill(-1),
			governmentType: new Uint8Array(count).fill(
				government ? GOVERNMENT_CATALOG.indexOf(government) : 0,
			),
		},
	} as unknown as PeopledWorld
	return GOVERNMENT_LEAN.apply({
		world,
		graph: { climates: new Array(count).fill(climate) } as HeritageGraph,
		regions: [...each],
		styles: new Array(count).fill(base),
	})
}

it("turns many stateless and tribal peoples of cold country to lodges", () => {
	for (const government of [null, "chiefdom"] as const) {
		const styles = ruled({ climate: "boreal", government })
		expect(new Set(styles)).toEqual(new Set(["gabled", "lodge"]))
	}
})

it("leaves snow houses and pueblos standing among tribal peoples", () => {
	for (const [climate, style] of [
		["polar", "arctic"],
		["desert", "pueblo"],
	] as const) {
		const styles = ruled({ climate, government: "chiefdom", base: style })
		expect(styles.filter((other) => other === style).length).toBeGreaterThan(0)
		expect(styles).not.toContain("gabled")
	}
	expect(
		ruled({ climate: "polar", government: null, base: "arctic" }),
	).toContain("arctic")
})

it("keeps a style where the climate or the government gives no reason to change", () => {
	const unchanged = new Array(20).fill("gabled")
	expect(ruled({ climate: "temperate", government: null })).toEqual(unchanged)
	expect(ruled({ climate: "boreal", government: "feudal_monarchy" })).toEqual(
		unchanged,
	)
})

it("turns many republics in temperate country to mediterranean building", () => {
	const styles = ruled({
		climate: "temperate",
		government: "oligarchic_republic",
	})
	expect(styles).toContain("mediterranean")
})
