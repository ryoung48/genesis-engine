import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { deserialize } from "node:v8"
import { deflateSync } from "node:zlib"
import { it } from "vitest"
import { NATIONS } from "@/model/history/sim/nations"
import type { ComputeNationsParams } from "@/model/history/sim/nations/types"
import { TARGET_PROFILE } from "@/model/history/sim/targets"
import { TECH_LEVEL } from "@/model/society/tech-level"

const ROOT =
	"C:/Users/rayou/AppData/Local/Temp/claude/8715bf318cd00fbe/78124f03-29c3-4986-b0fd-cbe13f489bce/scratchpad"
const IN = `${ROOT}/realm-inputs`
const OUT =
	"C:/Users/rayou/AppData/Local/Temp/claude/e6762a12008c06db/f8567d4c-0313-4314-83e3-4fc510d5dee7/scratchpad/realm-part"
const VARIANTS = (process.env.MERGE_VARIANTS ?? "base,P").split(",")
const B = TARGET_PROFILE.bucketCount
const bucket = (size: number) => TARGET_PROFILE.bucketOf({ size })

const CRC = Array.from({ length: 256 }, (_, n) => {
	let c = n
	for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
	return c >>> 0
})
function crc32(buf: Buffer) {
	let c = 0xffffffff
	for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8)
	return (c ^ 0xffffffff) >>> 0
}
function chunk(type: string, data: Buffer) {
	const len = Buffer.alloc(4)
	len.writeUInt32BE(data.length)
	const td = Buffer.concat([Buffer.from(type), data])
	const crc = Buffer.alloc(4)
	crc.writeUInt32BE(crc32(td))
	return Buffer.concat([len, td, crc])
}
function png(path: string, w: number, h: number, rgb: Uint8Array) {
	const raw = Buffer.alloc((w * 3 + 1) * h)
	for (let y = 0; y < h; y++)
		Buffer.from(rgb.buffer, y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1)
	const ihdr = Buffer.alloc(13)
	ihdr.writeUInt32BE(w, 0)
	ihdr.writeUInt32BE(h, 4)
	ihdr[8] = 8
	ihdr[9] = 2
	writeFileSync(
		path,
		Buffer.concat([
			Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
			chunk("IHDR", ihdr),
			chunk("IDAT", deflateSync(raw)),
			chunk("IEND", Buffer.alloc(0)),
		]),
	)
}

function pixelProvinces(params: ComputeNationsParams, w: number, h: number) {
	const r = params.r_xyz
	const regionProvince = params.provinces.regionProvince
	const G = 360
	const grid = Array.from({ length: G * (G / 2) }, (): number[] => [])
	const cell = (lon: number, lat: number) => [
		Math.min(G - 1, Math.floor(((lon + Math.PI) / (2 * Math.PI)) * G)),
		Math.min(G / 2 - 1, Math.floor(((lat + Math.PI / 2) / Math.PI) * (G / 2))),
	]
	for (let i = 0; i < r.length / 3; i++) {
		const [gx, gy] = cell(
			Math.atan2(r[3 * i + 1], r[3 * i]),
			Math.asin(Math.max(-1, Math.min(1, r[3 * i + 2]))),
		)
		grid[gy * G + gx].push(i)
	}
	const out = new Int32Array(w * h)
	for (let y = 0; y < h; y++) {
		const lat = Math.PI / 2 - ((y + 0.5) / h) * Math.PI
		for (let x = 0; x < w; x++) {
			const lon = -Math.PI + ((x + 0.5) / w) * 2 * Math.PI
			const px = Math.cos(lat) * Math.cos(lon)
			const py = Math.cos(lat) * Math.sin(lon)
			const pz = Math.sin(lat)
			const [gx, gy] = cell(lon, lat)
			let best = -1
			let bestDot = -2
			const span = Math.abs(lat) > 1.3 ? 12 : Math.abs(lat) > 1 ? 4 : 2
			for (let dy = -2; dy <= 2; dy++) {
				const yy = gy + dy
				if (yy < 0 || yy >= G / 2) continue
				for (let dx = -span; dx <= span; dx++)
					for (const i of grid[yy * G + ((gx + dx + G) % G)]) {
						const d = px * r[3 * i] + py * r[3 * i + 1] + pz * r[3 * i + 2]
						if (d > bestDot) {
							bestDot = d
							best = i
						}
					}
			}
			out[y * w + x] = best < 0 ? -2 : regionProvince[best]
		}
	}
	return out
}

