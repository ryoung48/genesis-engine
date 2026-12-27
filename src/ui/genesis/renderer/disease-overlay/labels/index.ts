import * as THREE from "three"
import { Text } from "troika-three-text"
import jedarFontUrl from "@/ui/assets/fonts/Jedar.otf"
import { uiDisease as style } from "@/ui/components/tokens"
import type {
	BuildGlobeLabelsParams,
	BuildMapLabelsParams,
	CreateTextParams,
	DiseaseLabel,
	GatherClusterParams,
	LayoutLabelParams,
	TextGroup,
} from "@/ui/genesis/renderer/disease-overlay/labels/types"
import {
	createMapProjection,
	MAP_UNITS_PER_RADIAN,
} from "@/ui/genesis/renderer/map-projection"
import { LABEL_RENDER_ORDER } from "@/ui/genesis/renderer/nation-label-overlay/constants"
import type { DiseaseOverlay } from "@/ui/genesis/shared/disease-display/types"

const GLOBE_LIFT = 0.012

const MAP_Z = 0.03

/** Length of an even strip in standard deviations. */
const STRIP_LENGTH = Math.sqrt(12)

const LETTER_WIDTH = 0.62

const LENGTH_SHARE = 0.68

const HEIGHT_SHARE = 0.32

const MAX_FONT_SIZE = 0.05

const MAX_ANGLE = Math.PI / 4.5

/** Below this ratio of length to width the text stays level. */
const MIN_ELONGATION = 1.25

const MAX_ARC = 0.55

/** Regions of healthy land or sea that one name may bridge. */
const MAX_GAP = 5

const NORTH = new THREE.Vector3(0, 0, 1)

/** Collects the outbreaks that lie within a short gap of each other, over sea as well as land. */
function gatherCluster({
	overlay,
	gathered,
	start,
}: GatherClusterParams): number[] {
	const { adjOffset, adjList } = overlay.world.mesh
	const epidemic = overlay.regionEpidemic[start]
	const cluster: number[] = []
	const gaps = new Map([[start, 0]])
	const queue = [start]
	for (const region of queue) {
		const sick = overlay.regionEpidemic[region] === epidemic
		if (sick && !gathered[region]) {
			gathered[region] = 1
			cluster.push(region)
		}
		const gap = sick ? 0 : (gaps.get(region) ?? 0)
		for (let k = adjOffset[region]; k < adjOffset[region + 1]; k++) {
			const next = adjList[k]
			const nextGap = overlay.regionEpidemic[next] === epidemic ? 0 : gap + 1
			if (nextGap > MAX_GAP || nextGap >= (gaps.get(next) ?? Infinity)) continue
			gaps.set(next, nextGap)
			queue.push(next)
		}
	}
	return cluster
}

function layoutLabel({
	r_xyz,
	regions,
	name,
}: LayoutLabelParams): DiseaseLabel {
	const point = new THREE.Vector3()
	const center = new THREE.Vector3()
	for (const region of regions) center.add(point.fromArray(r_xyz, 3 * region))
	center.normalize()
	const east = new THREE.Vector3().crossVectors(NORTH, center)
	if (east.lengthSq() < 1e-8) east.set(1, 0, 0)
	east.normalize()
	const north = new THREE.Vector3().crossVectors(center, east)

	const flat = regions.map((region) => {
		point.fromArray(r_xyz, 3 * region)
		return [point.dot(east), point.dot(north)] as const
	})
	const mean = (value: (x: number, y: number) => number) =>
		flat.reduce((sum, [x, y]) => sum + value(x, y), 0) / flat.length
	const xx = mean((x) => x * x)
	const yy = mean((_, y) => y * y)
	const xy = mean((x, y) => x * y)
	const spread = Math.hypot((xx - yy) / 2, xy)
	const major = Math.sqrt((xx + yy) / 2 + spread)
	const minor = Math.sqrt(Math.max(0, (xx + yy) / 2 - spread))
	const angle =
		major > MIN_ELONGATION * minor
			? THREE.MathUtils.clamp(
					0.5 * Math.atan2(2 * xy, xx - yy),
					-MAX_ANGLE,
					MAX_ANGLE,
				)
			: 0

	const cos = Math.cos(angle)
	const sin = Math.sin(angle)
	const along = (x: number, y: number) => cos * x + sin * y
	const across = (x: number, y: number) => cos * y - sin * x
	const uu = mean((x, y) => along(x, y) ** 2)
	const uuuu = mean((x, y) => along(x, y) ** 4)
	const v = mean(across)
	const uuv = mean((x, y) => along(x, y) ** 2 * across(x, y))
	const curve = (uuv - uu * v) / Math.max(uuuu - uu * uu, 1e-12)
	const middle = v - curve * uu
	const length = STRIP_LENGTH * Math.sqrt(uu)
	const height =
		STRIP_LENGTH *
		Math.sqrt(
			mean((x, y) => (across(x, y) - curve * along(x, y) ** 2 - middle) ** 2),
		)
	const fontSize = Math.min(
		(LENGTH_SHARE * length) / (LETTER_WIDTH * name.length),
		HEIGHT_SHARE * height,
		MAX_FONT_SIZE,
	)
	const textLength = LETTER_WIDTH * name.length * fontSize
	const limit = MAX_ARC / Math.max(textLength, 1e-6)
	return {
		name,
		center: center
			.addScaledVector(east, -sin * middle)
			.addScaledVector(north, cos * middle)
			.normalize(),
		along: east.multiplyScalar(cos).addScaledVector(north, sin),
		fontSize,
		bend: THREE.MathUtils.clamp(2 * curve, -limit, limit),
	}
}

