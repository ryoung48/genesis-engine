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

	const lines = TRADE_FLOWS.layout({ flows: all, r_xyz: world.mesh.r_xyz })
	expect(lines).toHaveLength(all.length)
	for (const { arc, arrow } of lines)
		expect([...arc, ...arrow].every(Number.isFinite)).toBe(true)

	const getProvinceName = (province: number) => `Province ${province}`
	for (const province of trade.network.centers) {
		const labels = TRADE_FLOWS.hover({
			trade,
			province,
			good: null,
			getProvinceName,
		}).map(({ label }) => label)
		expect(labels).toEqual(
			expect.arrayContaining(["Trade", "Local goods", "Goes on to"]),
		)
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
