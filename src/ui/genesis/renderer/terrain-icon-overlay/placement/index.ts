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
/** Groves settle before smaller clumps, which then fill the gaps. */
const GROVE_PRIORITY = 0.9
/** Extra groves settle last, in the room the others leave. */
const INFILL_DELAY = 10
/** Volcanoes settle first, then ranges, then dried lakes and marshes, then everything else. */
const VOLCANO_PRIORITY = 8
/** Named landforms are few, and the map around them makes room. */
const LANDFORM_PRIORITY = 16
/** Caves settle after the named landforms. */
const CAVE_PRIORITY = 12
/** Widest the gaps between regions may look before landforms show. */
const LANDFORM_SPACINGS = 3
/** Caves and the quieter wet ground wait for a closer view. */
const CLOSE_SPACINGS = 2
const RANGE_PRIORITY = 4
const MARSH_PRIORITY = 1
/** Dried lakes are small places, which the sand around them would fill first. */
const DRIED_LAKE_PRIORITY = 2
const ORDER_CHANNEL = 3
const VARIANT_CHANNEL = 4
const THIN_CHANNEL = 10
/** Each tier holds the icons still shown at its size, so a zoomed-out view never draws the ones that are hidden. */
const TIER_RATIO = 0.64
const ROUNDING = 1.001

function isRange(kind: number): boolean {
	const name = TERRAIN_ICONS.kinds[kind]
	return name === "mountain" || name === "snowPeak"
}

function isVolcano(kind: number): boolean {
	return TERRAIN_ICONS.kinds[kind] === "volcano"
}

function isDriedLake(kind: number): boolean {
	return TERRAIN_ICONS.kinds[kind] === "cracks"
}

function isMarsh(kind: number): boolean {
	return TERRAIN_ICONS.wetlandKinds.has(TERRAIN_ICONS.kinds[kind])
}

