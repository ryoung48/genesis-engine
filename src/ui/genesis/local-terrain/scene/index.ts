import * as THREE from "three"
import { MapControls } from "three/examples/jsm/controls/MapControls.js"
import { LATTICE } from "@/model/geography/terrain/local-terrain/lattice"
import { GROUND_COVER } from "@/ui/genesis/local-terrain/cover"
import { SCENE_FRAME } from "@/ui/genesis/local-terrain/scene/frame"
import type { SceneFrame } from "@/ui/genesis/local-terrain/scene/frame/types"
import { SCENE_LEVELS } from "@/ui/genesis/local-terrain/scene/levels"
import type {
	LevelSpec,
	SharedUniforms,
} from "@/ui/genesis/local-terrain/scene/levels/types"
import {
	SKY_FRAGMENT,
	SKY_VERTEX,
} from "@/ui/genesis/local-terrain/scene/shaders/sky"
import type {
	DataTextureParams,
	LocalScene,
	LocalSceneParams,
	RiverPiecesParams,
	ShowParams,
} from "@/ui/genesis/local-terrain/scene/types"
import { createRenderScheduler } from "@/ui/genesis/renderer/render-scheduler"

// Lattice points are about 0.2 km apart, so the finest level is drawn to about 3 m
const LEVELS: Record<"full" | "light", readonly LevelSpec[]> = {
	full: [
		{ across: null, texels: 1536, squares: 320, within: 1e4 },
		{ across: 512, texels: 2048, squares: 512, within: 1e4 },
		{ across: 128, texels: 2048, squares: 512, within: 45 },
		{ across: 32, texels: 2048, squares: 512, within: 11 },
	],
	light: [
		{ across: null, texels: 768, squares: 160, within: 1e4 },
		{ across: 512, texels: 1024, squares: 256, within: 1e4 },
		{ across: 128, texels: 1024, squares: 256, within: 45 },
		{ across: 32, texels: 1024, squares: 256, within: 11 },
	],
}
const MOST_PIXELS = { full: 2, light: 1.5 }
const FIELD_OF_VIEW = 40
const EXPOSURE = 1.08
// Low enough in the south-west for the ground to show its shape
const SUN = new THREE.Vector3(-0.72, 0.62, 0.42).normalize()
const START = { distanceKm: 76, angle: (50 * Math.PI) / 180 }
const DISTANCE_KM = { least: 1.6, most: 120 }
const FLATTEST_ANGLE = (80 * Math.PI) / 180
const CLEARANCE_KM = 0.25
// The distance fades into the sky from this share of the way to the edge
const FADE_FROM = 0.72
// Levels are drawn again once the camera has rested this long
const REST_MS = 120

function dataTexture({
	data,
	side,
	numbers,
}: DataTextureParams): THREE.DataTexture {
	const format =
		numbers === 1
			? THREE.RedFormat
			: numbers === 2
				? THREE.RGFormat
				: THREE.RGBAFormat
	// Heights are read point by point, which needs their full width; the rest is blended on the way
	const texture =
		numbers === 1
			? new THREE.DataTexture(data, side, side, format, THREE.FloatType)
			: new THREE.DataTexture(
					Uint16Array.from(data, THREE.DataUtils.toHalfFloat),
					side,
					side,
					format,
					THREE.HalfFloatType,
				)
	const filter = numbers === 1 ? THREE.NearestFilter : THREE.LinearFilter
	texture.minFilter = filter
	texture.magFilter = filter
	texture.needsUpdate = true
	return texture
}

