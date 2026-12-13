import { GOODS } from "@/model/society/economy/goods"
import type { Manufactures } from "@/model/society/economy/manufactures/types"
import { MANUFACTURES_VIEW } from "@/ui/genesis/shared/manufactures-view"
import type {
	ManufacturesView,
	ManufacturesViewOption,
} from "@/ui/genesis/shared/manufactures-view/types"
import { MARKET_DISPLAY } from "@/ui/genesis/shared/market-display"
import type {
	TradeFlow,
	TradeFlowArc,
	TradeFlowArcParams,
	TradeFlowArrowParams,
	TradeFlowGood,
	TradeFlowLayoutParams,
	TradeFlowLine,
	TradeFlowPair,
	TradeFlowsParams,
	TradeFlowsView,
} from "@/ui/genesis/shared/trade-flows/types"

const VIEW_PREFIX = "good:"
const TOP_GOODS = 3
// Pairs under 5% of the largest pair add clutter without changing the picture; 2% left about 190 lines on a typical world.
const MIN_SHARE_OF_LARGEST = 0.05
const WIDTHS_PX = [1.5, 2.5, 4, 6]
const ARC_STEP_RAD = 0.04
const MIN_ARC_SEGMENTS = 8
const MAX_ARC_SEGMENTS = 64
const ARC_BULGE = 0.02
const ARROW_POSITION = 0.9
const ARROW_BASE_SIZE = 0.006
const ARROW_SIZE_PER_LEVEL = 0.002
const ARROW_WING_RATIO = 0.6
const STRIDE = 4

function isMode(value: unknown): value is TradeFlowsView {
	return value === "routes" || value === "links"
}

function isView(value: unknown): value is ManufacturesView {
	if (value === "all") return true
	return (
		typeof value === "string" &&
		value.startsWith(VIEW_PREFIX) &&
		GOODS.all.some((good) => good.key === value.slice(VIEW_PREFIX.length))
	)
}

function pairs(manufactures: Manufactures): TradeFlowPair[] {
	const result: TradeFlowPair[] = []
	for (let market = 0; market < manufactures.marketCount; market++)
		for (
			let link = manufactures.linkOffset[market];
			link < manufactures.linkOffset[market + 1];
			link++
		) {
			const neighbour = manufactures.linkList[link]
			if (market < neighbour) result.push({ market, neighbour, link })
		}
	return result
}

function options(
	manufactures: Manufactures | undefined,
): ManufacturesViewOption[] {
	const G = manufactures?.goodCount ?? 0
	const flowing = new Set<number>()
	if (manufactures)
		for (let i = 0; i < manufactures.flow.length; i++)
			if (manufactures.flow[i] !== 0) flowing.add(i % G)
	return [
		{ value: "all", label: "All goods", rgb: null },
		...[...flowing]
			.sort((a, b) => GOODS.all[a].name.localeCompare(GOODS.all[b].name))
			.map((g) => ({
				value: `${VIEW_PREFIX}${GOODS.all[g].key}` as const,
				label: GOODS.all[g].name,
				rgb: GOODS.all[g].color,
			})),
	]
}

function pairFlow({
	manufactures,
	pair,
	good,
}: {
	manufactures: Manufactures
	pair: TradeFlowPair
	good: number | null
}): TradeFlow | null {
	const G = manufactures.goodCount
	const { market, neighbour, link } = pair
	const goods: TradeFlowGood[] = []
	let net = 0
	for (let g = 0; g < G; g++) {
		if (good !== null && g !== good) continue
		const amount = manufactures.flow[link * G + g]
		if (amount === 0) continue
		const exporter = amount > 0 ? market : neighbour
		const price = manufactures.price[exporter * G + g]
		const value = amount * price
		net += value
		goods.push({ good: g, value, price })
	}
	if (net === 0) return null
	const outward = net > 0
	const carried = goods
		.filter((entry) => entry.value > 0 === outward)
		.map((entry) => ({ ...entry, value: Math.abs(entry.value) }))
		.sort((a, b) => b.value - a.value)
	return {
		from: outward ? market : neighbour,
		to: outward ? neighbour : market,
		fromRegion: -1,
		toRegion: -1,
		value: Math.abs(net),
		dominantGood: carried[0].good,
		goods: carried.slice(0, TOP_GOODS),
	}
}

function routeFlows({
	manufactures,
	good,
}: {
	manufactures: Manufactures
	good: number | null
}): TradeFlow[] {
	const G = manufactures.goodCount
	const M = manufactures.marketCount
	const byPair = new Map<number, TradeFlowGood[]>()
	for (let k = 0; k < manufactures.routeAmount.length; k++) {
		const g = manufactures.routeGood[k]
		if (good !== null && g !== good) continue
		const origin = manufactures.routeOrigin[k]
		const price = manufactures.price[origin * G + g]
		const key = origin * M + manufactures.routeDestination[k]
		const entries = byPair.get(key) ?? []
		entries.push({ good: g, value: manufactures.routeAmount[k] * price, price })
		byPair.set(key, entries)
	}
	return [...byPair].map(([key, entries]) => {
		const carried = entries.sort((a, b) => b.value - a.value)
		return {
			from: Math.floor(key / M),
			to: key % M,
			fromRegion: -1,
			toRegion: -1,
			value: carried.reduce((sum, entry) => sum + entry.value, 0),
			dominantGood: carried[0].good,
			goods: carried.slice(0, TOP_GOODS),
		}
	})
}

