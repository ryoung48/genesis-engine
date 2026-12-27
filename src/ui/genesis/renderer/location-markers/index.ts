import * as THREE from "three"
import { uiParchment } from "@/ui/components/tokens"
import type {
	CullMarkersParams,
	GlobeMarkersParams,
	LocationMarkerGroup,
	LocationMarkers,
	MapMarkersParams,
	MarkerMaterial,
	MarkerObjectParams,
	PickableMarker,
	PickMarkerParams,
} from "@/ui/genesis/renderer/location-markers/types"
import { createMapProjection } from "@/ui/genesis/renderer/map-projection"
import { TERRAIN_ELEVATION_SCALE } from "@/ui/genesis/renderer/nation-label-overlay/constants"
import {
	FIXED_PX_RADIUS,
	ICON_CLEARANCE,
	LABEL_PADDING_PX,
	markerScreen,
	markerWorldRadius,
	overlapsPlaced,
} from "@/ui/genesis/renderer/nation-label-overlay/settlement-marker-collision"
import { SETTLEMENT_ICONS } from "@/ui/genesis/renderer/settlement-icons"
import {
	MAP_Z_LIFT,
	SETTLEMENT_LIFT,
	settlementId,
} from "@/ui/genesis/renderer/settlement-overlay"

const RENDER_ORDER = 998
const FLAT_LIFT = 0.002
const SEA_DEPTH_FACTOR = 0.3
const MAP_Z_ELEVATION_FACTOR = 0.5
const MAP_UNITS_PER_RADIAN = 2 / Math.PI
// Neighbouring sites have to stand this far apart on screen before their kind is drawn.
const REACH_PX = 30
const SITE_PADDING_PX = 3
const PICK_PADDING_PX = 4
const DISC = new THREE.CircleGeometry(1, 24)
const TILE = new THREE.PlaneGeometry(2, 2)

const matrix = new THREE.Matrix4()
const inverse = new THREE.Matrix4()
const eye = new THREE.Vector3()
const point = new THREE.Vector3()

function relief(elevation: number): number {
	return (
		elevation * TERRAIN_ELEVATION_SCALE * (elevation > 0 ? 1 : SEA_DEPTH_FACTOR)
	)
}

function create(
	markers: Omit<LocationMarkers, "shown" | "placed">,
): LocationMarkerGroup {
	return Object.assign(new THREE.Group(), {
		markers: { ...markers, shown: new Map(), placed: [] },
	})
}

function globe({
	set,
	parchment,
	elevationVisible,
}: GlobeMarkersParams): LocationMarkerGroup {
	const positions = new Float32Array(3 * set.sites.length)
	set.sites.forEach(({ region }, i) => {
		point
			.fromArray(set.r_xyz, 3 * region)
			.setLength(
				elevationVisible
					? 1 + relief(set.elevation[region]) + SETTLEMENT_LIFT
					: 1 + FLAT_LIFT,
			)
			.toArray(positions, 3 * i)
	})
	return create({ set, positions, wrapOffsets: [0], globe: true, parchment })
}

function map({
	set,
	parchment,
	centerLongitudeDeg,
	projectionLatitudeDeg,
}: MapMarkersParams): LocationMarkerGroup {
	const projection = createMapProjection(
		centerLongitudeDeg,
		projectionLatitudeDeg,
	)
	const wrapOffsets = [-projection.repeatWidth, 0, projection.repeatWidth]
	const positions = new Float32Array(3 * wrapOffsets.length * set.sites.length)
	set.sites.forEach(({ region }, i) => {
		const { lon, lat } = projection.projectCartesian(
			set.r_xyz[3 * region],
			set.r_xyz[3 * region + 1],
			set.r_xyz[3 * region + 2],
		)
		const z =
			MAP_Z_LIFT + relief(set.elevation[region]) * MAP_Z_ELEVATION_FACTOR
		const [x, y] = projection.projectRadians(lon, lat, z)
		wrapOffsets.forEach((offset, wrap) => {
			positions.set([x + offset, y, z], 3 * (i * wrapOffsets.length + wrap))
		})
	})
	return create({ set, positions, wrapOffsets, globe: false, parchment })
}

const materials = new Map<string, MarkerMaterial>()

function material({ markers, site }: MarkerObjectParams): MarkerMaterial {
	const { globe, parchment } = markers
	const map = SETTLEMENT_ICONS.texture({ icon: site.icon, parchment })
	const key = `${globe}:${map.uuid}`
	const known = materials.get(key)
	if (known) return known
	const style = {
		map,
		depthWrite: false,
		transparent: true,
	}
	const made = globe
		? new THREE.SpriteMaterial(style)
		: new THREE.MeshBasicMaterial({ ...style, side: THREE.DoubleSide })
	if (parchment) SETTLEMENT_ICONS.addPaper(made)
	materials.set(key, made)
	return made
}