it("split variants", () => {
	mkdirSync(OUT, { recursive: true })
	const results: Record<string, unknown>[] = []
	for (const file of readdirSync(IN)
		.filter((f) => f.endsWith(".bin"))
		.sort()) {
		const { seed, techLevel, params } = deserialize(
			readFileSync(`${IN}/${file}`),
		) as {
			seed: number
			techLevel: number
			params: ComputeNationsParams
		}
		const n = params.provinces.count
		const { adjOffset, adjList } = params.provinces
		const active = Uint8Array.from({ length: n }, (_, p) =>
			!params.provinces.desolate[p] &&
			(!params.activeMask || params.activeMask[p])
				? 1
				: 0,
		)
		const held = active.reduce((a, b) => a + b, 0)
		const plan = [
			...TECH_LEVEL.sizePlan({ leaderLevel: techLevel }).percentages,
		].reverse()
		const pixels = pixelProvinces(params, 3000, 1500)
		for (const variant of VARIANTS) {
			process.env.REALM_EXP = variant
			const t0 = performance.now()
			const nations = NATIONS.computeNations(params)
			const ms = performance.now() - t0
			const land = new Array(B).fill(0)
			const count = new Array(B).fill(0)
			let assigned = 0
			for (let k = 0; k < nations.count; k++) {
				const s = nations.size[k]
				if (s <= 0) continue
				land[bucket(s)] += s
				count[bucket(s)]++
				assigned += s
			}
			const members = Array.from({ length: nations.count }, (): number[] => [])
			for (let p = 0; p < n; p++)
				if (nations.assignment[p] >= 0) members[nations.assignment[p]].push(p)
			let internal = 0
			let edges = 0
			let split = 0
			let pockets = 0
			let strictPockets = 0
			let coastalPockets = 0
			for (let k = 0; k < nations.count; k++) {
				const m = members[k]
				if (m.length >= 10)
					for (const p of m)
						for (let j = adjOffset[p]; j < adjOffset[p + 1]; j++) {
							edges++
							if (nations.assignment[adjList[j]] === k) internal++
						}
				const neighbours = new Set<number>()
				let open = false
				for (const p of m) {
					if (params.coastal[p]) open = true
					for (let j = adjOffset[p]; j < adjOffset[p + 1]; j++) {
						const q = adjList[j]
						const o = nations.assignment[q]
						if (o === k) continue
						if (o < 0 && !params.provinces.desolate[q]) open = true
						else if (o >= 0) neighbours.add(o)
					}
				}
				if (!open && neighbours.size === 1) pockets++
				let landOpen = false
				const landNeighbours = new Set<number>()
				for (const p of m)
					for (let j = adjOffset[p]; j < adjOffset[p + 1]; j++) {
						const q = adjList[j]
						const o = nations.assignment[q]
						if (o === k || params.provinces.desolate[q]) continue
						if (o < 0) landOpen = true
						else landNeighbours.add(o)
					}
				if (!landOpen && landNeighbours.size === 1 && m.length < 50) {
					strictPockets++
					if (open) coastalPockets++
				}
				if (m.length > 1) {
					const seen = new Set([m[0]])
					const q = [m[0]]
					while (q.length) {
						const c = q.pop()!
						for (let j = adjOffset[c]; j < adjOffset[c + 1]; j++) {
							const nb = adjList[j]
							if (nations.assignment[nb] === k && !seen.has(nb)) {
								seen.add(nb)
								q.push(nb)
							}
						}
					}
					if (seen.size < m.length) split++
				}
			}
			const pct = (x: number, d: number) => Math.round((1000 * x) / d) / 10
			const coastShare = (test: (s: number) => boolean) => {
				let all = 0
				let coast = 0
				for (let p = 0; p < n; p++) {
					const k = nations.assignment[p]
					if (k < 0 || !test(nations.size[k])) continue
					all++
					if (params.coastal[p]) coast++
				}
				return pct(coast, Math.max(1, all))
			}
			results.push({
				seed,
				techLevel,
				variant,
				ms: Math.round(ms),
				statelessHeld: pct(held - assigned, held),
				wrongBucket:
					Math.round(
						500 * land.reduce((s, x, b) => s + Math.abs(x / held - plan[b]), 0),
					) / 10,
				wrongRealm:
					Math.round(
						500 *
							land.reduce(
								(s, x, b) => s + Math.abs(x / Math.max(1, assigned) - plan[b]),
								0,
							),
					) / 10,
				realmShares: land.map((x) => pct(x, Math.max(1, assigned))),
				plan: plan.map((x) => Math.round(1000 * x) / 10),
				shares: land.map((x) => pct(x, held)),
				count,
				realms: nations.count,
				internalLinks10: pct(internal, Math.max(1, edges)),
				splitRealms: split,
				pockets,
				strictPockets,
				coastalPockets,
				coastSmall: coastShare((x) => x < 10),
				coastLarge: coastShare((x) => x >= 25),
				large: Array.from(nations.size)
					.filter((x) => x >= 101)
					.sort((a, b) => b - a),
			})
			const W = 3000
			const H = 1500
			const rgb = new Uint8Array(W * H * 3)
			const realmAt = (i: number) =>
				pixels[i] >= 0 ? nations.assignment[pixels[i]] : -3
			for (let i = 0; i < W * H; i++) {
				const p = pixels[i]
				let c: number[]
				if (p < 0) c = [20, 40, 80]
				else if (params.provinces.desolate[p]) c = [45, 45, 45]
				else if (nations.assignment[p] >= 0) {
					const h =
						(Math.imul(nations.seeds[nations.assignment[p]] + 7, 2654435761) >>>
							0) /
						4294967296
					const hue = h * 6
					const f = hue - Math.floor(hue)
					const v = [
						[1, f, 0],
						[1 - f, 1, 0],
						[0, 1, f],
						[0, 1 - f, 1],
						[f, 0, 1],
						[1, 0, 1 - f],
					][Math.floor(hue) % 6]
					c = v.map((x) => 70 + Math.round(x * 170))
				} else if (active[p]) c = [215, 215, 215]
				else c = [110, 100, 85]
				const x = i % W
				const y = Math.floor(i / W)
				const here = realmAt(i)
				if (
					here >= 0 &&
					((x + 1 < W && realmAt(i + 1) !== here) ||
						(y + 1 < H && realmAt(i + W) !== here))
				)
					c = [0, 0, 0]
				rgb.set(c, i * 3)
			}
			for (let ty = 0; ty < 2; ty++)
				for (let tx = 0; tx < 2; tx++) {
					const tile = new Uint8Array((W / 2) * (H / 2) * 3)
					for (let y = 0; y < H / 2; y++)
						tile.set(
							rgb.subarray(
								((ty * H) / 2 + y) * W * 3 + ((tx * W) / 2) * 3,
								((ty * H) / 2 + y) * W * 3 + ((tx * W) / 2 + W / 2) * 3,
							),
							y * (W / 2) * 3,
						)
					png(
						`${OUT}/map-${seed}-${techLevel}-${variant}-${ty}${tx}.png`,
						W / 2,
						H / 2,
						tile,
					)
				}
		}
		writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 1))
	}
	process.env.REALM_EXP = ""
}, 1_800_000)
