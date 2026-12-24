import * as THREE from "three"
import type {
	RotateForProjectionParams,
	SplitMapPointsParams,
} from "@/ui/genesis/renderer/types"

export const MAP_UNITS_PER_RADIAN = 2 / Math.PI
export const MAP_LONGITUDE_COPY_OFFSETS = [
	0,
	-2 * Math.PI,
	2 * Math.PI,
] as const

export function splitMapPoints({
	points,
	halfWidth,
	repeatWidth,
}: SplitMapPointsParams): THREE.Vector3[][] {
	if (points.length < 2) return points.length === 0 ? [] : [points]
	const segments: THREE.Vector3[][] = [[points[0]]]
	for (let i = 1; i < points.length; i++) {
		const current = points[i]
		const previous = points[i - 1]
		if (Math.abs(current.x - previous.x) > halfWidth) {
			const sign = Math.sign(previous.x) || 1
			const unwrappedCurrentX = current.x - sign * repeatWidth
			const edgeX = sign * halfWidth
			const denom = unwrappedCurrentX - previous.x
			const t = THREE.MathUtils.clamp(
				denom !== 0 ? (edgeX - previous.x) / denom : 0,
				0,
				1,
			)
			const y = THREE.MathUtils.lerp(previous.y, current.y, t)
			const z = THREE.MathUtils.lerp(previous.z, current.z, t)
			segments[segments.length - 1].push(new THREE.Vector3(edgeX, y, z))
			segments.push([new THREE.Vector3(-edgeX, y, z), current])
			continue
		}
		segments[segments.length - 1].push(current)
	}
	return segments.filter((segment) => segment.length >= 2)
}
export const MAX_MAP_PROJECTION_LATITUDE_DEG = 90

function wrapLongitudeRadians(longitude: number, centerLongitude = 0): number {
	let wrapped = longitude - centerLongitude
	if (wrapped > Math.PI) wrapped -= 2 * Math.PI
	else if (wrapped < -Math.PI) wrapped += 2 * Math.PI
	return wrapped
}

function rotateForProjection({
	x,
	y,
	z,
	centerLongitude,
	centerLatitude,
}: RotateForProjectionParams) {
	const cosLon = Math.cos(centerLongitude)
	const sinLon = Math.sin(centerLongitude)
	const xLon = cosLon * x + sinLon * y
	const yLon = -sinLon * x + cosLon * y
	const cosLat = Math.cos(centerLatitude)
	const sinLat = Math.sin(centerLatitude)
	return {
		x: cosLat * xLon + sinLat * z,
		y: yLon,
		z: -sinLat * xLon + cosLat * z,
	}
}

export function createMapProjection(
	centerLongitudeDeg: number,
	projectionLatitudeDeg = 0,
) {
	const centerLongitude = THREE.MathUtils.degToRad(centerLongitudeDeg)
	const centerLatitude = THREE.MathUtils.degToRad(
		THREE.MathUtils.clamp(
			projectionLatitudeDeg,
			-MAX_MAP_PROJECTION_LATITUDE_DEG,
			MAX_MAP_PROJECTION_LATITUDE_DEG,
		),
	)
	const halfWidth = 2
	const repeatWidth = 4

	return {
		centerLongitude,
		projectionLatitudeDeg,
		halfWidth,
		repeatWidth,
		worldRotation() {
			const inverse = new THREE.Matrix4()
				.makeRotationZ(centerLongitude)
				.multiply(new THREE.Matrix4().makeRotationY(-centerLatitude))
			return new THREE.Matrix3().setFromMatrix4(inverse)
		},
		clampX(value: number) {
			return THREE.MathUtils.clamp(value, -halfWidth, halfWidth)
		},
		clampY(value: number) {
			return THREE.MathUtils.clamp(value, -1, 1)
		},
		wrapLongitude(longitude: number) {
			return wrapLongitudeRadians(longitude, centerLongitude)
		},
		projectCartesian(x: number, y: number, z: number) {
			const rotated = rotateForProjection({
				x,
				y,
				z,
				centerLongitude,
				centerLatitude,
			})
			return {
				lon: Math.atan2(rotated.y, rotated.x),
				lat: Math.asin(THREE.MathUtils.clamp(rotated.z, -1, 1)),
			}
		},
		projectRadians(lon: number, lat: number, z = 0) {
			return [
				lon * MAP_UNITS_PER_RADIAN,
				lat * MAP_UNITS_PER_RADIAN,
				z,
			] as const
		},
		projectDegrees(lonDeg: number, latDeg: number, z = 0) {
			const lon = THREE.MathUtils.degToRad(lonDeg)
			const lat = THREE.MathUtils.degToRad(latDeg)
			const cosLat = Math.cos(lat)
			const projected = this.projectCartesian(
				cosLat * Math.cos(lon),
				cosLat * Math.sin(lon),
				Math.sin(lat),
			)
			return this.projectRadians(projected.lon, projected.lat, z)
		},
	}
}
