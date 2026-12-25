import { expect, it } from "vitest"
import { PASTA } from "@/model/climate/classification/pasta"
import type { WorldFrame } from "@/model/history/world-frame/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { SETTLEMENT_STYLES } from "@/ui/genesis/shared/settlement-styles"

const NO_CAPITALS: ReadonlySet<number> = new Set()

it("gives Earth settlements the style of their culture, or else of its heritage", () => {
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
		"pagoda",
		"thatched",
		"gabled",
		"gabled",
	])
})

it("builds each generated heritage in one style that suits its main climate", () => {
	const zone = (label: (typeof PASTA.pastaLabels)[number]) =>
		PASTA.pastaLabels.indexOf(label)
	const looks = SETTLEMENT_STYLES.looks({
		world: {
			params: { seed: 5 },
			pastaClimate: Uint8Array.of(
				zone("Aha"),
				zone("Aha"),
				zone("CEa"),
				zone("CFa"),
			),
			provinces: { count: 4, seeds: Int32Array.of(0, 1, 2, 3) },
			cultures: { assignment: Int32Array.of(0, 0, 1, 2) },
			heritages: { count: 2, assignment: Int32Array.of(0, 0, 1) },
		} as unknown as SerializedGenesisWorld,
		frame: null,
		heritageByCulture: null,
		population: new Float32Array(4),
		capitals: NO_CAPITALS,
	}).map(({ style }) => style)
	expect(["domed", "mudbrick"]).toContain(looks[0])
	expect(looks.slice(1, 3)).toEqual([looks[0], looks[0]])
	expect(["lodge", "yurt"]).toContain(looks[3])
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
