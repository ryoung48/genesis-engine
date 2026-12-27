import { expect, it } from "vitest"
import { PASTA } from "@/model/climate/classification/pasta"
import type { WorldFrame } from "@/model/history/world-frame/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { SETTLEMENT_STYLES } from "@/ui/genesis/shared/settlement-styles"

const NO_CAPITALS: ReadonlySet<number> = new Set()

it("gives Earth settlements the style of their culture's heritage", () => {
	const keys = ["tuscan", "japanese", "ainu", "unknown"]
	const looks = SETTLEMENT_STYLES.looks({
		world: { isEarthImport: true } as SerializedGenesisWorld,
		frame: {
			provinceCulture: Int32Array.of(0, 1, 2, 3, -1),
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
		]),
		population: new Float32Array(5),
		capitals: NO_CAPITALS,
	})
	expect(looks.map(({ style }) => style)).toEqual([
		"mediterranean",
		"japanese",
		"japanese",
		"gabled",
		"gabled",
	])
})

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
	const count = world.provinces?.count ?? 0
	return SETTLEMENT_STYLES.looks({
		world,
		frame: null,
		heritageByCulture: null,
		population: new Float32Array(count),
		capitals: NO_CAPITALS,
	}).map(({ style }) => style)
}

it("shares one style across a region of neighbouring generated heritages", () => {
	const styles = generatedStyles(strip(new Array(8).fill("Aha")))
	expect(["domed", "mudbrick", "thatched", "indic"]).toContain(styles[0])
	expect(new Set(styles).size).toBe(1)
	expect(generatedStyles(strip(new Array(8).fill("Aha")))).toEqual(styles)
})

it("lets a generated heritage break from its region when its climate rules the style out", () => {
	const styles = generatedStyles(
		strip(["Aha", "Aha", "Aha", "CFa", "Aha", "Aha", "Aha"]),
	)
	const [region] = styles
	expect(styles.filter((style) => style === region)).toHaveLength(6)
	expect(["domed", "mudbrick", "thatched", "indic"]).not.toContain(styles[3])
})

it("walls large towns, and capitals at a smaller size", () => {
	const looks = SETTLEMENT_STYLES.looks({
		world: { isEarthImport: true } as SerializedGenesisWorld,
		frame: null,
		heritageByCulture: null,
		population: Float32Array.of(6_000, 6_000, 40_000, 500),
		capitals: new Set([1, 3]),
	})
	expect(looks.map(({ walled }) => walled)).toEqual([false, true, true, false])
})
