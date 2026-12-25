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
	IconPlacement,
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
/** Groves settle before smaller clumps, which then fill the gaps. */
const GROVE_PRIORITY = 0.9
/** Volcanoes settle first, then ranges, then everything else. */
const VOLCANO_PRIORITY = 6
const RANGE_PRIORITY = 2
const ORDER_CHANNEL = 3
const VARIANT_CHANNEL = 4
/** Each tier holds the icons still shown at its size, so a zoomed-out view never draws the ones that are hidden. */
const TIER_RATIO = 0.64

function isRange(kind: number): boolean {
	const name = TERRAIN_ICONS.kinds[kind]
	return name === "mountain" || name === "snowPeak"
}

function isVolcano(kind: number): boolean {
	return TERRAIN_ICONS.kinds[kind] === "volcano"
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
	return GROVE_PRIORITY * sites.group[i]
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

function tier({ above, drawn }: TierParams): IconPlacement["tiers"][number] {
	const kept: number[] = []
	for (let k = 0; k < drawn.icon.length / 3; k++)
		if (drawn.icon[3 * k + 1] > above) kept.push(k)
	const pick = (values: Float32Array, width: number) => {
		const picked = new Float32Array(kept.length * width)
		kept.forEach((from, to) => {
			for (let axis = 0; axis < width; axis++)
				picked[to * width + axis] = values[from * width + axis]
		})
		return picked
	}
	return {
		above,
		anchor: pick(drawn.anchor, 3),
		tile: pick(drawn.tile, 2),
		icon: pick(drawn.icon, 3),
	}
}

function arrange({
	sites,
	positions,
	upAxis,
	regionSpacing,
}: ArrangeParams): IconPlacement {
	const widthOf = (i: number) =>
		(TERRAIN_GLYPHS.tileWidthPx(sites.kind[i]) * sites.scale[i]) / REFERENCE_PX
	const spacing = sites.spacingPx.map((px) => px / REFERENCE_PX)
	const fits = ICON_LAYOUT.largestFittingSize({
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
			if (sites.group[i] === 0) return crowd
			// A clump waits until it fits on its side of the coast.
			const reach = CLUMP_REACH * widthOf(i)
			return Math.min(crowd, (sites.seaDistance[i] * regionSpacing) / reach)
		}),
		largest: LARGEST_SIZE,
		smallest: regionSpacing * SMALLEST_REGION_SPACINGS,
	})
	// Nearest first: each icon stencils out the ones behind it.
	const drawn = Int32Array.from(sites.id.keys())
		.filter((i) => fits[i] > 0)
		.sort((a, b) => positions[3 * a + upAxis] - positions[3 * b + upAxis])
	const anchor = new Float32Array(drawn.length * 3)
	const tile = new Float32Array(drawn.length * 2)
	const icon = new Float32Array(drawn.length * 3)
	drawn.forEach((i, k) => {
		const salt = sites.id[i]
		const kind = sites.kind[i]
		const pick = HASH.unit({ seed: 0, channel: VARIANT_CHANNEL, salt })
		anchor.set(positions.subarray(3 * i, 3 * i + 3), 3 * k)
		tile.set(TERRAIN_GLYPHS.tile({ kind, group: sites.group[i], pick }), 2 * k)
		icon.set(
			[widthOf(i), fits[i], isRelief(kind) ? inkStrength(sites.scale[i]) : 1],
			3 * k,
		)
	})
	const smallest = icon.reduce(
		(least, value, k) => (k % 3 === 1 ? Math.min(least, value) : least),
		LARGEST_SIZE,
	)
	const tiers: IconPlacement["tiers"] = []
	for (
		let above = LARGEST_SIZE * TIER_RATIO;
		above > smallest;
		above *= TIER_RATIO
	)
		tiers.push(tier({ above, drawn: { anchor, tile, icon } }))
	tiers.push({ above: 0, anchor, tile, icon })
	return { regionSpacing, tiers }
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

/** Works out which icons a view shows at each size. Runs in a worker, because it takes about a second. */
function place({ sites, view }: PlaceIconsParams): IconPlacement {
	const spacing = regionAngle(sites.numRegions)
	return view.kind === "globe"
		? arrange({
				sites,
				positions: globePositions(sites, view.raised),
				upAxis: 2,
				regionSpacing: spacing,
			})
		: arrange({
				sites,
				positions: mapPositions(sites, view.projectionLatitudeDeg),
				upAxis: 1,
				regionSpacing: spacing * MAP_UNITS_PER_RADIAN,
			})
}

export const TERRAIN_ICON_PLACEMENT = { place }