function markerObject(params: MarkerObjectParams): THREE.Object3D {
	const look = material(params)
	const marker =
		look instanceof THREE.SpriteMaterial
			? new THREE.Sprite(look)
			: new THREE.Mesh(params.markers.parchment ? TILE : DISC, look)
	marker.renderOrder = RENDER_ORDER
	// Drawings keep trees and waves off themselves; dots are too small to need it.
	if (params.markers.parchment)
		marker.userData = { iconScale: params.site.icon.scale, baseRadius: 1 }
	return marker
}

// Shows the most important sites that fit, and makes a marker only for those.
function cull({
	group,
	viewport: { camera, width, height },
	visibility,
	rises,
}: CullMarkersParams): void {
	if (!group?.visible || width <= 0 || height <= 0) return
	const { markers } = group
	const { set, positions, wrapOffsets, shown } = markers
	group.updateWorldMatrix(true, false)
	camera.updateWorldMatrix(true, false)
	matrix
		.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
		.multiply(group.matrixWorld)
	eye
		.setFromMatrixPosition(camera.matrixWorld)
		.applyMatrix4(inverse.copy(group.matrixWorld).invert())
	const { reference, actualAt } = markerScreen({ camera, height })
	const pxPerRadian = markers.globe
		? actualAt(Math.max(eye.length() - 1, Number.EPSILON))
		: actualAt(0) * MAP_UNITS_PER_RADIAN
	const reached = {
		world: true,
		province: set.spacing.province * pxPerRadian >= REACH_PX,
		location: set.spacing.location * pxPerRadian >= REACH_PX,
	}
	const placed: PickableMarker[] = []
	const keep = new Set<number>()
	for (let i = 0; i < set.sites.length; i++) {
		const site = set.sites[i]
		for (let wrap = 0; wrap < wrapOffsets.length; wrap++) {
			const slot = i * wrapOffsets.length + wrap
			const key = site.named
				? `${settlementId(site.province)}:${wrapOffsets[wrap]}`
				: null
			if (!reached[site.reach]) {
				if (key) visibility.set(key, false)
				continue
			}
			point.fromArray(positions, 3 * slot)
			if (markers.globe && point.dot(eye) < 1) continue
			const distance = point.distanceTo(eye)
			point.applyMatrix4(matrix)
			const x = (point.x * 0.5 + 0.5) * width
			const y = (0.5 - point.y * 0.5) * height
			const actual = actualAt(distance)
			const growth = markers.parchment
				? SETTLEMENT_ICONS.growth(actual / reference)
				: 1
			const scale =
				site.icon.scale *
				(markers.parchment ? uiParchment.settlement.siteScale * growth : 1)
			const worldRadius = markerWorldRadius({
				radius: FIXED_PX_RADIUS * scale,
				reference,
				actual,
			})
			const radius = worldRadius * actual
			if (
				x < -radius ||
				y < -radius ||
				x > width + radius ||
				y > height + radius
			)
				continue
			const halfSize = Math.max(
				radius / growth + (site.named ? LABEL_PADDING_PX : SITE_PADDING_PX),
				radius * ICON_CLEARANCE,
			)
			const visible = !overlapsPlaced({ x, y, halfSize, placed })
			if (key) {
				visibility.set(key, visible)
				rises.set(key, worldRadius * (1 - 1 / scale))
			}
			if (!visible) continue
			placed.push({ x, y, halfSize, radius, location: site.location })
			keep.add(slot)
			let marker = shown.get(slot)
			if (!marker) {
				marker = markerObject({ markers, site })
				marker.position.fromArray(positions, 3 * slot)
				shown.set(slot, marker)
				group.add(marker)
			}
			marker.scale.setScalar(markers.globe ? worldRadius * 2 : worldRadius)
			marker.updateWorldMatrix(false, false)
		}
	}
	markers.placed = placed
	for (const [slot, marker] of shown) {
		if (keep.has(slot)) continue
		group.remove(marker)
		shown.delete(slot)
	}
}

function pick({ group, x, y }: PickMarkerParams): number {
	if (!group?.visible) return -1
	let picked = -1
	let nearest = Number.POSITIVE_INFINITY
	for (const marker of group.markers.placed) {
		const distance = Math.hypot(marker.x - x, marker.y - y)
		if (distance > marker.radius + PICK_PADDING_PX || distance >= nearest)
			continue
		nearest = distance
		picked = marker.location
	}
	return picked
}

export const LOCATION_MARKERS = { globe, map, cull, pick }
