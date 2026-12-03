import { describe, expect, it } from "vitest"
import { PARALLEL_CODEC } from "@/model/shared/parallel/codec"
import type { GrowableSharedBufferConstructor } from "@/model/shared/parallel/codec/types"

function growable(): SharedArrayBuffer {
	return new (SharedArrayBuffer as unknown as GrowableSharedBufferConstructor)(
		0,
		{ maxByteLength: 1 << 20 },
	)
}

describe("background stage codec", () => {
	it("round-trips typed arrays and plain structures through shared memory", () => {
		const value = {
			ints: Int32Array.from([1, -2, 3]),
			floats: Float32Array.from([0.5, Number.NaN]),
			bytes: new Uint8Array(5).fill(7),
			nested: { list: [1, "two", null, undefined, true], inf: -Infinity },
			map: new Map([[1, new Float64Array([2.5])]]),
			set: new Set(["a", "b"]),
		}
		const output = growable()
		PARALLEL_CODEC.write({ output, value })
		const copy = PARALLEL_CODEC.read(output) as typeof value
		expect(copy.ints).toEqual(value.ints)
		expect(copy.floats[0]).toBe(0.5)
		expect(copy.floats[1]).toBeNaN()
		expect(copy.bytes).toEqual(value.bytes)
		expect(copy.nested).toEqual(value.nested)
		expect(copy.map).toEqual(value.map)
		expect(copy.set).toEqual(value.set)
		expect(copy.ints.buffer).not.toBeInstanceOf(SharedArrayBuffer)
	})
})
