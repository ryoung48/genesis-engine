import * as THREE from "three"
import { uiParchment } from "@/ui/components/tokens"
import { MAP_UNITS_PER_RADIAN } from "@/ui/genesis/renderer/map-projection"
import { SETTLEMENT_LABEL_OFFSET_GLOBE_Y } from "@/ui/genesis/renderer/nation-label-overlay/settlement-labels"
import {
	CAPITAL_SCALE_MULTIPLIER,
	globeScaleForPop,
	mapRadiusForPop,
} from "@/ui/genesis/renderer/settlement-overlay"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type {
	FarParams,
	LabelShift,
	RaiseLabelParams,
	SettlementLabelCullingParams,
	SettlementMarkerCullingParams,
} from "@/ui/genesis/renderer/types"

const FIXED_PX_RADIUS = 0.75
const SCREEN_SCALE_RESPONSIVENESS = 0.5
const REFERENCE_GLOBE_DISTANCE = 3
const REFERENCE_GLOBE_FOV_DEG = 50
const LABEL_PADDING_PX = 14
const ICON_CLEARANCE = 0.8
const [fadeFrom, fadeTo] = uiParchment.sprawl.markFadePx
/**
 * How far out, against half the screen, towns and names are still worked on. Wider than the reach of the town clearings, so
 * that every mark they read is up to date.
 */
const NEARBY = 2
const UNMOVED: LabelShift = { across: 0, up: 0 }
const projected = new THREE.Vector3()
const worldPosition = new THREE.Vector3()
const cameraPosition = new THREE.Vector3()

interface MarkerCandidate {
	object: THREE.Object3D
	isCapital: boolean
	priority: number
	x: number
	y: number
	halfSize: number
}

export function createSettlementFrustum(camera: THREE.Camera): THREE.Frustum {
	camera.updateWorldMatrix(true, false)
	return new THREE.Frustum().setFromProjectionMatrix(
		new THREE.Matrix4().multiplyMatrices(
			camera.projectionMatrix,
			camera.matrixWorldInverse,
		),
	)
}

/** A world with high technology has far more towns than a close view holds, and the rest cost nothing while hidden. */
function isFar({ position, camera }: FarParams): boolean {
	projected.copy(position).project(camera)
	return Math.abs(projected.x) > NEARBY || Math.abs(projected.y) > NEARBY
}

function markerKey(object: THREE.Object3D): string | undefined {
	const id: string | undefined = object.userData.settlementId
	if (id !== undefined)
		return `${id}:${object.userData.settlementWrapOffset ?? 0}`
}