function riverPieces({
	scenery: { area, surroundings },
	frame,
}: RiverPiecesParams): THREE.InstancedBufferGeometry {
	const lines = [
		...surroundings.rivers.map((line) => ({
			line,
			scale: surroundings.grid.stride,
			from: 0,
		})),
		...area.streams.map((line) => ({ line, scale: 1, from: frame.margin })),
	]
	const count = lines.reduce((sum, { line }) => sum + line.widths.length - 1, 0)
	const ends = {
		from: new Float32Array(2 * count),
		to: new Float32Array(2 * count),
	}
	const width = new Float32Array(2 * count)
	let next = 0
	for (const { line, scale, from } of lines)
		for (let at = 0; at + 1 < line.widths.length; at++) {
			for (let axis = 0; axis < 2; axis++) {
				ends.from[next + axis] = from + scale * line.points[2 * at + axis]
				ends.to[next + axis] = from + scale * line.points[2 * at + 2 + axis]
				width[next + axis] = line.widths[at + axis]
			}
			next += 2
		}
	const geometry = new THREE.InstancedBufferGeometry()
	geometry.setAttribute(
		"position",
		new THREE.BufferAttribute(
			new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]),
			3,
		),
	)
	geometry.setIndex([0, 1, 2, 0, 2, 3])
	geometry.setAttribute(
		"aFrom",
		new THREE.InstancedBufferAttribute(ends.from, 2),
	)
	geometry.setAttribute("aTo", new THREE.InstancedBufferAttribute(ends.to, 2))
	geometry.setAttribute("aWidth", new THREE.InstancedBufferAttribute(width, 2))
	geometry.instanceCount = count
	return geometry
}