function linkFlows({
	manufactures,
	good,
}: {
	manufactures: Manufactures
	good: number | null
}): TradeFlow[] {
	const result: TradeFlow[] = []
	for (const pair of pairs(manufactures)) {
		const flow = pairFlow({ manufactures, pair, good })
		if (flow) result.push(flow)
	}
	return result
}

function compute({ world, good, view }: TradeFlowsParams): TradeFlow[] {
	const manufactures = world.manufactures
	if (!manufactures) return []
	const locations = MARKET_DISPLAY.locations(world)
	const all: TradeFlow[] = []
	const flows =
		view === "routes"
			? routeFlows({ manufactures, good })
			: linkFlows({ manufactures, good })
	for (const flow of flows) {
		const fromRegion = locations[manufactures.marketCenter[flow.from]]
		const toRegion = locations[manufactures.marketCenter[flow.to]]
		if (fromRegion < 0 || toRegion < 0) continue
		all.push({ ...flow, fromRegion, toRegion })
	}
	const largest = all.reduce((max, flow) => Math.max(max, flow.value), 0)
	return all
		.filter((flow) => flow.value >= largest * MIN_SHARE_OF_LARGEST)
		.sort((a, b) => b.value - a.value)
}

function unit(r_xyz: Float32Array, region: number): number[] {
	const x = r_xyz[region * 3]
	const y = r_xyz[region * 3 + 1]
	const z = r_xyz[region * 3 + 2]
	const length = Math.hypot(x, y, z) || 1
	return [x / length, y / length, z / length]
}

function arc({ from, to }: TradeFlowArcParams): TradeFlowArc {
	const dot = from[0] * to[0] + from[1] * to[1] + from[2] * to[2]
	const omega = Math.acos(Math.max(-1, Math.min(1, dot)))
	const segments = Math.max(
		MIN_ARC_SEGMENTS,
		Math.min(MAX_ARC_SEGMENTS, Math.ceil(omega / ARC_STEP_RAD)),
	)
	const sinOmega = Math.sin(omega) || 1
	const bulge = ARC_BULGE * Math.sqrt(omega / Math.PI)
	const points: number[] = []
	for (let i = 0; i <= segments; i++) {
		const t = i / segments
		const a = Math.sin((1 - t) * omega) / sinOmega
		const b = Math.sin(t * omega) / sinOmega
		points.push(
			a * from[0] + b * to[0],
			a * from[1] + b * to[1],
			a * from[2] + b * to[2],
			bulge * Math.sin(Math.PI * t),
		)
	}
	return { points, tipIndex: Math.round(ARROW_POSITION * segments) }
}

function arrow({ points, tipIndex, size }: TradeFlowArrowParams): number[] {
	const at = (i: number) => points.slice(i * STRIDE, i * STRIDE + 3)
	const tip = at(tipIndex)
	const before = at(tipIndex - 1)
	const after = at(tipIndex + 1)
	const radial = Math.hypot(tip[0], tip[1], tip[2]) || 1
	const normal = tip.map((c) => c / radial)
	const along = after.map((c, k) => c - before[k])
	const lift =
		along[0] * normal[0] + along[1] * normal[1] + along[2] * normal[2]
	const tangent = along.map((c, k) => c - lift * normal[k])
	const length = Math.hypot(tangent[0], tangent[1], tangent[2]) || 1
	const direction = tangent.map((c) => c / length)
	const side = [
		normal[1] * direction[2] - normal[2] * direction[1],
		normal[2] * direction[0] - normal[0] * direction[2],
		normal[0] * direction[1] - normal[1] * direction[0],
	]
	const height = points[tipIndex * STRIDE + 3]
	const barb = (sign: number) => {
		const p = tip.map(
			(c, k) =>
				c - direction[k] * size + side[k] * size * ARROW_WING_RATIO * sign,
		)
		const norm = Math.hypot(p[0], p[1], p[2]) || 1
		return [p[0] / norm, p[1] / norm, p[2] / norm, height]
	}
	return [...barb(1), ...tip, height, ...barb(-1)]
}

function layout({ flows, r_xyz }: TradeFlowLayoutParams): TradeFlowLine[] {
	const largest = flows.reduce((max, flow) => Math.max(max, flow.value), 0)
	const levels = WIDTHS_PX.length
	return flows.map((flow) => {
		const level = Math.min(
			levels - 1,
			Math.floor(Math.sqrt(flow.value / largest) * levels),
		)
		const { points, tipIndex } = arc({
			from: unit(r_xyz, flow.fromRegion),
			to: unit(r_xyz, flow.toRegion),
		})
		return {
			flow,
			color: GOODS.all[flow.dominantGood].color,
			widthPx: WIDTHS_PX[level],
			arc: points,
			tipIndex,
			arrow: arrow({
				points,
				tipIndex,
				size: ARROW_BASE_SIZE + ARROW_SIZE_PER_LEVEL * level,
			}),
		}
	})
}

function filterIndex(view: ManufacturesView): number | null {
	const index = MANUFACTURES_VIEW.filterIndex(view)
	return index === null || index < 0 ? null : index
}

export const TRADE_FLOWS = {
	isMode,
	isView,
	options,
	filterIndex,
	compute,
	layout,
}
