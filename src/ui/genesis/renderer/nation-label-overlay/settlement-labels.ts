import * as THREE from "three"
import type { Text } from "troika-three-text"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { createMapProjection } from "@/ui/genesis/renderer/map-projection"
import {
	GLOBE_BASE_POSITION,
	GLOBE_CAMERA_UP,
	LABEL_FONT_SIZE_GLOBE,
	LABEL_FONT_SIZE_MAP,
	type LabelPool,
	type NationLabelPools,
	TERRAIN_ELEVATION_SCALE,
} from "@/ui/genesis/renderer/nation-label-overlay/constants"
import {
	applyGlobeLabelStyle,
	applyMapLabelStyle,
} from "@/ui/genesis/renderer/nation-label-overlay/nation-labels"
import {
	updateGlobeLabelOrientations,
	updateGlobeLabelPosition,
} from "@/ui/genesis/renderer/nation-label-overlay/orientation"
import {
	acquireLeaderlessLabel,
	createLabelPool,
	hideUnusedPool,
	prepareLabelGroup,
} from "@/ui/genesis/renderer/nation-label-overlay/pool"
import {
	computeLabelScale,
	labelPositionMap,
	orientGlobeLabel,
} from "@/ui/genesis/renderer/nation-label-overlay/positioning"
import {
	ghslSettlementId,
	globeScaleForPop,
	lonLatToUnitXyz,
	MAP_Z_LIFT,
	mapRadiusForPop,
	SETTLEMENT_LIFT,
	settlementId,
} from "@/ui/genesis/renderer/settlement-overlay"
import type {
	SettlementLabelData,
	SettlementLabelViewportParams,
} from "@/ui/genesis/renderer/types"

export const SETTLEMENT_LABEL_FONT_SIZE_GLOBE = 0.00145
export const SETTLEMENT_LABEL_FONT_SIZE_MAP = 0.0018
export const SETTLEMENT_LABEL_OFFSET_GLOBE_Y = 0.001
const SETTLEMENT_LABEL_GLOBE_TANGENT_FACTOR = 0.5
export const SETTLEMENT_LABEL_LIFT_GLOBE = 0.002
export const SETTLEMENT_LABEL_LIFT_GLOBE_ELEVATION = 0.003

/** Real-Earth-import labels are keyed by compact province index `p`, but
 * their marker (buildGlobeRealSettlements/buildMapRealSettlements in
 * settlement-overlay.ts) lives in the raw GHSL settlement array's index
 * space instead -- see realSettlement.sourceIndex's doc comment in
 * worker-protocol/types.ts. Procedural (non-real-coord) settlements have no
 * such indirection: their marker is built from the same compact province
 * loop, so `p` itself is already the shared id. */
function labelSettlementId(
	world: SerializedGenesisWorld,
	p: number,
	hasRealCoord: boolean,
): string {
	if (hasRealCoord) {
		const sourceIndex = world.realSettlement?.sourceIndex[p] ?? -1
		return ghslSettlementId(sourceIndex)
	}
	return settlementId(p)
}

/** lonLatOverride lets a settlement place at its exact real coordinate
 * (world.realSettlement's lons/lats) instead of the procedural
 * settlementRegions seed cell -- the only two things that differ for a real
 * Earth-import settlement are its name and its position; everything else
 * (pool reuse, billboard/stub math, frustum culling, the per-frame
 * animation-loop update) is unchanged. There's no per-lon/lat elevation to
 * look up, so the override skips the elevation lift term entirely (matching
 * the real settlement dot markers' own fixed lift -- see settlement-overlay's
 * SETTLEMENT_LIFT). */
function settlementLabelPositionGlobe(
	r_xyz: Float32Array,
	elevation: Float32Array,
	region: number,
	elevationVisible: boolean,
	lonLatOverride?: { lonDeg: number; latDeg: number },
) {
	if (lonLatOverride) {
		const [nx, ny, nz] = lonLatToUnitXyz(
			lonLatOverride.lonDeg,
			lonLatOverride.latDeg,
		)
		return {
			normal: new THREE.Vector3(nx, ny, nz),
			radius: 1 + SETTLEMENT_LIFT,
		}
	}
	const x = r_xyz[3 * region]
	const y = r_xyz[3 * region + 1]
	const z = r_xyz[3 * region + 2]
	const len = Math.sqrt(x * x + y * y + z * z) || 1
	const nx = x / len
	const ny = y / len
	const nz = z / len
	const elev = elevation[region]
	const adj = elevationVisible
		? elev > 0
			? elev * TERRAIN_ELEVATION_SCALE
			: elev * TERRAIN_ELEVATION_SCALE * 0.3
		: 0
	const lift = elevationVisible
		? SETTLEMENT_LABEL_LIFT_GLOBE_ELEVATION
		: SETTLEMENT_LABEL_LIFT_GLOBE
	return {
		normal: new THREE.Vector3(nx, ny, nz),
		radius: 1 + adj + lift,
	}
}