function create({ canvas, light }: LocalSceneParams): LocalScene {
	const size = light ? "light" : "full"
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, MOST_PIXELS[size]))
	renderer.toneMapping = THREE.ACESFilmicToneMapping
	renderer.toneMappingExposure = EXPOSURE
	const scene = new THREE.Scene()
	const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.05, 600)
	const controls = new MapControls(camera, canvas)
	controls.minDistance = DISTANCE_KM.least
	controls.maxDistance = DISTANCE_KM.most
	controls.maxPolarAngle = FLATTEST_ANGLE
	controls.zoomToCursor = true
	controls.dampingFactor = 0.12

	const shared: SharedUniforms = {
		tInner: { value: null },
		tOuter: { value: null },
		tLake: { value: null },
		tPlants: { value: null },
		tRock: { value: null },
		tClimate: { value: null },
		uCorner: { value: new THREE.Vector2() },
		uMargin: { value: 0 },
		uInner: { value: 1 },
		uOuter: { value: 1 },
		uCoverStride: { value: 1 },
		uRadius: { value: 1 },
		uToKm: { value: new THREE.Matrix2() },
		uToPoints: { value: new THREE.Matrix2() },
		uSun: { value: SUN },
		uFade: { value: FADE_FROM },
	}
	const textures = ["tInner", "tOuter", "tLake", "tPlants", "tRock", "tClimate"]
	const dome = new THREE.Mesh(
		new THREE.SphereGeometry(400, 48, 32),
		new THREE.ShaderMaterial({
			side: THREE.BackSide,
			depthWrite: false,
			uniforms: shared,
			vertexShader: SKY_VERTEX,
			fragmentShader: SKY_FRAGMENT,
		}),
	)
	dome.frustumCulled = false
	dome.renderOrder = -1
	scene.add(dome)
	const levels = SCENE_LEVELS.create({
		renderer,
		scene,
		specs: LEVELS[size],
		shared,
	})
	let frame: SceneFrame | null = null
	let radiusKm = 1
	let moving = false
	let resting = 0

	// Keeps the view over the opened area and above its hills
	function settle(shown: SceneFrame) {
		const { target } = controls
		const reach = Math.hypot(shown.toKm[0], shown.toKm[1]) * (shown.inner / 2)
		const before = target.clone()
		target.x = THREE.MathUtils.clamp(target.x, -reach, reach)
		target.z = THREE.MathUtils.clamp(target.z, -reach, reach)
		target.y =
			shown.heightAt({ x: target.x, y: -target.z }) -
			(target.x ** 2 + target.z ** 2) / (2 * radiusKm)
		camera.position.add(target).sub(before)
		const { x, z } = camera.position
		const floor =
			shown.heightAt({ x, y: -z }) - (x * x + z * z) / (2 * radiusKm)
		camera.position.y = Math.max(camera.position.y, floor + CLEARANCE_KM)
		camera.lookAt(target)
	}

	const scheduler = createRenderScheduler({
		requestFrame: (callback) => window.requestAnimationFrame(callback),
		cancelFrame: (handle) => window.cancelAnimationFrame(handle),
		onFrame: () => {
			if (!frame) return false
			settle(frame)
			const { x, y } = frame.pointsOf({
				x: controls.target.x,
				y: -controls.target.z,
			})
			const drew =
				!moving &&
				levels.refresh({
					frame,
					at: new THREE.Vector2(x, y),
					distanceKm: controls.getDistance(),
				})
			renderer.render(scene, camera)
			return drew
		},
	})
	controls.addEventListener("change", () => {
		moving = true
		window.clearTimeout(resting)
		resting = window.setTimeout(() => {
			moving = false
			scheduler.requestRender()
		}, REST_MS)
		scheduler.requestRender()
	})

	function resize() {
		const { clientWidth, clientHeight } = canvas
		if (!clientWidth || !clientHeight) return
		renderer.setSize(clientWidth, clientHeight, false)
		camera.aspect = clientWidth / clientHeight
		camera.updateProjectionMatrix()
		scheduler.requestRender()
	}

	function show({ world, scenery }: ShowParams) {
		const { area, surroundings } = scenery
		const spec = LATTICE.specOf(world.params.planetRadiusKm)
		const cover = GROUND_COVER.of({ world, grid: surroundings.grid })
		const first = frame === null
		frame = SCENE_FRAME.of({ spec, scenery })
		radiusKm = spec.radiusKm
		const lakeSide = Math.sqrt(surroundings.lake.length)
		const lake = new Float32Array(2 * surroundings.lake.length)
		surroundings.lake.forEach((value, at) => {
			lake[2 * at] = value
			lake[2 * at + 1] = surroundings.lakeLevel[at]
		})
		const coverOf = (data: Float32Array) =>
			dataTexture({ data, side: cover.side, numbers: 4 })
		const fresh: Record<string, THREE.DataTexture> = {
			tInner: dataTexture({
				data: area.heights,
				side: area.grid.columns,
				numbers: 1,
			}),
			tOuter: dataTexture({
				data: surroundings.heights,
				side: surroundings.grid.columns,
				numbers: 1,
			}),
			tLake: dataTexture({ data: lake, side: lakeSide, numbers: 2 }),
			tPlants: coverOf(cover.plants),
			tRock: coverOf(cover.rock),
			tClimate: coverOf(cover.climate),
		}
		for (const name of textures) {
			shared[name].value?.dispose()
			shared[name].value = fresh[name]
		}
		shared.uCorner.value.set(surroundings.grid.i, surroundings.grid.j)
		shared.uMargin.value = frame.margin
		shared.uInner.value = frame.inner
		shared.uOuter.value = frame.across
		shared.uCoverStride.value = cover.stride
		shared.uRadius.value = radiusKm
		shared.uToKm.value.fromArray(frame.toKm)
		shared.uToPoints.value.fromArray(frame.toPoints)
		levels.reset(riverPieces({ scenery, frame }))
		const offset = camera.position.clone().sub(controls.target)
		if (first) offset.setFromSphericalCoords(START.distanceKm, START.angle, 0)
		controls.target.set(0, 0, 0)
		camera.position.copy(offset)
		controls.update()
		moving = false
		window.clearTimeout(resting)
		scheduler.requestRender()
	}

	function dispose() {
		window.clearTimeout(resting)
		scheduler.dispose()
		controls.dispose()
		levels.dispose()
		dome.geometry.dispose()
		dome.material.dispose()
		for (const name of textures) shared[name].value?.dispose()
		renderer.dispose()
	}
	return { show, resize, dispose }
}

export const LOCAL_SCENE = { create }
