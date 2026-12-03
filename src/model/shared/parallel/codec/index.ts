import type {
	Described,
	DescribeParams,
	DescribeState,
	GrowableSharedBuffer,
	RestoreParams,
	TypedArrayName,
	WriteParams,
} from "@/model/shared/parallel/codec/types"

const HEADER_BYTES = 16
const ALIGN = 8

const CONSTRUCTORS = {
	Float32Array,
	Float64Array,
	Int8Array,
	Int16Array,
	Int32Array,
	Uint8Array,
	Uint8ClampedArray,
	Uint16Array,
	Uint32Array,
} satisfies Record<TypedArrayName, new (length: number) => ArrayBufferView>

const aligned = (bytes: number) => Math.ceil(bytes / ALIGN) * ALIGN

function describe({ value, state }: DescribeParams): Described {
	if (value === null) return null
	if (value === undefined) return { t: "undef" }
	if (typeof value === "number")
		return Number.isFinite(value) ? value : { t: "num", v: String(value) }
	if (typeof value === "string" || typeof value === "boolean") return value
	if (ArrayBuffer.isView(value)) {
		const kind = value.constructor.name as TypedArrayName
		if (!(kind in CONSTRUCTORS))
			throw new Error(`Cannot encode ${kind} across workers`)
		const offset = state.end
		state.blobs.push({ array: value, offset })
		state.end += aligned(value.byteLength)
		return {
			t: "ta",
			k: kind,
			o: offset,
			n: value.byteLength / (value as Uint8Array).BYTES_PER_ELEMENT,
		}
	}
	if (Array.isArray(value))
		return {
			t: "arr",
			v: value.map((item) => describe({ value: item, state })),
		}
	if (value instanceof Map)
		return {
			t: "map",
			v: [...value].map(([key, item]) => [
				describe({ value: key, state }),
				describe({ value: item, state }),
			]),
		}
	if (value instanceof Set)
		return {
			t: "set",
			v: [...value].map((item) => describe({ value: item, state })),
		}
	if (typeof value === "object")
		return {
			t: "obj",
			v: Object.fromEntries(
				Object.entries(value).map(([key, item]) => [
					key,
					describe({ value: item, state }),
				]),
			),
		}
	throw new Error(`Cannot encode ${typeof value} across workers`)
}

function write({ output, value }: WriteParams): void {
	const state: DescribeState = { blobs: [], end: HEADER_BYTES }
	const described = describe({ value, state })
	const meta = new TextEncoder().encode(JSON.stringify(described))
	;(output as GrowableSharedBuffer).grow(aligned(state.end + meta.length))
	const bytes = new Uint8Array(output)
	for (const { array, offset } of state.blobs)
		bytes.set(
			new Uint8Array(array.buffer, array.byteOffset, array.byteLength),
			offset,
		)
	bytes.set(meta, state.end)
	new Uint32Array(output, 0, 2).set([state.end, meta.length])
}

function restore({ described, view }: RestoreParams): unknown {
	if (typeof described !== "object" || described === null) return described
	switch (described.t) {
		case "num":
			return Number(described.v)
		case "undef":
			return undefined
		case "ta": {
			const Ctor = CONSTRUCTORS[described.k]
			const copy = new Ctor(described.n)
			new Uint8Array(copy.buffer).set(
				view.subarray(described.o, described.o + copy.byteLength),
			)
			return copy
		}
		case "arr":
			return described.v.map((item) => restore({ described: item, view }))
		case "set":
			return new Set(
				described.v.map((item) => restore({ described: item, view })),
			)
		case "map":
			return new Map(
				described.v.map(([key, item]) => [
					restore({ described: key, view }),
					restore({ described: item, view }),
				]),
			)
		case "obj":
			return Object.fromEntries(
				Object.entries(described.v).map(([key, item]) => [
					key,
					restore({ described: item, view }),
				]),
			)
	}
}

function read(output: SharedArrayBuffer): unknown {
	const [metaOffset, metaLength] = new Uint32Array(output, 0, 2)
	const view = new Uint8Array(output)
	const described = JSON.parse(
		new TextDecoder().decode(view.slice(metaOffset, metaOffset + metaLength)),
	) as Described
	return restore({ described, view })
}

export const PARALLEL_CODEC = { write, read }