function layout(overlay: DiseaseOverlay): DiseaseLabel[] {
	const { regionEpidemic, names, world } = overlay
	const gathered = new Uint8Array(regionEpidemic.length)
	const largest = new Map<number, number[]>()
	for (let region = 0; region < regionEpidemic.length; region++) {
		const epidemic = regionEpidemic[region]
		if (epidemic < 0 || gathered[region]) continue
		const cluster = gatherCluster({ overlay, gathered, start: region })
		if (cluster.length > (largest.get(epidemic)?.length ?? 0))
			largest.set(epidemic, cluster)
	}
	return [...largest].flatMap(([epidemic, regions]) => {
		const name = names.get(epidemic)
		return name ? [layoutLabel({ r_xyz: world.mesh.r_xyz, regions, name })] : []
	})
}

function createText({ label, fontSize, bend, drape }: CreateTextParams): Text {
	const material = new THREE.MeshBasicMaterial({
		transparent: true,
		depthTest: false,
		depthWrite: false,
		toneMapped: false,
	})
	// Names lie on the ground, but turn to stay readable when the globe is seen upside down.
	material.onBeforeCompile = (shader) => {
		shader.uniforms.uBend = { value: bend }
		shader.uniforms.uDrape = { value: drape }
		shader.vertexShader = shader.vertexShader
			.replace(
				"void main() {",
				"uniform float uBend;\nuniform float uDrape;\nvarying float vNear;\nvoid main() {",
			)
			.replace(
				"#include <begin_vertex>",
				`#include <begin_vertex>
				if ((modelViewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).x < 0.0) transformed.xy *= -1.0;
				if (abs(uBend) > 1e-5) {
					float turn = transformed.x * uBend;
					float radius = 1.0 / uBend - transformed.y;
					transformed.xy = vec2(sin(turn) * radius, 1.0 / uBend - cos(turn) * radius);
				}
				transformed.z -= 0.5 * uDrape * dot(transformed.xy, transformed.xy);
				vec3 ground = (modelMatrix * vec4(transformed, 1.0)).xyz;
				vNear = mix(1.0, dot(ground, cameraPosition - ground), uDrape);`,
			)
		// Mountains must not cut into a name, so the far side is hidden here instead of by depth.
		shader.fragmentShader = shader.fragmentShader.replace(
			"void main() {",
			"varying float vNear;\nvoid main() {\n\tif (vNear < 0.0) discard;",
		)
	}
	const text = new Text()
	text.material = material
	text.font = jedarFontUrl
	text.text = label.name
	text.fontSize = fontSize
	text.letterSpacing = 0.06
	text.color = style.label
	text.outlineColor = style.labelHalo
	text.outlineOpacity = 0.55
	text.outlineWidth = "4%"
	text.outlineBlur = "14%"
	text.anchorX = "center"
	text.anchorY = "middle"
	text.renderOrder = LABEL_RENDER_ORDER
	text.frustumCulled = false
	return text
}

function groupOf({
	texts,
	onReady,
}: {
	texts: Text[]
	onReady: () => void
}): TextGroup {
	const group = new THREE.Group()
	for (const text of texts) {
		text.sync(onReady)
		group.add(text)
	}
	return { group, texts }
}

function buildGlobe({ labels, onReady }: BuildGlobeLabelsParams): TextGroup {
	const texts = labels.map((label) => {
		const text = createText({
			label,
			fontSize: label.fontSize,
			bend: label.bend,
			drape: 1,
		})
		text.quaternion.setFromRotationMatrix(
			new THREE.Matrix4().makeBasis(
				label.along,
				new THREE.Vector3().crossVectors(label.center, label.along),
				label.center,
			),
		)
		text.position.copy(label.center).multiplyScalar(1 + GLOBE_LIFT)
		return text
	})
	return groupOf({ texts, onReady })
}

function buildMap({
	labels,
	onReady,
	centerLongitudeDeg,
	projectionLatitudeDeg,
}: BuildMapLabelsParams): TextGroup {
	const projection = createMapProjection(
		centerLongitudeDeg,
		projectionLatitudeDeg,
	)
	const place = (point: THREE.Vector3) => {
		const { lon, lat } = projection.projectCartesian(point.x, point.y, point.z)
		return new THREE.Vector2(lon, lat)
	}
	const texts = labels.flatMap((label) => {
		const middle = place(label.center)
		const reach = Math.max(label.fontSize, 0.001)
		const ahead = place(
			label.center.clone().addScaledVector(label.along, reach).normalize(),
		).sub(middle)
		ahead.x = projection.wrapLongitude(ahead.x + projection.centerLongitude)
		// The flat map stretches land sideways towards the poles.
		const stretch = ahead.length() / reach
		const scale = MAP_UNITS_PER_RADIAN * stretch
		const [x, y] = projection.projectRadians(middle.x, middle.y)
		return [-projection.repeatWidth, 0, projection.repeatWidth].map((shift) => {
			const text = createText({
				label,
				fontSize: label.fontSize * scale,
				bend: label.bend / scale,
				drape: 0,
			})
			text.position.set(x + shift, y, MAP_Z)
			text.rotation.z = Math.atan2(ahead.y, ahead.x)
			return text
		})
	})
	return groupOf({ texts, onReady })
}

export const DISEASE_LABELS = { layout, buildGlobe, buildMap }