function isCave(kind: number): boolean {
	return TERRAIN_ICONS.caveKinds.has(TERRAIN_ICONS.kinds[kind])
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

function isLandform(kind: number): boolean {
	return TERRAIN_ICONS.isLandform(TERRAIN_ICONS.kinds[kind])
}

/**
 * How much a drawing swells up close, whether it shows only where rivers do, and the share of its swelling at which a peak
 * makes way for its neighbours.
 */
function traitOf({ sites, i }: HeadStartParams): [number, number, number] {
	const kind = sites.kind[i]
	const name = TERRAIN_ICONS.kinds[kind]
	if (isVolcano(kind) || name === "caldera")
		return [style.closeSwell.peak, 0, 1]
	if (isRange(kind)) {
		const keep = HASH.unit({
			seed: 0,
			channel: THIN_CHANNEL,
			salt: sites.id[i],
		})
		const stays = sites.copy[i] === 0 && keep < style.closePeakShare * 3
		return [style.closeSwell.peak, 0, stays ? 1 : keep * 0.8]
	}
	if (isCave(kind)) return [style.closeSwell.cave, 0, 1]
	if (isMarsh(kind)) return [style.closeSwell.wetland, 0, 1]
	if (name === "hillTerraced") return [style.closeSwell.terraces, 0, 1]
	if (TERRAIN_ICONS.hillKinds.has(name)) return [style.closeSwell.hill, 0, 1]
	if (!isLandform(kind)) return [1, 0, 1]
	return [style.closeSwell.landform, name === "waterfall" ? 1 : 0, 1]
}

function headStart({ sites, i }: HeadStartParams): number {
	if (isCave(sites.kind[i])) return CAVE_PRIORITY
	if (isLandform(sites.kind[i])) return LANDFORM_PRIORITY
	if (isVolcano(sites.kind[i])) return VOLCANO_PRIORITY
	if (isRange(sites.kind[i])) return RANGE_PRIORITY + sites.scale[i]
	if (isDriedLake(sites.kind[i])) return DRIED_LAKE_PRIORITY
	const grove = GROVE_PRIORITY * sites.group[i]
	if (sites.infill[i]) return grove - INFILL_DELAY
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
}: ArrangeParams): Generator<IconTier> {
	const widthOf = (i: number) =>
		(TERRAIN_GLYPHS.tileWidthPx(sites.kind[i]) * sites.scale[i]) / REFERENCE_PX
	const spacing = sites.spacingPx.map((px) => px / REFERENCE_PX)
	const steps = ICON_LAYOUT.steps({
		positions,
		spacing,
		order: drawOrder(sites),
		// Volcanoes stand among the peaks of a range, whichever settled first.
		rank: sites.kind
			.map((kind) => {
				if (isLandform(kind)) return 2
				return isVolcano(kind) ? 1 : 0
			})
			.map((rank, i) => (sites.closeOnly[i] && rank === 0 ? 1 : rank)),
		largestConsidered: spacing.map((clear, i) => {
			if (isCave(sites.kind[i])) return regionSpacing * CLOSE_SPACINGS
			if (isLandform(sites.kind[i])) return regionSpacing * LANDFORM_SPACINGS
			if (sites.closeOnly[i]) return regionSpacing * CLOSE_SPACINGS
			// While icons are wider than regions, one candidate per region is enough.
			const crowd =
				sites.copy[i] === 0
					? LARGEST_SIZE
					: (regionSpacing * EXTRA_COPY_SPACINGS) / clear
			if (sites.group[i] === 0) return crowd
			const room = sites.infill[i]
				? Math.min(
						crowd,
						regionSpacing * style.infillSizeRegions[sites.infill[i] - 1],
					)
				: crowd
			// A clump waits until it fits on its side of the coast.
			const reach = CLUMP_REACH * widthOf(i)
			return Math.min(room, (sites.seaDistance[i] * regionSpacing) / reach)
		}),
		once: sites.infill.map((wave) => (wave ? 1 : 0)),
		largest: LARGEST_SIZE,
		smallest: regionSpacing * SMALLEST_REGION_SPACINGS,
	})
	const tier = ({ above, fits }: TierParams): IconTier => {
		// Landforms, then nearest first: each icon stencils out the ones behind it.
		const drawn = Int32Array.from(sites.id.keys())
			.filter((i) => fits[i] > above)
			.sort(
				(a, b) =>
					Number(isLandform(sites.kind[b])) -
						Number(isLandform(sites.kind[a])) ||
					positions[3 * a + upAxis] - positions[3 * b + upAxis],
			)
		const anchor = new Float32Array(drawn.length * 3)
		const tile = new Float32Array(drawn.length * 4)
		const icon = new Float32Array(drawn.length * 4)
		const trait = new Float32Array(drawn.length * 3)
		drawn.forEach((i, k) => {
			const salt = sites.id[i]
			const kind = sites.kind[i]
			trait.set(traitOf({ sites, i }), 3 * k)
			const pick = HASH.unit({ seed: 0, channel: VARIANT_CHANNEL, salt })
			anchor.set(positions.subarray(3 * i, 3 * i + 3), 3 * k)
			const group = sites.group[i]
			tile.set(
				TERRAIN_GLYPHS.tile({
					kind,
					group,
					pick,
					closeOnly: sites.closeOnly[i] === 1,
				}),
				4 * k,
			)
			icon.set(
				[
					widthOf(i),
					fits[i],
					// The overlay reads a negative ink as an extra grove.
					sites.infill[i]
						? -1
						: isRelief(kind) && !isLandform(kind)
							? inkStrength(sites.scale[i])
							: 1,
					TERRAIN_GLYPHS.reach({ kind, group }),
				],
				4 * k,
			)
		})
		return { above, regionSpacing, anchor, tile, icon, trait }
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

/** Yields the icons a view shows at each size, from the few largest to all. Runs in a worker, because it takes about a second. */
function place({ sites, view }: PlaceIconsParams): Generator<IconTier> {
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
