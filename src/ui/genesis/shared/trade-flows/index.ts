import type { Vec3 } from "@/model/shared/math/vec3/types"
import { GOODS } from "@/model/society/economy/goods"
import { TRADE_NODES } from "@/model/society/economy/trade-nodes"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type {
	AnchorParams,
	MuteParams,
	TradeFlow,
	TradeFlowCurveParams,
	TradeFlowDot,
	TradeFlowLayer,
	TradeFlowLayerParams,
	TradeFlowLine,
	TradeFlowsParams,
	TradeHoverLine,
	TradeHoverParams,
	TradeMap,
	TradePartner,
	UnitParams,
} from "@/ui/genesis/shared/trade-flows/types"
import { rgbToCss } from "@/ui/genesis/shared/ui-format"

const G = GOODS.all.length
const LISTED = 3
const MIN_SHOWN_SHARE = 0.015
const CURVE_STEP_RAD = 0.03
const MIN_CURVE_SEGMENTS = 8
const MAX_CURVE_SEGMENTS = 40
const CURVE_BEND = 0.07
const MUTED_LAND: Vec3 = [0.945, 0.906, 0.788]
const MUTED_SHARE = 0.68
const LUMA: Vec3 = [0.2126, 0.7152, 0.0722]
const LIGHT_COLOR = 0.6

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
			.flatMap((link, i): TradePartner[] => {
				const value = total(flows.carried, i)
				if (link[end] !== node || value <= 0) return []
				const other = link[end === "from" ? "to" : "from"]
				return [
					{
						name: getProvinceName(network.centers[other]),
						value,
						good: good ?? largest(flows.carried.subarray(i * G, (i + 1) * G)),
					},
				]
			})
			.sort((a, b) => b.value - a.value)
	const routes = (prefix: string, list: TradePartner[]): TradeHoverLine[] => [
		...list.slice(0, LISTED).map((partner) => ({
			label: `${prefix} ${partner.name}`,
			value: GOODS.all[partner.good].name,
			color: rgbToCss(GOODS.all[partner.good].color),
		})),
		...(list.length > LISTED
			? [
					{
						label: `${prefix} others`,
						value: `${list.length - LISTED} smaller routes`,
						color: null,
					},
				]
			: []),
	]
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
	const to = partners("from")
	return [
		{
			label: "Trade",
			value: world > 0 ? `${percent(moved / world)} of the world's` : "None",
			color: null,
		},
		{
			label: "Local goods",
			value: own.length > 0 ? list(own) : "None",
			color: null,
		},
		{
			label: "Brought in",
			value: brought.length > 0 ? list(brought) : "None",
			color: null,
		},
		...routes("From", partners("to")),
		...(to.length > 0
			? routes("To", to)
			: [{ label: "Sends on", value: "Nothing", color: null }]),
	]
}

function mute({ rgb, elevationKm }: MuteParams): Float32Array {
	const muted = Float32Array.from(rgb)
	elevationKm.forEach((km, region) => {
		if (km <= 0) return
		for (let c = 0; c < 3; c++) {
			const i = region * 3 + c
			muted[i] = rgb[i] + (MUTED_LAND[c] - rgb[i]) * MUTED_SHARE
		}
	})
	return muted
}

function unit({ r_xyz, region }: UnitParams): Vec3 {
	const x = r_xyz[region * 3]
	const y = r_xyz[region * 3 + 1]
	const z = r_xyz[region * 3 + 2]
	const length = Math.hypot(x, y, z) || 1
	return [x / length, y / length, z / length]
}

function curve({ from, to }: TradeFlowCurveParams): Vec3[] {
	const dot = from[0] * to[0] + from[1] * to[1] + from[2] * to[2]
	const omega = Math.acos(Math.max(-1, Math.min(1, dot)))
	const sin = Math.sin(omega) || 1
	const side = [
		(from[1] * to[2] - from[2] * to[1]) / sin,
		(from[2] * to[0] - from[0] * to[2]) / sin,
		(from[0] * to[1] - from[1] * to[0]) / sin,
	]
	const segments = Math.max(
		MIN_CURVE_SEGMENTS,
		Math.min(MAX_CURVE_SEGMENTS, Math.ceil(omega / CURVE_STEP_RAD)),
	)
	return Array.from({ length: segments + 1 }, (_, i): Vec3 => {
		const t = i / segments
		const a = Math.sin((1 - t) * omega) / sin
		const b = Math.sin(t * omega) / sin
		const bend = CURVE_BEND * omega * 4 * t * (1 - t)
		const x = a * from[0] + b * to[0] + bend * side[0]
		const y = a * from[1] + b * to[1] + bend * side[1]
		const z = a * from[2] + b * to[2] + bend * side[2]
		const length = Math.hypot(x, y, z) || 1
		return [x / length, y / length, z / length]
	})
}

// Everything the overlay draws, smallest first so that the largest ends on top.
function layer({ trade, good, r_xyz }: TradeFlowLayerParams): TradeFlowLayer {
	const flows = compute({ trade, good })
	const widest = flows[0]?.value ?? 0
	const passing = new Map<number, number>()
	const sends = new Set<number>()
	for (const { fromRegion, toRegion, value } of flows) {
		passing.set(fromRegion, (passing.get(fromRegion) ?? 0) + value)
		passing.set(toRegion, (passing.get(toRegion) ?? 0) + value)
		sends.add(fromRegion)
	}
	const busiest = Math.max(0, ...passing.values())
	const dots = trade.regions
		.filter((region) => region >= 0 && (good === null || passing.has(region)))
		.map((region): TradeFlowDot => {
			const value = passing.get(region) ?? 0
			return {
				region,
				position: unit({ r_xyz, region }),
				share: busiest > 0 ? value / busiest : 0,
				end: value > 0 && !sends.has(region),
			}
		})
		.sort((a, b) => a.share - b.share)
	const shown = new Set(
		flows.filter(({ value }) => value >= widest * MIN_SHOWN_SHARE),
	)
	// Each market also shows its own largest route, however small: the one out, or
	// for a market that sends nothing on the one in.
	const routed = new Set<number>()
	for (const flow of flows) {
		const { fromRegion, toRegion } = flow
		if (!routed.has(fromRegion)) shown.add(flow)
		routed.add(fromRegion)
		if (!sends.has(toRegion) && !routed.has(toRegion)) shown.add(flow)
		if (!sends.has(toRegion)) routed.add(toRegion)
	}
	const lines = flows
		.filter((flow) => shown.has(flow))
		.map((flow): TradeFlowLine => {
			const { color } = GOODS.all[flow.good]
			return {
				points: curve({
					from: unit({ r_xyz, region: flow.fromRegion }),
					to: unit({ r_xyz, region: flow.toRegion }),
				}),
				toRegion: flow.toRegion,
				share: flow.value / widest,
				color: rgbToCss(color),
				light:
					color[0] * LUMA[0] + color[1] * LUMA[1] + color[2] * LUMA[2] >
					LIGHT_COLOR,
			}
		})
		.reverse()
	return { lines, dots }
}

export const TRADE_FLOWS = { build, compute, hover, layer, mute }