/** Map-mode counterpart of settlementLabelPositionGlobe's lonLatOverride --
 * see its doc comment. */
function settlementLabelPositionMapOverride(
	projection: ReturnType<typeof createMapProjection>,
	lonDeg: number,
	latDeg: number,
	markerRadius: number,
): [number, number, number] {
	const [px, py, pz] = projection.projectDegrees(lonDeg, latDeg, MAP_Z_LIFT)
	return [px, py + markerRadius, pz]
}

function settlementGlobeLabelStubLength(markerScale: number): number {
	return markerScale * 0.5 + SETTLEMENT_LABEL_OFFSET_GLOBE_Y
}

const ACTIVATIONS_PER_FRAME = 40
const pendingLabelBounds = new THREE.Sphere()
const PENDING_LABEL_GLYPH_MARGIN = 2

export function settlementLabelsInView({
	group,
	frustum,
}: SettlementLabelViewportParams): Text[] {
	if (!group?.visible) return []
	group.updateWorldMatrix(true, false)
	const labels: Text[] = []
	for (const child of group.children) {
		if (child.type === "Line" || !child.visible) continue
		const label = child as Text
		label.updateWorldMatrix(false, false)
		const name: string | undefined = label.userData.settlementName
		if (name !== undefined) {
			pendingLabelBounds.center.setFromMatrixPosition(label.matrixWorld)
			pendingLabelBounds.radius =
				Math.max(1, name.length) *
				label.fontSize *
				PENDING_LABEL_GLYPH_MARGIN *
				label.matrixWorld.getMaxScaleOnAxis()
			if (!frustum.intersectsSphere(pendingLabelBounds)) continue
		} else if (!frustum.intersectsObject(label)) {
			continue
		}
		labels.push(label)
	}
	return labels
}

function setSettlementLabelText(label: Text): boolean {
	const name: string | undefined = label.userData.settlementName
	if (name === undefined) return false
	label.text = name
	delete label.userData.settlementName
	return true
}

export function activateSettlementLabels(labels: readonly Text[]): boolean {
	let budget = ACTIVATIONS_PER_FRAME
	for (const label of labels) {
		if (label.userData.settlementName === undefined) continue
		if (budget === 0) return true
		if (setSettlementLabelText(label)) label.sync()
		budget--
	}
	return false
}

export async function syncSettlementLabelsForExport(
	labels: readonly Text[],
): Promise<void> {
	await Promise.all(
		labels.map((label) => {
			if (!setSettlementLabelText(label)) return
			return new Promise<void>((resolve) => label.sync(resolve))
		}),
	)
}

export function createSettlementLabelPools(): NationLabelPools {
	return { globe: createLabelPool(), map: createLabelPool() }
}

