import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiTerrainIcons as style } from "@/ui/components/tokens"
import {
	createMapProjection,
	MAP_UNITS_PER_RADIAN,
} from "@/ui/genesis/renderer/map-projection"
import { TERRAIN_ELEVATION_SCALE } from "@/ui/genesis/renderer/terrain-geometry"
import { TERRAIN_GLYPHS } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs"
import { ICON_LAYOUT } from "@/ui/genesis/renderer/terrain-icon-overlay/layout"
import type {
	ArrangeParams,
	HeadStartParams,
	IconTier,
	PlaceIconsParams,
	TierParams,
} from "@/ui/genesis/renderer/terrain-icon-overlay/placement/types"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"
import type { TerrainIconSites } from "@/ui/genesis/shared/terrain-icons/types"

const REFERENCE_PX = 24
const LARGEST_SIZE = 0.4
const SMALLEST_REGION_SPACINGS = 0.6
const EXTRA_COPY_SPACINGS = 1.6
/** Half a clump, as a share of its tile. */
const CLUMP_REACH = 0.35
/** Room a patch of floes needs, as a share of its tile. Less than half its height, because the first region from the shore is not counted. */
const FLOE_REACH = 0.16
/** Groves settle before smaller clumps, which then fill the gaps. */
const GROVE_PRIORITY = 0.9
/** Volcanoes settle first, then ranges, then icebergs, then marshes, then everything else. */
const VOLCANO_PRIORITY = 8
const RANGE_PRIORITY = 4
const ICEBERG_PRIORITY = 3
const MARSH_PRIORITY = 1
const ORDER_CHANNEL = 3
const VARIANT_CHANNEL = 4
/** Each tier holds the icons still shown at its size, so a zoomed-out view never draws the ones that are hidden. */
const TIER_RATIO = 0.64
const ROUNDING = 1.001

function isRange(kind: number): boolean {
	const name = TERRAIN_ICONS.kinds[kind]
	return name === "mountain" || name === "snowPeak" || name === "glacier"
}

function isVolcano(kind: number): boolean {
	return TERRAIN_ICONS.kinds[kind] === "volcano"
}

function isIceberg(kind: number): boolean {
	return TERRAIN_ICONS.kinds[kind] === "iceberg"
}

function isFloe(kind: number): boolean {
	return TERRAIN_ICONS.kinds[kind] === "floe"
}

function isMarsh(kind: number): boolean {
	return TERRAIN_ICONS.kinds[kind] === "marsh"
}

function isRelief(kind: number): boolean {
	return TERRAIN_ICONS.reliefKinds.has(TERRAIN_ICONS.kinds[kind])
}

/** Small relief is drawn fainter, so the big peaks lead the eye. */
function inkStrength(scale: number): number {
	const [least, most] = style.reliefScale
	return THREE.MathUtils.lerp(
		style.faintestInk,
		1,
		(scale - least) / (most - least),
	)
}

function headStart({ sites, i }: HeadStartParams): number {
	if (isVolcano(sites.kind[i])) return VOLCANO_PRIORITY
	if (isRange(sites.kind[i])) return RANGE_PRIORITY + sites.scale[i]
	if (isIceberg(sites.kind[i])) return ICEBERG_PRIORITY
	const grove = GROVE_PRIORITY * sites.group[i]
	return isMarsh(sites.kind[i]) ? MARSH_PRIORITY + grove : grove
}

function drawOrder(sites: TerrainIconSites): Int32Array {
	const priority = Float32Array.from(
		sites.id,
		(id, i) =>
			HASH.unit({ seed: 0, channel: ORDER_CHANNEL, salt: id }) -
			headStart({ sites, i }),
	)
	return Int32Array.from(priority.keys()).sort(
		(a, b) => priority[a] - priority[b],
	)
}

