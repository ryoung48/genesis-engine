import * as THREE from "three"
import { SETTLEMENT_ICONS } from "@/ui/genesis/renderer/settlement-icons"
import { CAPITAL_SCALE_MULTIPLIER } from "@/ui/genesis/renderer/settlement-overlay"
import type {
	MarkerScreenParams,
	MarkerWorldRadiusParams,
	OverlapsPlacedParams,
	PlacedMarker,
	RaiseLabelParams,
	SettlementLabelCullingParams,
	SettlementMarkerCullingParams,
} from "@/ui/genesis/renderer/types"

export const FIXED_PX_RADIUS = 0.75
const SCREEN_SCALE_RESPONSIVENESS = 0.5
const REFERENCE_GLOBE_DISTANCE = 3
const REFERENCE_GLOBE_FOV_DEG = 50
export const LABEL_PADDING_PX = 14
// Share of an icon that has to stay clear of its neighbours.
export const ICON_CLEARANCE = 0.8
const projected = new THREE.Vector3()
const worldPosition = new THREE.Vector3()
const cameraPosition = new THREE.Vector3()

interface MarkerCandidate extends PlacedMarker {
	object: THREE.Object3D
	isCapital: boolean
	priority: number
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

// Pixels per unit of world length: at the reference view, and at a marker's own distance.
export function markerScreen({ camera, height }: MarkerScreenParams) {
	if (camera instanceof THREE.OrthographicCamera) {
		const reference = height / (camera.top - camera.bottom)
		return { reference, actualAt: () => reference * camera.zoom }
	}
	const reference =
		height /
		(2 *
			REFERENCE_GLOBE_DISTANCE *
			Math.tan(THREE.MathUtils.degToRad(REFERENCE_GLOBE_FOV_DEG) / 2))
	const perspective =
		height /
		(2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.zoom)
	return { reference, actualAt: (distance: number) => perspective / distance }
}

// Markers grow more slowly than the map while zooming in.
export function markerWorldRadius({
	radius,
	reference,
	actual,
}: MarkerWorldRadiusParams): number {
	return (
		radius / (reference * (actual / reference) ** SCREEN_SCALE_RESPONSIVENESS)
	)
}

export function overlapsPlaced({
	x,
	y,
	halfSize,
	placed,
}: OverlapsPlacedParams): boolean {
	return placed.some(
		(other) =>
			(x - other.x) ** 2 + (y - other.y) ** 2 <
			(halfSize + other.halfSize) ** 2,
	)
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
	const { reference, actualAt } = markerScreen({ camera, height })
	const candidates: MarkerCandidate[] = []
	for (const marker of group.children) {
		marker.visible = true
		const isCapital = Boolean(marker.userData.isCapital)
		const radius = FIXED_PX_RADIUS * (isCapital ? CAPITAL_SCALE_MULTIPLIER : 1)
		worldPosition.copy(marker.position).applyMatrix4(group.matrixWorld)
		const actual = actualAt(worldPosition.distanceTo(cameraPosition))
		const iconScale = SETTLEMENT_ICONS.fit({
			marker,
			magnification: actual / reference,
		})
		const worldRadius = markerWorldRadius({
			radius: radius * iconScale,
			reference,
			actual,
		})
		const id = markerKey(marker)
		if (id !== undefined) rises.set(id, worldRadius * (1 - 1 / iconScale))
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
				worldRadius * actual * ICON_CLEARANCE,
			),
		})
	}

	candidates.sort(
		(a, b) =>
			Number(b.isCapital) - Number(a.isCapital) || b.priority - a.priority,
	)
	const placed: MarkerCandidate[] = []
	for (const candidate of candidates) {
		const visible = !overlapsPlaced({ ...candidate, placed })
		candidate.object.visible = visible
		const key = markerKey(candidate.object)
		if (key !== undefined) visibility.set(key, visible)
		if (visible) placed.push(candidate)
	}
}

/** Lifts a name clear of a marker taller than the plain dot. Whatever places the label again also undoes the lift. */
function raiseLabel({ label, rise }: RaiseLabelParams): void {
	const last: { from: THREE.Vector3; to: THREE.Vector3 } | undefined =
		label.userData.settlementRaise
	if (!last && rise === 0) return
	const from = last?.to.equals(label.position)
		? last.from
		: label.position.clone()
	label.position.copy(from)
	label.translateY(rise)
	label.userData.settlementRaise = { from, to: label.position.clone() }
}

export function applySettlementLabelCulling({
	group,
	isGlobe,
	visibility,
	rises,
}: SettlementLabelCullingParams): void {
	if (!group?.visible) return
	for (const label of group.children) {
		const key = markerKey(label)
		if (key === undefined) continue
		label.visible =
			(!isGlobe || label.userData.globeLabelFacingCamera !== false) &&
			visibility.get(key) !== false
		if (label.visible) raiseLabel({ label, rise: rises.get(key) ?? 0 })
	}
}