export function buildGlobeSettlementLabels(
	world: SerializedGenesisWorld,
	{ names, provinceCounts }: SettlementLabelData,
	camera: THREE.PerspectiveCamera,
	pool: LabelPool,
	cullingEnabled = false,
	elevationVisible = true,
	targetGroup?: THREE.Group,
): THREE.Group {
	const group = prepareLabelGroup(targetGroup)
	if (!world.provinces || !world.settlementRegions) return group

	const { r_xyz } = world.mesh
	const elevation = world.elevation
	const provinceCount = world.provinces.count

	const initialCameraUp = GLOBE_CAMERA_UP.set(0, 1, 0).applyQuaternion(
		camera.quaternion,
	)

	const realLons = world.realSettlement?.lons
	const realLats = world.realSettlement?.lats
	let activeCount = 0
	for (let p = 0; p < provinceCount; p++) {
		const name = names[p]
		if (!name) continue
		const hasRealCoord = world.realSettlement?.names[p] != null
		const region = world.settlementRegions[p] ?? -1
		if (!hasRealCoord && region < 0) continue
		const pop = hasRealCoord
			? (world.realSettlement?.population[p] ?? 0)
			: (world.urbanPopulation?.[p] ?? 0)
		const fontSize = provinceCounts
			? LABEL_FONT_SIZE_GLOBE * computeLabelScale(provinceCounts[p], name)
			: SETTLEMENT_LABEL_FONT_SIZE_GLOBE
		const markerScale = globeScaleForPop()
		const globePlacement = settlementLabelPositionGlobe(
			r_xyz,
			elevation,
			region,
			elevationVisible,
			hasRealCoord ? { lonDeg: realLons![p], latDeg: realLats![p] } : undefined,
		)

		const text = acquireLeaderlessLabel(pool, activeCount)
		applyGlobeLabelStyle(text)
		text.frustumCulled = cullingEnabled
		text.text = ""
		text.userData.settlementName = name
		text.fontSize = fontSize
		text.userData.settlementId = labelSettlementId(world, p, hasRealCoord)
		text.userData.settlementProvince = p
		text.userData.settlementPop = pop
		text.userData.globeNormal = globePlacement.normal
		text.userData.globeBasePosition = GLOBE_BASE_POSITION.copy(
			globePlacement.normal,
		)
			.multiplyScalar(globePlacement.radius)
			.clone()
		text.userData.globeLeaderStubLength =
			settlementGlobeLabelStubLength(markerScale)
		text.userData.globeLabelTangentOffset =
			fontSize * SETTLEMENT_LABEL_GLOBE_TANGENT_FACTOR
		text.userData.settlementBaseTangent = text.userData.globeLabelTangentOffset
		updateGlobeLabelPosition(text, initialCameraUp)
		orientGlobeLabel(text, camera.quaternion)
		text.visible = true
		group.add(text)
		activeCount++
	}

	hideUnusedPool(pool, activeCount)
	delete group.userData.globeCameraPosition
	updateGlobeLabelOrientations(group, camera, cullingEnabled)
	return group
}

export function buildMapSettlementLabels(
	world: SerializedGenesisWorld,
	{ names, provinceCounts }: SettlementLabelData,
	centerLongitudeDeg: number,
	projectionLatitudeDeg: number,
	pool: LabelPool,
	cullingEnabled = false,
	targetGroup?: THREE.Group,
): THREE.Group {
	const group = prepareLabelGroup(targetGroup)
	if (!world.provinces || !world.settlementRegions) return group

	const projection = createMapProjection(
		centerLongitudeDeg,
		projectionLatitudeDeg,
	)
	const { r_xyz } = world.mesh
	const elevation = world.elevation
	const provinceCount = world.provinces.count
	const wrapOffsets = cullingEnabled
		? [-projection.repeatWidth, 0, projection.repeatWidth]
		: [0]

	const realLons = world.realSettlement?.lons
	const realLats = world.realSettlement?.lats
	let activeCount = 0
	for (let p = 0; p < provinceCount; p++) {
		const name = names[p]
		if (!name) continue
		const hasRealCoord = world.realSettlement?.names[p] != null
		const region = world.settlementRegions[p] ?? -1
		if (!hasRealCoord && region < 0) continue
		const pop = hasRealCoord
			? (world.realSettlement?.population[p] ?? 0)
			: (world.urbanPopulation?.[p] ?? 0)
		const fontSize = provinceCounts
			? LABEL_FONT_SIZE_MAP * computeLabelScale(provinceCounts[p], name)
			: SETTLEMENT_LABEL_FONT_SIZE_MAP
		const markerRadius = mapRadiusForPop()
		const [px, py, pz] = hasRealCoord
			? settlementLabelPositionMapOverride(
					projection,
					realLons![p],
					realLats![p],
					markerRadius,
				)
			: labelPositionMap(projection, r_xyz, elevation, region, 0, 0)

		for (const wrapOffset of wrapOffsets) {
			const text = acquireLeaderlessLabel(pool, activeCount)
			applyMapLabelStyle(text)
			text.frustumCulled = cullingEnabled
			text.text = ""
			text.userData.settlementName = name
			text.userData.settlementId = labelSettlementId(world, p, hasRealCoord)
			text.userData.settlementWrapOffset = wrapOffset
			text.userData.settlementProvince = p
			text.userData.settlementPop = pop
			text.position.set(px + wrapOffset, py, pz)
			text.userData.settlementBaseY = py
			text.rotation.set(0, 0, 0)
			text.fontSize = fontSize
			text.visible = true
			group.add(text)
			activeCount++
		}
	}

	hideUnusedPool(pool, activeCount)
	return group
}
