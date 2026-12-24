import { GOODS } from "@/model/society/economy/goods"
import { TRADE_NODES } from "@/model/society/economy/trade-nodes"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type {
	AnchorParams,
	TradeFlow,
	TradeFlowArc,
	TradeFlowArcParams,
	TradeFlowArrowParams,
	TradeFlowLayoutParams,
	TradeFlowLine,
	TradeFlowsParams,
	TradeHoverLine,
	TradeHoverParams,
	TradeMap,
} from "@/ui/genesis/shared/trade-flows/types"

const G = GOODS.all.length
const LISTED = 3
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

function anchor({ world, province }: AnchorParams): number {
	const settled = world.settlementRegions?.[province] ?? -1
	return settled >= 0 ? settled : (world.provinces?.seeds[province] ?? -1)
}

// The trade network of the world as displayed, so it follows the towns, roads
// and markets of the selected date.
function build(world: SerializedGenesisWorld): TradeMap | null {
	const { provinces, markets, urbanPopulation, population } = world
	const { goodShares, params } = world
	if (!provinces || !markets || !urbanPopulation || !population || !goodShares)
		return null
	const techLevel = world.techLevel ?? population.techLevel
	const leaderLevel = techLevel.reduce(
		(best, level) => (level > best ? level : best),
		0,
	)
	const places = provinces.seeds.map((_, province) =>
		anchor({ world, province }),
	)
	const network = TRADE_NODES.network({
		provinces,
		places,
		markets,
		population: population.population,
		urbanPopulation,
		routes: world.routes,
		riverId: world.rivers.riverId,
		riverVisible: world.rivers.visible,
		r_xyz: world.mesh.r_xyz,
		planetRadiusKm: params.planetRadiusKm,
	})
	const made = TRADE_NODES.made({
		network,
		goodShares,
		population: population.population,
		techLevel,
		leaderLevel,
	})
	return {
		network,
		made,
		regions: Array.from(network.centers, (province) => places[province]),
		flows: TRADE_NODES.flows({ network, made }),
	}
}

function sum(values: Float64Array): number {
	return values.reduce((total, value) => total + value, 0)
}

function largest(values: Float64Array): number {
	return values.reduce((best, value, g) => (value > values[best] ? g : best), 0)
}

function compute({ trade, good }: TradeFlowsParams): TradeFlow[] {
	const { network, flows, regions } = trade
	return network.links
		.map((link, i) => {
			const carried = flows.carried.subarray(i * G, (i + 1) * G)
			return {
				fromRegion: regions[link.from],
				toRegion: regions[link.to],
				value: good === null ? sum(carried) : carried[good],
				good: good ?? largest(carried),
			}
		})
		.filter(
			({ fromRegion, toRegion, value }) =>
				fromRegion >= 0 && toRegion >= 0 && value > 0,
		)
		.sort((a, b) => b.value - a.value)
}

function list(names: readonly string[]): string {
	const rest = names.length - LISTED
	return `${names.slice(0, LISTED).join(", ")}${rest > 0 ? ` and ${rest} more` : ""}`
}

function percent(share: number): string {
	const value = share * 100
	return `${value < 10 ? value.toFixed(1) : Math.round(value)}%`
}

// What the hovered province's market makes, brings in and sends on; with one
// good chosen, only that good.
function hover({
	trade,
	province,
	good,
	getProvinceName,
}: TradeHoverParams): TradeHoverLine[] {
	const { network, made, flows } = trade
	const node = network.nodeOf[province] ?? -1
	if (node < 0) return []
	const picked = good === null ? GOODS.all : [GOODS.all[good]]
	const total = (values: Float64Array, row: number) =>
		picked.reduce((all, { index }) => all + values[row * G + index], 0)
	const partners = (end: "from" | "to") =>
		network.links
			.flatMap((link, i) => {
				const value = total(flows.carried, i)
				return link[end] === node && value > 0
					? [{ node: link[end === "from" ? "to" : "from"], value }]
					: []
			})
			.sort((a, b) => b.value - a.value)
			.map((partner) => getProvinceName(network.centers[partner.node]))
	let moved = 0
	let world = 0
	network.links.forEach(({ from, to }, i) => {
		const value = total(flows.carried, i)
		world += value * 2
		if (from === node || to === node) moved += value
	})
	const byPrice = (matches: (index: number) => boolean) =>
		picked
			.filter(({ index }) => matches(index))
			.sort(
				(a, b) =>
					flows.passing[node * G + b.index] - flows.passing[node * G + a.index],
			)
			.map(({ name }) => name)
	const own = byPrice((g) => made[node * G + g] > 0)
	const brought = byPrice(
		(g) => made[node * G + g] === 0 && flows.passing[node * G + g] > 0,
	)
	const from = partners("to")
	const to = partners("from")
	return [
		{
			label: "Trade",
			value: world > 0 ? `${percent(moved / world)} of the world's` : "None",
		},
		{ label: "Local goods", value: own.length > 0 ? list(own) : "None" },
		{ label: "Brought in", value: brought.length > 0 ? list(brought) : "None" },
		...(from.length > 0 ? [{ label: "Comes from", value: list(from) }] : []),
		{
			label: "Goes on to",
			value: to.length > 0 ? list(to) : "Nowhere, it is sold here",
		},
	].map((line): TradeHoverLine => ({ ...line, color: null }))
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
	const highest = flows.reduce((max, flow) => Math.max(max, flow.value), 0)
	const levels = WIDTHS_PX.length
	return flows.map((flow) => {
		const level = Math.min(
			levels - 1,
			Math.floor(Math.sqrt(flow.value / highest) * levels),
		)
		const { points, tipIndex } = arc({
			from: unit(r_xyz, flow.fromRegion),
			to: unit(r_xyz, flow.toRegion),
		})
		return {
			color: GOODS.all[flow.good].color,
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

export const TRADE_FLOWS = { build, compute, hover, layout }
