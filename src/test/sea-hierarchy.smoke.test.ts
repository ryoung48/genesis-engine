import { expect, it } from "vitest"
import { SEA_HIERARCHY } from "@/model/society/infrastructure/trade/routing/sea/hierarchy"

it("links minor ports toward their nearest major port and adds a spanner backbone between major ports", () => {
	const pairs = SEA_HIERARCHY.pairs({
		count: 5,
		edges: [
			[0, 2],
			[1, 3],
			[2, 3],
			[3, 4],
		],
		lengths: [1, 1, 5, 1],
		roots: new Uint8Array([1, 1, 0, 0, 0]),
		stretch: 2,
	})
	expect(pairs).toEqual([
		[0, 1],
		[0, 2],
		[1, 3],
		[3, 4],
	])
})

it("roots a single major port and skips the backbone", () => {
	expect(
		SEA_HIERARCHY.pairs({
			count: 3,
			edges: [
				[0, 1],
				[1, 2],
				[0, 2],
			],
			lengths: [1, 1, 3],
			roots: new Uint8Array([1, 0, 0]),
			stretch: 2,
		}),
	).toEqual([
		[0, 1],
		[1, 2],
	])
})

it("gives waters that no crossing joins a root of their own", () => {
	expect(
		Array.from(
			SEA_HIERARCHY.roots({
				edges: [
					[0, 1],
					[2, 3],
				],
				flags: new Uint8Array([1, 0, 0, 0, 0]),
				weights: [9, 1, 2, 3, 1],
			}),
		),
	).toEqual([1, 0, 0, 1, 1])
})