export function applySettlementMarkerCollisionCulling({
	group,
	viewport: { camera, width, height, frustum },
	visibility,
	rises,
}: SettlementMarkerCullingParams): void {
	if (!group?.visible || width <= 0 || height <= 0) return
	group.updateWorldMatrix(true, false)
	cameraPosition.setFromMatrixPosition(camera.matrixWorld)
	const isMap = camera instanceof THREE.OrthographicCamera
	const reference = isMap
		? height / (camera.top - camera.bottom)
		: height /
			(2 *
				REFERENCE_GLOBE_DISTANCE *
				Math.tan(THREE.MathUtils.degToRad(REFERENCE_GLOBE_FOV_DEG) / 2))
	const perspectiveFactor = isMap
		? 0
		: height /
			(2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.zoom)
	const candidates: MarkerCandidate[] = []
	for (const marker of group.children) {
		if (marker instanceof THREE.LOD && !markerKey(marker)) continue
		worldPosition.copy(marker.position).applyMatrix4(group.matrixWorld)
		marker.visible = !isFar({ position: worldPosition, camera })
		if (!marker.visible) continue
		const isCapital = Boolean(marker.userData.isCapital)
		const radius = FIXED_PX_RADIUS * (isCapital ? CAPITAL_SCALE_MULTIPLIER : 1)
		const actual = isMap
			? reference * camera.zoom
			: perspectiveFactor / worldPosition.distanceTo(cameraPosition)
		const magnification = actual / reference
		const shownRadius =
			radius * magnification ** (1 - SCREEN_SCALE_RESPONSIVENESS)
		const iconScale: number = marker.userData.iconScale ?? 1
		const worldRadius = (shownRadius * iconScale) / actual
		const id = markerKey(marker)
		// The mark gives way to the town's houses as they grow large enough to speak for it.
		const housePx =
			uiParchment.sprawl.house * (isMap ? MAP_UNITS_PER_RADIAN : 1) * actual
		const shown = marker.userData.sprawlRadius
			? 1 - THREE.MathUtils.smoothstep(housePx, fadeFrom, fadeTo)
			: 1
		if (marker.userData.sprawlRadius)
			(
				marker as THREE.Mesh<THREE.BufferGeometry, THREE.Material>
			).material.opacity = shown
		// A drawing that stands on its spot reaches higher above it than a dot does.
		const top = 1 + 2 * (marker.userData.iconRise ?? 0)
		if (id !== undefined) {
			const [across, up]: TownPoint = marker.userData.sprawlName ?? [
				0,
				marker.userData.sprawlRadius ?? 0,
			]
			const spread = (1 - shown) * (isMap ? MAP_UNITS_PER_RADIAN : 1)
			const usual = isMap
				? mapRadiusForPop()
				: globeScaleForPop() / 2 + SETTLEMENT_LABEL_OFFSET_GLOBE_Y
			rises.set(id, {
				across: across * spread,
				up:
					worldRadius * shown * (top - 1 / iconScale) +
					up * spread -
					(1 - shown) * usual,
			})
		}
		const sprite = marker instanceof THREE.Sprite
		const baseRadius = marker.userData.baseRadius ?? 1
		marker.scale.setScalar(sprite ? worldRadius * 2 : worldRadius / baseRadius)
		marker.updateWorldMatrix(false, false)
		if (
			sprite
				? !frustum.intersectsSprite(marker)
				: !frustum.intersectsObject(marker)
		)
			continue

		projected.copy(worldPosition).project(camera)
		candidates.push({
			object: marker,
			isCapital,
			priority: marker.userData.settlementPop ?? 0,
			x: (projected.x * 0.5 + 0.5) * width,
			y: (0.5 - projected.y * 0.5) * height,
			halfSize: Math.max(
				radius + LABEL_PADDING_PX,
				shownRadius * iconScale * ICON_CLEARANCE * shown,
			),
		})
	}

	candidates.sort(
		(a, b) =>
			Number(b.isCapital) - Number(a.isCapital) || b.priority - a.priority,
	)
	const placed: MarkerCandidate[] = []
	for (const candidate of candidates) {
		const visible = !placed.some((other) => {
			const dx = candidate.x - other.x
			const dy = candidate.y - other.y
			return dx * dx + dy * dy < (candidate.halfSize + other.halfSize) ** 2
		})
		candidate.object.visible = visible
		const key = markerKey(candidate.object)
		if (key !== undefined) visibility.set(key, visible)
		if (visible) placed.push(candidate)
	}
}

/** Moves a name clear of a marker taller than the plain dot, or of the town that it has spread into. Whatever places the label again also undoes the lift. */
function raiseLabel({ label, shift }: RaiseLabelParams): void {
	const last: { from: THREE.Vector3; to: THREE.Vector3 } | undefined =
		label.userData.settlementRaise
	if (!last && !shift.across && !shift.up) return
	const from = last?.to.equals(label.position)
		? last.from
		: label.position.clone()
	label.position.copy(from)
	label.translateX(shift.across)
	label.translateY(shift.up)
	label.userData.settlementRaise = { from, to: label.position.clone() }
}

export function applySettlementLabelCulling({
	group,
	camera,
	pixel,
	visibility,
	rises,
}: SettlementLabelCullingParams): void {
	if (!group?.visible) return
	group.updateWorldMatrix(true, false)
	const isGlobe = camera instanceof THREE.PerspectiveCamera
	for (const label of group.children) {
		if (label.userData.settlementId === undefined) continue
		worldPosition.copy(label.position).applyMatrix4(group.matrixWorld)
		if (isFar({ position: worldPosition, camera })) {
			label.visible = false
			continue
		}
		const key = markerKey(label)!
		label.visible =
			(!isGlobe || label.userData.globeLabelFacingCamera !== false) &&
			visibility.get(key) !== false
		const { fontSize } = label as THREE.Object3D & { fontSize?: number }
		if (fontSize)
			label.scale.setScalar(
				Math.min(1, (uiParchment.settlement.labelMaxPx * pixel) / fontSize),
			)
		if (label.visible) raiseLabel({ label, shift: rises.get(key) ?? UNMOVED })
	}
}
