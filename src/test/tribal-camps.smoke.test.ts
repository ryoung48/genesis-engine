import { expect, it } from "vitest"
import { PASTA } from "@/model/climate/classification/pasta"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { PROVINCE_STATUS } from "@/model/history/record/status"
import { MESH } from "@/model/mesh"
import { RNG } from "@/model/shared/random/rng"
import { CAMPS } from "@/ui/genesis/renderer/settlement-sprawl/camps"
import type { SprawlGround } from "@/ui/genesis/renderer/settlement-sprawl/ground/types"
import { WAYMARK_SCENES } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/scenes"

const mesh = MESH.buildSphereMesh({
	n: 20_000,
	jitter: 0.5,
	rng: RNG.createRng({ seed: 1 }),
})
const { numRegions, r_xyz, adjOffset, adjList } = mesh
/** One state holds the north, and nobody the south. */
const regionProvince = Int32Array.from({ length: numRegions }, (_, r) =>
	r_xyz[3 * r + 2] > 0 ? 0 : 1,
)
const status = Uint8Array.of(
	PROVINCE_STATUS.code.state,
	PROVINCE_STATUS.code.stateless,
)
const ground = {
	world: {
		mesh,
		isLand: new Uint8Array(numRegions).fill(1),
		topography: new Uint8Array(numRegions).fill(CLASSIFICATION.topoFlat),
		pastaClimate: new Uint8Array(numRegions).fill(
			PASTA.pastaLabels.indexOf("Aha"),
		),
		provinces: { regionProvince },
	},
	rivers: null,
	network: null,
} as unknown as SprawlGround
const camps = [
	...CAMPS.find({ ground, status, waymarks: new Map() }).values(),
].flat()

it("pitches camps in stateless land along the border of a state", () => {
	expect(camps.length).toBeGreaterThan(5)
	for (const { seed, land } of camps) {
		expect(regionProvince[seed]).toBe(1)
		expect(
			adjList
				.subarray(adjOffset[seed], adjOffset[seed + 1])
				.some((other) => regionProvince[other] === 0),
		).toBe(true)
		expect(land).toBe("desert")
	}
})

it("builds camps as the local people do, on land that the style decides", () => {
	const kinds = (style: "yurt" | "norse" | "lodge") =>
		WAYMARK_SCENES.choices({
			theme: "camp",
			style,
			land: "steppe",
			way: "herd",
		}).flatMap(({ props }) => props.map(({ kind }) => kind))
	expect(kinds("yurt")).toContain("felt")
	expect(kinds("norse")).toContain("booth")
	expect(kinds("lodge")).toContain("tipi")
	expect(kinds("lodge")).not.toContain("horse")
})

it("keeps herds only in the camps of herders", () => {
	const kinds = (way: "forage" | "farm" | "herd") =>
		WAYMARK_SCENES.choices({
			theme: "camp",
			style: "yurt",
			land: "steppe",
			way,
		}).flatMap(({ props }) => props.map(({ kind }) => kind))
	expect(kinds("herd")).toContain("horse")
	for (const kind of ["horse", "cattle", "wagon"]) {
		expect(kinds("forage")).not.toContain(kind)
		expect(kinds("farm")).not.toContain(kind)
	}
	expect(kinds("forage")).toContain("hideRack")
	expect(kinds("farm")).toContain("garden")
})

it("gives foragers shelters that are quick to raise", () => {
	const kinds = (style: "yurt" | "lodge") =>
		WAYMARK_SCENES.choices({
			theme: "camp",
			style,
			land: "steppe",
			way: "forage",
		}).flatMap(({ props }) => props.map(({ kind }) => kind))
	expect(kinds("yurt")).toContain("windbreak")
	expect(kinds("yurt")).not.toContain("felt")
	expect(kinds("lodge")).toContain("tipi")
})

it("has a camp to draw for every kind of land", () => {
	for (const land of [
		"desert",
		"steppe",
		"savanna",
		"jungle",
		"woods",
		"taiga",
		"tundra",
		"ice",
		"highland",
		"marsh",
	] as const)
		expect(
			WAYMARK_SCENES.choices({ theme: "camp", style: "gabled", land }).length,
		).toBeGreaterThan(1)
})
