import { describe, expect, it } from "vitest"
import { SIGIL_COMPOSITION } from "@/ui/heraldry/sigil/composition"
import { sigilExtensions } from "@/ui/heraldry/sigil/extensions"
import { SIGIL_GENERATOR } from "@/ui/heraldry/sigil/generator"
import type { SigilComplexity } from "@/ui/heraldry/sigil/types"

describe("expanded sigil shapes", () => {
	it("joins spirals at their outer endpoint with an outward tangent", () => {
		const motif = sigilExtensions.find((entry) => entry.id === "spiral")!
		const coordinates = motif.path
			.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)!
			.map(Number)
		expect(coordinates.slice(0, 2)).toEqual([0, 0])
		expect(coordinates[2]).toBeGreaterThan(0)
		expect(coordinates[3]).toBeCloseTo(0, 12)
		expect(motif.anchors).toEqual([{ x: 0, y: 0, rotation: 180, flipY: 1 }])
		const parent = SIGIL_COMPOSITION.build({
			seed: "spiral-parent",
			complexity: "regular",
			root: "pole",
		})
		const attached = SIGIL_COMPOSITION.decoration({
			parent,
			motif,
			socket: "stick",
			scale: 0.5,
			seed: "spiral-tip",
			complexity: "complex",
		})
		expect(attached.offset).toBe(0)
		expect(attached.children).toEqual([])
	})
	it.each(
		sigilExtensions,
	)("attaches $id branches at its geometric anchors", (motif) => {
		const tree = SIGIL_COMPOSITION.build({
			seed: "shapes",
			root: motif.id,
			complexity: "regular",
		})
		const branches = tree.children.filter((child) => child.socket !== "center")
		expect(
			branches.map(({ x, y, rotation, flipY }) => ({ x, y, rotation, flipY })),
		).toEqual(motif.anchors)
		expect(
			branches.every(
				(child) =>
					child.scale === motif.branchScale &&
					child.socket === motif.branchSocket,
			),
		).toBe(true)
		const centers = tree.children.filter((child) => child.socket === "center")
		expect(
			centers.every(
				(child) =>
					child.x === 0 && child.y === 0 && child.scale === motif.centerScale,
			),
		).toBe(true)
		if (branches.length > 1) {
			const [first, ...rest] = branches
			for (const branch of rest) {
				expect(branch.motif).toEqual(first.motif)
				expect(branch.children).toEqual(first.children)
			}
		}
	})
	it("generates finite, bounded, repeatable designs across the expanded catalog", () => {
		const complexities: SigilComplexity[] = ["simple", "regular", "complex"]
		for (const root of [
			...SIGIL_GENERATOR.motifs.map((motif) => motif.id),
			"mixed",
		]) {
			for (const complexity of complexities) {
				for (let index = 0; index < 8; index++) {
					const params = { seed: `expanded:${index}`, root, complexity }
					const design = SIGIL_GENERATOR.sample(params)
					expect(SIGIL_GENERATOR.sample(params)).toEqual(design)
					const [x, y, width, height] = design.viewBox.split(" ").map(Number)
					expect([x, y, width, height].every(Number.isFinite)).toBe(true)
					expect(width).toBeGreaterThan(0)
					for (const part of design.parts) {
						expect(part.transform.every(Number.isFinite)).toBe(true)
						const radius = part.scale * part.radius
						expect(part.transform[4] - radius).toBeGreaterThanOrEqual(x)
						expect(part.transform[4] + radius).toBeLessThanOrEqual(x + width)
						expect(part.transform[5] - radius).toBeGreaterThanOrEqual(y)
						expect(part.transform[5] + radius).toBeLessThanOrEqual(y + height)
					}
				}
			}
		}
	})
	it("selects every new shape in mixed generation", () => {
		const roots = new Set(
			Array.from(
				{ length: 1500 },
				(_, index) =>
					SIGIL_GENERATOR.sample({
						seed: `mixed:${index}`,
						root: "mixed",
						complexity: "simple",
					}).root,
			),
		)
		for (const motif of sigilExtensions) expect(roots.has(motif.id)).toBe(true)
	})
})
