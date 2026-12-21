import { updateClusterPositions } from "@/ui/genesis/galaxy/renderer/galaxy-scene/cluster"
import { surveyedLanes } from "./lanes"
import * as THREE from "three"
import type { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js"
import type { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js"
import { TABLES } from "@/model/starreach/tables"
import { uiStarreach } from "@/ui/components/tokens"
import { buildGalaxyLanes } from "@/ui/genesis/galaxy/renderer/galaxy-scene/lanes"
import { buildPartitionOverlay } from "@/ui/genesis/galaxy/renderer/galaxy-scene/partition-overlay"
import { buildStarPoints } from "@/ui/genesis/galaxy/renderer/galaxy-scene/points"
import { OVERLAY } from "@/ui/starreach/map/overlay"
import type { Camera, PaceSource } from "@/ui/starreach/map/overlay/types"
import { MAP_PALETTE } from "@/ui/starreach/map/palette"
import { PICKING } from "@/ui/starreach/map/picking"
import type {
	CameraPose,
	DeltaInput,
	Focus,
	NebulaLayerParams,
	OwnerLayersParams,
	SceneHandle,
	SceneParams,
	StarLayerParams,
	ViewInput,
} from "@/ui/starreach/map/types"
import { buildDust } from "./dust"
import type { Highlights } from "./types"

const NEBULA_VERTEX_SHADER = /* glsl */ `
	varying vec2 vUv;
	void main() {
		vUv = uv;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`

const NEBULA_FRAGMENT_SHADER = /* glsl */ `
	uniform vec3 uColor;
	uniform float uOpacity;
	varying vec2 vUv;
	void main() {
		float dist = length(2.0 * vUv - 1.0);
		if (dist >= 1.0) discard;
		float falloff = 1.0 - smoothstep(0.0, 1.0, dist);
		gl_FragColor = vec4(uColor, uOpacity * falloff);
	}
`

function starBodiesByClass(): Map<string, string[]> {
	return new Map(
		TABLES.starClasses().classes.map((entry) => [entry.id, entry.bodies]),
	)
}

function buildNebulaLayer({ map }: NebulaLayerParams): THREE.Group {
	const group = new THREE.Group()
	const material = new THREE.ShaderMaterial({
		uniforms: {
			uColor: { value: new THREE.Color(uiStarreach.scene.nebulaColor) },
			uOpacity: { value: uiStarreach.scene.nebulaOpacity },
		},
		vertexShader: NEBULA_VERTEX_SHADER,
		fragmentShader: NEBULA_FRAGMENT_SHADER,
		transparent: true,
		depthWrite: false,
	})
	for (const nebula of map.nebulas) {
		const mesh = new THREE.Mesh(
			new THREE.PlaneGeometry(2 * nebula.radius, 2 * nebula.radius),
			material,
		)
		mesh.position.set(nebula.x, nebula.y, uiStarreach.scene.nebulaZ)
		group.add(mesh)
	}
	return group
}

function disposeNebulaLayer(group: THREE.Group): void {
	const first = group.children[0] as THREE.Mesh | undefined
	if (first) (first.material as THREE.Material).dispose()
	for (const child of group.children) (child as THREE.Mesh).geometry.dispose()
}

function buildStarLayer({ map, surveyed }: StarLayerParams) {
	const starsOf = starBodiesByClass()
	const familyColors: Record<string, string> =
		uiStarreach.scene.starFamilyColors
	const fallback = new THREE.Color(uiStarreach.scene.starColor)
	const offsets = new Int32Array(map.systemCount + 1)
	const starSystem: number[] = []
	const starBody: string[] = []
	for (let system = 0; system < map.systemCount; system++) {
		for (const body of starsOf.get(map.starClass[system]!) ?? [""]) {
			starSystem.push(system)
			starBody.push(body)
		}
		offsets[system + 1] = starBody.length
	}
	return buildStarPoints({
		numSystems: map.systemCount,
		r_xy: map.positions,
		r_edge: new Uint8Array(map.systemCount),
		systemStarOffset: offsets,
		isBlackHole: (star) => starBody[star] === "black-hole",
		colorOf: (star) => {
			const hex = familyColors[starBody[star]!]
			const color = hex ? new THREE.Color(hex) : fallback.clone()
			return surveyed[starSystem[star]!] === 1
				? color
				: color.multiplyScalar(uiStarreach.scene.unsurveyedDim)
		},
	})
}

function buildOwnerLayers({ map, view }: OwnerLayersParams) {
	const { systemCount, positions } = map
	const colors = MAP_PALETTE.colors({ map, mapView: view.mapView })
	const partitions = colors.length / 3
	const overlay = buildPartitionOverlay({
		galaxy: {
			numSystems: systemCount,
			r_xy: positions,
			r_edge: new Uint8Array(systemCount),
			radius: {
				min: uiStarreach.scene.overlayInnerRadius,
				max: map.radius * uiStarreach.scene.overlayOuterRadiusScale,
			},
			adjOffset: map.laneAdjOffset,
			adjList: map.laneAdjList,
		},
		assignment: view.mapView.categories,
		colors,
		seeds: new Int32Array(partitions),
		size: new Int32Array(partitions),
		labelText: () => "",
		withBorderShadow: false,
	})
	const stars = buildStarLayer({ map, surveyed: view.surveyed })
	return { overlay, stars }
}

function sameArray(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
	if (a.length !== b.length) return false
	for (let i = 0; i < a.length; i++) {
		if (a[i] !== b[i]) return false
	}
	return true
}

export function createStarreachScene({
	canvas,
	overlay,
	map,
	view,
	onPick,
}: SceneParams): SceneHandle {
	const context = overlay.getContext("2d")!
	const overlayState = OVERLAY.init({ map, input: view })
	const renderer = new THREE.WebGLRenderer({
		canvas,
		antialias: true,
		alpha: true,
	})
	renderer.setClearColor(uiStarreach.scene.backgroundColor, 0)
	renderer.setPixelRatio(window.devicePixelRatio)
	const scene = new THREE.Scene()
	const dust = buildDust(map)
	scene.add(dust)
	const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20000)
	camera.position.z = 1000
	function visibleLanes(mask: Uint8Array): LineSegments2 {
		const lanes = surveyedLanes({ map, mask })
		return buildGalaxyLanes({ lanes, laneCount: lanes.length / 2, r_xy: map.positions, numSystems: map.systemCount }, [1, 1])
	}
	const lanes = visibleLanes(view.surveyed)
	const laneMaterial = lanes.material as LineMaterial
	laneMaterial.color.set(uiStarreach.map.laneColor)
	laneMaterial.opacity = uiStarreach.map.laneOpacity
	laneMaterial.linewidth = uiStarreach.map.laneWidthPx
	laneMaterial.blending = THREE.AdditiveBlending
	scene.add(lanes)
	const nebulas = buildNebulaLayer({ map })
	scene.add(nebulas)

	let layers = buildOwnerLayers({ map, view })
	let current: ViewInput = view
	scene.add(layers.overlay.group)
	scene.add(layers.stars.points, layers.stars.blackHolePoints)

	let zoom: number = uiStarreach.scene.zoomMin
	const center = new THREE.Vector2(0, 0)
	const frame2d: Camera = {
		hovered: PICKING.NONE,
		pointer: null,
		highlights: { colonies: true, deposits: true },
		left: 0,
		right: 0,
		top: 0,
		bottom: 0,
		zoom,
	}
	let frame = 0
	let glDirty = true

	function halfHeight(): number {
		return (
			(map.radius * uiStarreach.scene.viewMarginScale) /
			(zoom *
				Math.min(1, canvas.clientWidth / Math.max(1, canvas.clientHeight)))
		)
	}

	function applyCamera(): void {
		const aspect = canvas.clientWidth / Math.max(canvas.clientHeight, 1)
		const h = halfHeight()
		camera.left = center.x - h * aspect
		camera.right = center.x + h * aspect
		camera.top = center.y + h
		camera.bottom = center.y - h
		camera.updateProjectionMatrix()
		frame2d.left = camera.left
		frame2d.right = camera.right
		frame2d.top = camera.top
		frame2d.bottom = camera.bottom
		frame2d.zoom = zoom
	}

	function draw(): void {
		frame = 0
		const started = performance.now()
		applyCamera()
		if (glDirty) {
			const diameter =
				Math.min(32, 7 * Math.sqrt(zoom)) * window.devicePixelRatio
			for (const [layer, scale] of [[layers.stars.points, 1], [layers.stars.blackHolePoints, uiStarreach.scene.blackHoleScale]] as const) {
				if (layer.material instanceof THREE.ShaderMaterial)
					layer.material.uniforms.uSize!.value = diameter * scale
			}
			const extent = halfHeight() * zoom
			updateClusterPositions({
				geometry: layers.stars.points.geometry,
				clusterData: layers.stars.clusterData,
				camera: { top: extent, bottom: -extent, zoom },
				canvasHeightPx: canvas.clientHeight,
				pointSizePx: diameter / window.devicePixelRatio,
			})
			dust.material.opacity = Math.max(0.18, 0.9 / Math.sqrt(zoom))
			laneMaterial.opacity = Math.min(0.46, 0.18 + zoom * 0.025)
			renderer.render(scene, camera)
			glDirty = false
		}
		OVERLAY.draw({
			ctx: context,
			state: overlayState,
			camera: frame2d,
			width: Math.max(canvas.clientWidth, 1),
			height: Math.max(canvas.clientHeight, 1),
			dpr: window.devicePixelRatio,
			nowMs: started,
		})
		canvas.dataset.frameMs = (performance.now() - started).toFixed(2)
		if (OVERLAY.animating(overlayState)) requestDraw()
	}

	function requestDraw(): void {
		if (frame === 0) frame = requestAnimationFrame(draw)
	}

	function requestGl(): void {
		glDirty = true
		requestDraw()
	}

	function resize(): void {
		const width = Math.max(canvas.clientWidth, 1)
		const height = Math.max(canvas.clientHeight, 1)
		renderer.setSize(width, height, false)
		overlay.width = Math.round(width * window.devicePixelRatio)
		overlay.height = Math.round(height * window.devicePixelRatio)
		;(lanes.material as LineMaterial).resolution.set(width, height)
		overlayState.cache = null
		requestGl()
	}

	function hover(system: number) {
		if (system === frame2d.hovered) return
		frame2d.hovered = system
		canvas.classList.toggle(uiStarreach.canvasOverStar, system !== PICKING.NONE)
		requestDraw()
	}
	function clearHover() {
		frame2d.pointer = null
		requestDraw()
		hover(PICKING.NONE)
	}
	let dragging = false
	let lastX = 0
	let lastY = 0
	function worldPerPixel(): number {
		return (2 * halfHeight()) / Math.max(canvas.clientHeight, 1)
	}
	let travelled = 0
	function pickAt(event: PointerEvent): number {
		const rect = canvas.getBoundingClientRect()
		const scale = worldPerPixel()
		const x = center.x + (event.clientX - rect.left - rect.width / 2) * scale
		const y = center.y - (event.clientY - rect.top - rect.height / 2) * scale
		return PICKING.nearest({
			positions: map.positions,
			x,
			y,
			radius: uiStarreach.scene.pickRadiusPx * scale,
		})
	}
	function onPointerDown(event: PointerEvent): void {
		clearHover()
		dragging = true
		travelled = 0
		lastX = event.clientX
		lastY = event.clientY
		canvas.setPointerCapture(event.pointerId)
	}
	function onPointerMove(event: PointerEvent): void {
		if (!dragging) {
			frame2d.pointer = { x: event.offsetX, y: event.offsetY }
			requestDraw()
			hover(pickAt(event))
			return
		}
		const scale = worldPerPixel()
		travelled +=
			Math.abs(event.clientX - lastX) + Math.abs(event.clientY - lastY)
		center.x -= (event.clientX - lastX) * scale
		center.y += (event.clientY - lastY) * scale
		lastX = event.clientX
		lastY = event.clientY
		requestGl()
	}
	function onPointerUp(event: PointerEvent): void {
		const click =
			dragging &&
			event.type === "pointerup" &&
			travelled <= uiStarreach.scene.clickSlopPx
		dragging = false
		canvas.releasePointerCapture(event.pointerId)
		if (!click) return
		const system = pickAt(event)
		if (system !== PICKING.NONE) onPick(system)
	}
	function zoomBy(factor: number) {
		zoom = THREE.MathUtils.clamp(
			zoom * factor,
			uiStarreach.scene.zoomMin,
			uiStarreach.scene.zoomMax,
		)
		requestGl()
	}
	function onWheel(event: WheelEvent): void {
		event.preventDefault()
		const rect = canvas.getBoundingClientRect()
		const aspect = rect.width / Math.max(rect.height, 1)
		const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2
		const ny = (0.5 - (event.clientY - rect.top) / rect.height) * 2
		const before = halfHeight()
		zoomBy(uiStarreach.scene.zoomStep ** -event.deltaY)
		const after = halfHeight()
		center.x += nx * aspect * (before - after)
		center.y += ny * (before - after)
		requestGl()
	}
	canvas.addEventListener("pointerleave", clearHover)
	canvas.addEventListener("pointerdown", onPointerDown)
	canvas.addEventListener("pointermove", onPointerMove)
	canvas.addEventListener("pointerup", onPointerUp)
	canvas.addEventListener("pointercancel", onPointerUp)
	canvas.addEventListener("wheel", onWheel, { passive: false })

	function disposeLayers(): void {
		scene.remove(layers.overlay.group)
		scene.remove(layers.stars.points, layers.stars.blackHolePoints)
		layers.overlay.dispose()
		layers.stars.points.geometry.dispose()
		;(layers.stars.points.material as THREE.Material).dispose()
		layers.stars.blackHolePoints.geometry.dispose()
		;(layers.stars.blackHolePoints.material as THREE.Material).dispose()
	}

	function layersChanged(next: ViewInput): boolean {
		return (
			next.mapView.mode !== current.mapView.mode ||
			!sameArray(next.mapView.categories, current.mapView.categories) ||
			!sameArray(next.surveyed, current.surveyed) ||
			next.mapView.legend.length !== current.mapView.legend.length
		)
	}

	function setView(next: ViewInput): void {
		const rebuild = layersChanged(next)
		if (!sameArray(next.surveyed, current.surveyed)) {
			const replacement = visibleLanes(next.surveyed)
			lanes.geometry.dispose()
			lanes.geometry = replacement.geometry
			replacement.material.dispose()
		}
		current = next
		OVERLAY.setView({ state: overlayState, input: next })
		if (rebuild) {
			disposeLayers()
			layers = buildOwnerLayers({ map, view: next })
			scene.add(layers.overlay.group)
			scene.add(layers.stars.points, layers.stars.blackHolePoints)
		}
		requestGl()
	}

	function pushDelta({ day, battles, tracks }: DeltaInput): void {
		OVERLAY.pushDelta({
			state: overlayState,
			day,
			battles,
			tracks,
			nowMs: performance.now(),
		})
		requestDraw()
	}

	function setPace(pace: PaceSource): void {
		OVERLAY.setPace({
			state: overlayState,
			daysPerSecond: OVERLAY.daysPerSecondOf(pace),
			nowMs: performance.now(),
		})
		requestDraw()
	}

	function centerOn(focus: Focus): void {
		center.set(focus.x, focus.y)
		zoom = Math.max(zoom, uiStarreach.scene.focusZoom)
		requestGl()
	}

	function dispose(): void {
		cancelAnimationFrame(frame)
		canvas.removeEventListener("pointerleave", clearHover)
		canvas.removeEventListener("pointerdown", onPointerDown)
		canvas.removeEventListener("pointermove", onPointerMove)
		canvas.removeEventListener("pointerup", onPointerUp)
		canvas.removeEventListener("pointercancel", onPointerUp)
		canvas.removeEventListener("wheel", onWheel)
		disposeLayers()
		lanes.geometry.dispose()
		;(lanes.material as THREE.Material).dispose()
		scene.remove(nebulas)
		disposeNebulaLayer(nebulas)
		dust.geometry.dispose()
		dust.material.map?.dispose()
		dust.material.dispose()
		renderer.dispose()
	}

	resize()
	function resetCamera() {
		center.set(0, 0)
		zoom = uiStarreach.scene.zoomMin
		requestGl()
	}
	function pose(): CameraPose {
		return { x: center.x, y: center.y, zoom }
	}
	function setPose(next: CameraPose): void {
		center.set(next.x, next.y)
		zoom = next.zoom
		requestGl()
	}
	function setHighlights(value: Highlights) {
		frame2d.highlights = value
		requestDraw()
	}
	return {
		pose,
		setPose,
		setHighlights,
		resetCamera,
		setView,
		pushDelta,
		setPace,
		centerOn,
		resize,
		dispose,
	}
}
