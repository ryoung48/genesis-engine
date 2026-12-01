import { describe, expect, it } from "vitest"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { RELIGION_SIGILS } from "@/ui/genesis/shared/religion-sigils"
import { SIGIL_COMPOSITION } from "@/ui/heraldry/sigil/composition"
import { SIGIL_GENERATOR } from "@/ui/heraldry/sigil/generator"
import type { SigilNode } from "@/ui/heraldry/sigil/types"
import { SIGIL_VARIANTS } from "@/ui/heraldry/sigil/variants"

describe("religion sigil families", () => {
	it("preserves the complete family scaffold and decoration anchors", () => {
		for (let index = 0; index < 30; index++) {
			const tree = SIGIL_COMPOSITION.build({
				seed: `family:${index}`,
				complexity: "complex",
				root: "mixed",
			})
			const scaffold: SigilNode[] = []
			const leaves: SigilNode[] = []
			function visit(node: SigilNode) {
				if (node.children.length) scaffold.push(node)
				else leaves.push(node)
				for (const child of node.children) visit(child)
			}
			visit(tree)
			const structure = scaffold.map(({ children, ...node }) => ({
				...node,
				children: [...children],
			}))
			const anchors = leaves.map(({ x, y, rotation, flipY }) => ({
				x,
				y,
				rotation,
				flipY,
			}))
			SIGIL_VARIANTS.apply({
				root: tree,
				seed: `religion:${index}`,
				complexity: "complex",
			})
			for (const [position, node] of scaffold.entries())
				expect(node).toEqual(structure[position])
			for (const [position, { x, y, rotation, flipY }] of leaves.entries())
				expect({ x, y, rotation, flipY }).toEqual(anchors[position])
		}
	})
	it("gives the solar preview visibly different secondary compositions", () => {
		const siblings = Array.from({ length: 9 }, (_, index) =>
			SIGIL_GENERATOR.family({
				family: "solar",
				seed: index === 0 ? "faiths" : `faiths:${index + 1}`,
				complexity: "regular",
				root: "mixed",
			}),
		)
		expect(
			new Set(siblings.map((sibling) => JSON.stringify(sibling.parts))).size,
		).toBeGreaterThanOrEqual(6)
		expect(
			new Set(siblings.map((sibling) => sibling.parts.length)).size,
		).toBeGreaterThan(1)
	})
	it("retains the family core while varying siblings", () => {
		const family = "solar"
		const base = SIGIL_GENERATOR.sample({
			seed: `religion-family:${family}`,
			complexity: "regular",
			root: "circle",
		})
		const siblings = Array.from({ length: 12 }, (_, index) =>
			SIGIL_GENERATOR.family({
				family,
				seed: `religion-${index}`,
				complexity: "regular",
				root: "circle",
			}),
		)
		for (const sibling of siblings) {
			expect(sibling.root).toBe(base.root)
			expect(sibling.parts[0]).toEqual(base.parts[0])
			expect(Number(sibling.viewBox.split(" ")[2])).toBeGreaterThan(0)
		}
		expect(
			new Set(siblings.map((sibling) => JSON.stringify(sibling.parts))).size,
		).toBeGreaterThan(1)
		expect(
			SIGIL_GENERATOR.family({
				family,
				seed: "religion-0",
				complexity: "regular",
				root: "circle",
			}),
		).toEqual(siblings[0])
	})
	it("uses independent bases for unrelated families", () => {
		const variants = ["solar", "lunar", "oceanic", "ancestral"].map((family) =>
			SIGIL_GENERATOR.family({
				family,
				seed: "same-religion",
				complexity: "regular",
				root: "mixed",
			}),
		)
		expect(
			new Set(variants.map((variant) => JSON.stringify(variant.parts))).size,
		).toBe(4)
	})
	it("preserves the paired decorations of a symmetric contact", () => {
		const design = SIGIL_GENERATOR.family({
			family: "solar",
			seed: "sibling",
			complexity: "regular",
			root: "contact",
		})
		const half = (design.parts.length - 1) / 2
		const left = design.parts.slice(1, half + 1)
		const right = design.parts.slice(half + 1)
		expect(left.map((part) => part.motif)).toEqual(
			right.map((part) => part.motif),
		)
		expect(left.map((part) => part.scale)).toEqual(
			right.map((part) => part.scale),
		)
	})
	it("namespaces procedural family IDs by world seed and leaves missing families ungrouped", () => {
		const world = {
			params: { seed: 101 },
			religionFamilies: new Int32Array([0, 0, 1, -1]),
			isEarthImport: false,
		} as SerializedGenesisWorld
		const keys = [0, 1, 2, 3, 4].map((religionId) =>
			RELIGION_SIGILS.family({
				world,
				religionId,
				religionKey: String(religionId),
				earthFamilies: null,
			}),
		)
		expect(keys[0]).toBe(keys[1])
		expect(keys[0]).not.toBe(keys[2])
		expect(keys.slice(3)).toEqual([null, null])
		expect(
			RELIGION_SIGILS.family({
				world: { ...world, params: { ...world.params, seed: 102 } },
				religionId: 0,
				religionKey: "0",
				earthFamilies: null,
			}),
		).not.toBe(keys[0])
	})
	it("uses Earth religion group membership rather than numeric row IDs", () => {
		const world = { isEarthImport: true } as SerializedGenesisWorld
		const earthFamilies = new Map([
			["catholic", "christian"],
			["orthodox", "christian"],
			["sunni", "muslim"],
		])
		const families = ["catholic", "orthodox", "sunni", "unknown"].map(
			(religionKey) =>
				RELIGION_SIGILS.family({
					world,
					religionId: 0,
					religionKey,
					earthFamilies,
				}),
		)
		expect(families).toEqual([
			"earth:christian",
			"earth:christian",
			"earth:muslim",
			null,
		])
	})
})
