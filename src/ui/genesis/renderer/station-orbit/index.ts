import * as THREE from "three"
import { uiPalette } from "@/ui/components/tokens"
import { BODY_MARKER } from "@/ui/genesis/renderer/body-marker"
import {
	createNameLabel,
	createNameLeaderLine,
	setNameLabelOpacity,
	updateLabelPlacement,
} from "@/ui/genesis/renderer/body-name-label"
import { STATION_MODEL } from "@/ui/genesis/renderer/station-model"
import type {
	BuildStationOrbitsInput,
	PlacedStation,
	StationOrbitLayout,
	StationOrbitState,
} from "@/ui/genesis/renderer/station-orbit/types"
import { STATION_STYLE } from "@/ui/genesis/renderer/station-style"

// Orbit radius on screen, as a fraction of the viewport's half-height, over
// which a station's ring and name fade in, so they never crowd its host.
const MARKER_ORBIT_SCREEN = { gone: 0.06, full: 0.15 }
const LABEL_ORBIT_SCREEN = { gone: 0.15, full: 0.3 }
const FIRST_PHASE = 0.8
// The default camera looks straight down on the orbits, so stations lean over
// to show their sides.
const MODEL_TILT = -1

function buildStationOrbits({
	stations,
	showNames,
	showMarkers,
}: BuildStationOrbitsInput): StationOrbitState {
	const group = new THREE.Group()
	let orbit: StationOrbitLayout = {
		unit: 1,
		orbitRadius: 1,
		size: 1,
		planeInclination: 0,
		periodDays: 1,
	}
	const placed = stations.map(({ kind }, index): PlacedStation => {
		const anchor = new THREE.Group()
		const model = STATION_MODEL.build(kind)
		anchor.add(model)
		group.add(anchor)
		const marker = showMarkers
			? BODY_MARKER.create(
					new THREE.Color(
						uiPalette.station[STATION_STYLE.GROUPS[kind]],
					).getHex(),
				)
			: undefined
		if (marker) anchor.add(marker)
		const label = showNames
			? createNameLabel(STATION_STYLE.LABELS[kind])
			: undefined
		const leader = showNames ? createNameLeaderLine() : undefined
		if (label && leader) anchor.add(label, leader)
		return {
			anchor,
			model,
			phase: FIRST_PHASE + (index * 2 * Math.PI) / stations.length,
			marker,
			label,
			leader,
		}
	})

	const world = new THREE.Vector3()
	const parentQuaternion = new THREE.Quaternion()

	return {
		group,
		layout(next) {
			orbit = next
			group.scale.setScalar(next.unit)
			group.rotation.x = next.planeInclination
			for (const { model } of placed) model.scale.setScalar(next.size)
		},
		setDay(day) {
			for (const { anchor, model, phase } of placed) {
				const angle = phase + (2 * Math.PI * day) / orbit.periodDays
				anchor.position.set(
					orbit.orbitRadius * Math.cos(angle),
					orbit.orbitRadius * Math.sin(angle),
					0,
				)
				model.rotation.set(MODEL_TILT, 0, angle)
			}
		},
		updateForCamera(camera) {
			const halfHeightTangent = Math.tan(
				THREE.MathUtils.degToRad(camera.fov) / 2,
			)
			group.getWorldQuaternion(parentQuaternion)
			for (const { anchor, marker, label, leader } of placed) {
				anchor.getWorldPosition(world)
				const distance = camera.position.distanceTo(world)
				const screenUnit = Math.max(distance * halfHeightTangent, 1e-12)
				const orbitScreen = (orbit.orbitRadius * orbit.unit) / screenUnit
				if (marker)
					BODY_MARKER.update({
						marker,
						camera,
						projectedRadius: (orbit.size * orbit.unit) / screenUnit,
						visibility: THREE.MathUtils.smoothstep(
							orbitScreen,
							MARKER_ORBIT_SCREEN.gone,
							MARKER_ORBIT_SCREEN.full,
						),
					})
				if (!label || !leader) continue
				setNameLabelOpacity({
					label,
					leader,
					opacity: THREE.MathUtils.smoothstep(
						orbitScreen,
						LABEL_ORBIT_SCREEN.gone,
						LABEL_ORBIT_SCREEN.full,
					),
				})
				if (!label.visible) continue
				const markerRadius = marker?.visible
					? BODY_MARKER.worldRadius({ camera, distance }) / orbit.unit
					: 0
				updateLabelPlacement(
					label,
					leader,
					Math.max(orbit.size, markerRadius),
					parentQuaternion,
					camera,
				)
			}
		},
		owns: (object) =>
			placed.some(
				({ model, marker }) => object.parent === model || object === marker,
			),
		focus: () => ({
			position: placed[0]!.anchor.getWorldPosition(new THREE.Vector3()),
			radius: orbit.size * orbit.unit,
		}),
		dispose() {
			for (const { label } of placed) label?.dispose()
		},
	}
}

export const STATION_ORBIT = { build: buildStationOrbits }
