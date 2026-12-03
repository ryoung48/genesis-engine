import { expect, it } from "vitest"
import { SPANNING_TREE } from "@/model/shared/spanning-tree"

it("attaches every non-root to its nearest connected point, growing outward from the roots", () => {
	const flatPoints = [0, 0, 10, 0, 1, 0, 3, 0, 11, 1, 30, 0]
	const roots = new Uint8Array([1, 1, 0, 0, 0, 0])
	const edges = SPANNING_TREE.grow({ flatPoints, roots })
	expect(edges).toEqual([
		[0, 2],
		[1, 4],
		[2, 3],
		[4, 5],
	])
})

it("returns no edges when every point is a root", () => {
	expect(
		SPANNING_TREE.grow({
			flatPoints: [0, 0, 1, 1],
			roots: new Uint8Array([1, 1]),
		}),
	).toEqual([])
})
