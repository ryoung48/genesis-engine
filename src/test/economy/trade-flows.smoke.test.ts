import { expect, it } from "vitest"
import { GOODS } from "@/model/society/economy/goods"
import { TRANSPORT } from "@/model/society/infrastructure/transport"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { WORLD_CACHE } from "@/test/history-run/world-cache"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { TRADE_FLOWS } from "@/ui/genesis/shared/trade-flows"

it("draws and describes the trade of a generated world", () => {
	const world = WORLD_CACHE.generate({
		params: {
			...DEFAULT_WORLD_PARAMS,
			seed: 14963991,
			numPoints: 60_000,
			tideLock: null,
		},
	})
	const trade = TRADE_FLOWS.build({
		...world,
		routes: world.routes ? TRANSPORT.packRoutes(world.routes.routes) : null,
	} as unknown as SerializedGenesisWorld)
	if (!trade) throw new Error("World has no trade")

	const all = TRADE_FLOWS.compute({ trade, good: null })
	const iron = GOODS.byKey("iron")
	const onlyIron = TRADE_FLOWS.compute({ trade, good: iron })
	expect(all.length).toBeGreaterThan(20)
	expect(onlyIron.length).toBeGreaterThan(0)
	expect(onlyIron.length).toBeLessThanOrEqual(all.length)
	expect(onlyIron.every(({ good }) => good === iron)).toBe(true)

	const { r_xyz } = world.mesh
	const layer = TRADE_FLOWS.layer({ trade, good: null, r_xyz })
	expect(layer.lines.length).toBeGreaterThan(20)
	expect(layer.lines.length).toBeLessThanOrEqual(all.length)
	expect(layer.lines.at(-1)?.share).toBe(1)
	for (const { points } of layer.lines)
		expect(points.flat().every(Number.isFinite)).toBe(true)
	expect(layer.dots).toHaveLength(trade.regions.length)
	expect(layer.dots.at(-1)?.share).toBe(1)
	const senders = new Set(all.map(({ fromRegion }) => fromRegion))
	const ends = layer.dots.filter(({ end }) => end)
	expect(ends.length).toBeGreaterThan(0)
	expect(ends.some(({ region }) => senders.has(region))).toBe(false)
	const ironLayer = TRADE_FLOWS.layer({ trade, good: iron, r_xyz })
	for (const { flows, lines } of [
		{ flows: all, lines: layer.lines },
		{ flows: onlyIron, lines: ironLayer.lines },
	]) {
		const arrived = new Set(lines.map(({ toRegion }) => toRegion))
		const key = (point: number[]) => point.map((c) => c.toFixed(6)).join()
		const starts = lines.map(({ points }) => key(points[0]))
		const left = new Set(starts)
		expect(starts.length - left.size).toBeLessThanOrEqual(2)
		for (const { region, position } of layer.dots)
			if (flows.some((f) => f.fromRegion === region || f.toRegion === region))
				expect(arrived.has(region) || left.has(key(position))).toBe(true)
	}
	expect(ironLayer.dots.length).toBeLessThan(layer.dots.length)

	const getProvinceName = (province: number) => `Province ${province}`
	for (const province of trade.network.centers) {
		const rows = TRADE_FLOWS.hover({
			trade,
			province,
			good: null,
			getProvinceName,
		})
		const labels = rows.map(({ label }) => label)
		expect(labels).toEqual(expect.arrayContaining(["Trade", "Local goods"]))
		expect(new Set(labels).size).toBe(labels.length)
		for (const { label, value, color } of rows)
			if (/^(From|To) Province/.test(label)) {
				expect(GOODS.all.some(({ name }) => name === value)).toBe(true)
				expect(color).not.toBeNull()
			}
	}
	const outside = trade.network.nodeOf.indexOf(-1)
	expect(
		TRADE_FLOWS.hover({
			trade,
			province: outside,
			good: null,
			getProvinceName,
		}),
	).toEqual([])
}, 120_000)