function* arrange({
	sites,
	positions,
	upAxis,
	regionSpacing,
	pageEdge,
}: ArrangeParams): Generator<IconTier> {
	const widthOf = (i: number) =>
		(TERRAIN_GLYPHS.tileWidthPx(sites.kind[i]) * sites.scale[i]) / REFERENCE_PX
	/** Largest size at which a patch of floes stays on the page and off the land, with clear water along the shore. */
	const floeRoom = (i: number) =>
		Math.min(
			(sites.shoreDistance[i] - 1) * regionSpacing,
			pageEdge - Math.abs(positions[3 * i + upAxis]),
		) /
		(FLOE_REACH * widthOf(i))
	const spacing = sites.spacingPx.map((px) => px / REFERENCE_PX)
	const steps = ICON_LAYOUT.steps({
		positions,
		spacing,
		order: drawOrder(sites),
		// Volcanoes stand among the peaks of a range, whichever settled first.
		rank: sites.kind.map((kind) => (isVolcano(kind) ? 1 : 0)),
		largestConsidered: spacing.map((clear, i) => {
			// While icons are wider than regions, one candidate per region is enough.
			const crowd =
				sites.copy[i] === 0
					? LARGEST_SIZE
					: (regionSpacing * EXTRA_COPY_SPACINGS) / clear
			if (isFloe(sites.kind[i])) return Math.min(crowd, floeRoom(i))
			if (sites.group[i] === 0) return crowd
			// A clump waits until it fits on its side of the coast.
			const reach = CLUMP_REACH * widthOf(i)
			return Math.min(crowd, (sites.shoreDistance[i] * regionSpacing) / reach)
		}),
		largest: LARGEST_SIZE,
		smallest: regionSpacing * SMALLEST_REGION_SPACINGS,
	})
	const tier = ({ above, fits }: TierParams): IconTier => {
		// Nearest first: each icon stencils out the ones behind it.
		const drawn = Int32Array.from(sites.id.keys())
			.filter((i) => fits[i] > above)
			.sort((a, b) => positions[3 * a + upAxis] - positions[3 * b + upAxis])
		const anchor = new Float32Array(drawn.length * 3)
		const tile = new Float32Array(drawn.length * 2)
		const icon = new Float32Array(drawn.length * 3)
		drawn.forEach((i, k) => {
			const salt = sites.id[i]
			const kind = sites.kind[i]
			const pick = HASH.unit({ seed: 0, channel: VARIANT_CHANNEL, salt })
			anchor.set(positions.subarray(3 * i, 3 * i + 3), 3 * k)
			tile.set(
				TERRAIN_GLYPHS.tile({ kind, group: sites.group[i], pick }),
				2 * k,
			)
			icon.set(
				[widthOf(i), fits[i], isRelief(kind) ? inkStrength(sites.scale[i]) : 1],
				3 * k,
			)
		})
		return { above, regionSpacing, anchor, tile, icon }
	}
	let above = LARGEST_SIZE * TIER_RATIO
	let fits: Float32Array = new Float32Array(sites.id.length)
	for (const step of steps) {
		fits = step.fits
		if (step.nextSize > above * ROUNDING) continue
		yield tier({ above, fits })
		above *= TIER_RATIO
	}
	yield tier({ above: 0, fits })
}

function regionAngle(numRegions: number): number {
	return Math.sqrt((4 * Math.PI) / numRegions)
}

function globePositions(
	sites: TerrainIconSites,
	raised: boolean,
): Float32Array {
	const positions = new Float32Array(sites.xyz.length)
	for (let i = 0; i < sites.id.length; i++) {
		const x = sites.xyz[3 * i]
		const y = sites.xyz[3 * i + 1]
		const z = sites.xyz[3 * i + 2]
		const relief = raised
			? Math.max(0, sites.elevation[i]) * TERRAIN_ELEVATION_SCALE
			: 0
		const scale = 1 + relief + style.globeLift
		positions.set([x * scale, y * scale, z * scale], 3 * i)
	}
	return positions
}

function mapPositions(
	sites: TerrainIconSites,
	projectionLatitudeDeg: number,
): Float32Array {
	const projection = createMapProjection(0, projectionLatitudeDeg)
	const positions = new Float32Array(sites.xyz.length)
	for (let i = 0; i < sites.id.length; i++) {
		const x = sites.xyz[3 * i]
		const y = sites.xyz[3 * i + 1]
		const z = sites.xyz[3 * i + 2]
		const { lon, lat } = projection.projectCartesian(x, y, z)
		positions.set(projection.projectRadians(lon, lat, style.mapDepth), 3 * i)
	}
	return positions
}

function mapEdge(projectionLatitudeDeg: number): number {
	const projection = createMapProjection(0, projectionLatitudeDeg)
	return projection.projectRadians(0, Math.PI / 2, style.mapDepth)[1]
}

/** Yields the icons a view shows at each size, from the few largest to all. Runs in a worker, because it takes about a second. */
function place({ sites, view }: PlaceIconsParams): Generator<IconTier> {
	const spacing = regionAngle(sites.numRegions)
	return view.kind === "globe"
		? arrange({
				sites,
				positions: globePositions(sites, view.raised),
				upAxis: 2,
				regionSpacing: spacing,
				pageEdge: Infinity,
			})
		: arrange({
				sites,
				positions: mapPositions(sites, view.projectionLatitudeDeg),
				upAxis: 1,
				regionSpacing: spacing * MAP_UNITS_PER_RADIAN,
				pageEdge: mapEdge(view.projectionLatitudeDeg),
			})
}

export const TERRAIN_ICON_PLACEMENT = { place }
