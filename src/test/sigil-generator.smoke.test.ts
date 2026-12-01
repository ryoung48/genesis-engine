import { createHash } from "node:crypto"
import { describe, expect, it, vi } from "vitest"
import { sigilCompositionReference } from "@/test/fixtures/sigil-composition"
import { SIGIL_COMPOSITION } from "@/ui/heraldry/sigil/composition"
import { SIGIL_GENERATOR } from "@/ui/heraldry/sigil/generator"
import type { SigilNode } from "@/ui/heraldry/sigil/types"

vi.mock("@/ui/heraldry/sigil/extensions", () => ({ sigilExtensions: [] }))

function snapshot(root: SigilNode): string {
	const nodes: (string | number)[][] = []
	function visit(node: SigilNode) {
		nodes.push([
			node.motif.id,
			node.socket,
			node.level,
			node.scale,
			node.totalScale,
			node.offset,
			node.x,
			node.y,
			node.rotation,
			node.flipY,
			node.children.length,
		])
		for (const child of node.children) visit(child)
	}
	visit(root)
	return JSON.stringify(nodes, (key, value) => {
		if (key && typeof value === "number") return Number(value.toFixed(10))
		return value
	})
}

describe("sigil composition source parity", () => {
	it.each(
		sigilCompositionReference.cases,
	)("matches $input.root / $input.complexity / $input.seed", ({
		input,
		expected,
	}) => {
		const actual = createHash("sha256")
			.update(snapshot(SIGIL_COMPOSITION.build(input)))
			.digest("hex")
		expect(actual).toBe(expected)
	})
	it("keeps the crescent's pinned cross centered at one-third scale", () => {
		const design = SIGIL_GENERATOR.sample({
			seed: "3",
			root: "crescent",
			complexity: "regular",
		})
		expect(design.parts[0].motif).toBe("crescent")
		expect(design.parts).toHaveLength(2)
		expect(design.parts[1].motif).toBe("cross")
		for (const part of design.parts.slice(1)) {
			expect(part.transform[4]).toBeCloseTo(0, 10)
			expect(part.transform[5]).toBeCloseTo(0, 10)
		}
		expect(design.parts[1].scale).toBe(1 / 3)
	})
})
