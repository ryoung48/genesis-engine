import * as THREE from "three"
import { MapControls } from "three/examples/jsm/controls/MapControls.js"
import { LATTICE } from "@/model/geography/terrain/local-terrain/lattice"
import type { LocalStream } from "@/model/geography/terrain/local-terrain/types"
import { GROUND_COVER } from "@/ui/genesis/local-terrain/cover"
import { SCENE_FRAME } from "@/ui/genesis/local-terrain/scene/frame"
import type {
	Flat,
	SceneFrame,
} from "@/ui/genesis/local-terrain/scene/frame/types"
import { SCENE_LEVELS } from "@/ui/genesis/local-terrain/scene/levels"
import type {
	LevelSpec,
	SharedUniforms,
} from "@/ui/genesis/local-terrain/scene/levels/types"
import { SCENE_PLANTS } from "@/ui/genesis/local-terrain/scene/plants"
import type { PlantRing } from "@/ui/genesis/local-terrain/scene/plants/types"
import {
	SKY_FRAGMENT,
	SKY_VERTEX,
} from "@/ui/genesis/local-terrain/scene/shaders/sky"
import type {
	DataTextureParams,
	LocalScene,
	LocalSceneParams,
	Lookout,
	RiverPiecesParams,
	ShowParams,
	StandParams,
} from "@/ui/genesis/local-terrain/scene/types"
import { WALK } from "@/ui/genesis/local-terrain/scene/walk"
import { createRenderScheduler } from "@/ui/genesis/renderer/render-scheduler"

// Lattice points are about 0.2 km apart, so the finest level seen from above is drawn to about 3 m. The last two, only
// for someone standing on the ground, go down to 0.4 m
const LEVELS: Record<"full" | "light", readonly LevelSpec[]> = {
	full: [
		{ across: null, texels: 1536, squares: 320, within: 1e4 },
		{ across: 512, texels: 2048, squares: 512, within: 1e4 },
		{ across: 128, texels: 2048, squares: 512, within: 45 },
		{ across: 32, texels: 2048, squares: 512, within: 11 },
		{ across: 8, texels: 1024, squares: 384, within: 0.5 },
		{ across: 2, texels: 1024, squares: 512, within: 0.5 },
	],
	light: [
		{ across: null, texels: 768, squares: 160, within: 1e4 },
		{ across: 512, texels: 1024, squares: 256, within: 1e4 },
		{ across: 128, texels: 1024, squares: 256, within: 45 },
		{ across: 32, texels: 1024, squares: 256, within: 11 },
		{ across: 8, texels: 512, squares: 192, within: 0.5 },
		{ across: 2, texels: 1024, squares: 256, within: 0.5 },
	],
}
const TREES = { kind: "tree", perPoint: 20, blade: 0, leaves: 0 } as const
const CLUMPS = { kind: "clump", perPoint: 5, blade: 0, leaves: 0 } as const
const BUSHES = { kind: "bush", perPoint: 60, blade: 0, within: 0.5 } as const
const STONES = { ...BUSHES, kind: "stone", leaves: 0 } as const
const GRASS = { kind: "grass", shape: [3, 1], leaves: 0, within: 0.5 } as const
const TALLER = { ...GRASS, perPoint: 130, blade: 0.5 } as const
const RINGS: Record<"full" | "light", readonly PlantRing[]> = {
	full: [
		{
			...TREES,
			side: 46,
			range: [0, 0.17],
			shape: [9, 8],
			leaves: 170,
			within: 1,
		},
		{ ...TREES, side: 296, range: [0.17, 1.15], shape: [5, 3], within: 4 },
		{ ...CLUMPS, side: 250, range: [1, 4], shape: [5, 2], within: 12 },
		{ ...BUSHES, side: 66, range: [0.003, 0.07], shape: [3, 1], leaves: 84 },
		{ ...BUSHES, side: 184, range: [0.07, 0.24], shape: [3, 1], leaves: 26 },
		{ ...STONES, side: 98, range: [0, 0.12], shape: [7, 3] },
		{ ...GRASS, perPoint: 380, side: 194, range: [0, 0.038], blade: 0.34 },
		{ ...TALLER, side: 202, range: [0.026, 0.12] },
	],
	light: [
		{
			...TREES,
			side: 34,
			range: [0, 0.12],
			shape: [7, 5],
			leaves: 90,
			within: 1,
		},
		{ ...TREES, side: 160, range: [0.12, 0.62], shape: [5, 2], within: 4 },
		{ ...CLUMPS, side: 160, range: [0.54, 2.5], shape: [4, 2], within: 7 },
		{ ...BUSHES, side: 98, range: [0.003, 0.12], shape: [3, 1], leaves: 40 },
		{ ...STONES, side: 60, range: [0, 0.07], shape: [5, 2] },
		{ ...GRASS, perPoint: 330, side: 114, range: [0, 0.026], blade: 0.36 },
	],
}
const MOST_PIXELS = { full: 2, light: 1.5 }
const FIELD_OF_VIEW = { above: 40, ground: 58 }
const NEAREST_KM = { above: 0.05, ground: 0.0003 }
const FARTHEST_KM = { above: 600, ground: 450 }
const EYE_KM = 0.0017
// Where to stand is looked for this near, and farther only over water. A km of way counts for as much as this slope
const LANDING_KM = { step: 0.25, ways: 16, near: 1.6, most: 20, far: 0.06 }
const EXPOSURE = 1.08
// Low enough in the south-west for the ground to show its shape
const SUN = new THREE.Vector3(-0.72, 0.62, 0.42).normalize()
const START = { distanceKm: 76, angle: (50 * Math.PI) / 180 }
const DISTANCE_KM = { least: 1.6, most: 120 }
const FLATTEST_ANGLE = (80 * Math.PI) / 180
const CLEARANCE_KM = 0.25
// The distance fades into the sky from this share of the way to the edge
const FADE_FROM = 0.72
// Share of sand sea that leaves no small stream on the surface
const SAND_SEA = 0.35
// Levels are drawn again once the camera has rested this long
const REST_MS = 120

function dataTexture({
	data,
	side,
	numbers,
}: DataTextureParams): THREE.DataTexture {
	const format = numbers === 1 ? THREE.RedFormat : THREE.RGBAFormat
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
	cover,
}: RiverPiecesParams): THREE.InstancedBufferGeometry {
	// Sand seas drink up their small streams
	const sandy = (line: LocalStream) => {
		const middle = 2 * (line.widths.length >> 1)
		const [column, row] = [0, 1].map((axis) =>
			Math.round((frame.margin + line.points[middle + axis]) / cover.stride),
		)
		return cover.rock[4 * (row * cover.side + column) + 3] > SAND_SEA
	}
	const lines = [
		...surroundings.rivers.map((line) => ({
			line,
			scale: surroundings.grid.stride,
			from: 0,
		})),
		...area.streams
			.filter((line) => !sandy(line))
			.map((line) => ({ line, scale: 1, from: frame.margin })),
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
	const camera = new THREE.PerspectiveCamera(
		FIELD_OF_VIEW.above,
		1,
		NEAREST_KM.above,
		FARTHEST_KM.above,
	)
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
		uPlanted: { value: new THREE.Vector3() },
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
		onHeights: () => scheduler.requestRender(),
	})
	const plants = SCENE_PLANTS.create({
		renderer,
		scene,
		rings: RINGS[size],
		shared,
		near: levels.near,
	})
	const walk = WALK.create({
		canvas,
		onChange: () => scheduler.requestRender(),
	})
	let lookout: Lookout = "above"
	// Where the camera was above the ground before one went down
	const above = new THREE.Vector3()
	let lastFrame = 0
	// Height one stands at, or null until the ground there has been drawn. The last view stays up meanwhile
	let footing: number | null = null
	let frame: SceneFrame | null = null
	let radiusKm = 1
	let moving = false
	let resting = 0

	const reachOf = (shown: SceneFrame) =>
		Math.hypot(shown.toKm[0], shown.toKm[1]) * (shown.inner / 2)

	// Puts the camera at the eyes of someone on the ground, and says whether they are walking
	function stand({ shown, seconds }: StandParams): boolean {
		if (footing === null) {
			const { x, z } = walk.step({ seconds: 0, reach: reachOf(shown) })
			const asked = shown.pointsOf({ x, y: -z })
			const rest = levels.restNear(new THREE.Vector2(asked.x, asked.y))
			if (rest) {
				const km = shown.kmOf(rest)
				walk.move({ x: km.x, z: -km.y })
			}
		}
		const { walking, turn, tilt, x, z } = walk.step({
			seconds,
			reach: reachOf(shown),
		})
		const point = shown.pointsOf({ x, y: -z })
		footing = levels.heightAt(new THREE.Vector2(point.x, point.y)) ?? footing
		camera.position.set(
			x,
			(footing ?? 0) - (x * x + z * z) / (2 * radiusKm) + EYE_KM,
			z,
		)
		camera.rotation.set(tilt, turn, 0, "YXZ")
		camera.fov = FIELD_OF_VIEW.ground / walk.zoom()
		camera.updateProjectionMatrix()
		return walking
	}

	// A level, dry place to stand near where the view rests, looked for in growing rings
	function landing(shown: SceneFrame): Flat {
		const { x, z } = controls.target
		const { step, ways, near, most, far: perKm } = LANDING_KM
		let best = { x, y: -z }
		let least = Number.POSITIVE_INFINITY
		for (let far = 0; far < most; far += step) {
			if (far > near && least < Number.POSITIVE_INFINITY) break
			for (let k = 0; k < ways; k++) {
				const angle = (2 * Math.PI * k) / ways
				const spot = {
					x: x + far * Math.cos(angle),
					y: -z + far * Math.sin(angle),
				}
				if (shown.wetAt(spot)) continue
				const own = shown.heightAt(spot)
				let climb = 0
				for (const [east, north] of [
					[step, 0],
					[-step, 0],
					[0, step],
					[0, -step],
				])
					climb = Math.max(
						climb,
						Math.abs(
							shown.heightAt({ x: spot.x + east, y: spot.y + north }) - own,
						),
					)
				const score = climb / step + perKm * far
				if (score >= least) continue
				least = score
				best = spot
			}
		}
		return best
	}

	function look(from: Lookout) {
		if (from === lookout || !frame) return
		lookout = from
		controls.enabled = from === "above"
		camera.near = NEAREST_KM[from]
		camera.far = FARTHEST_KM[from]
		if (from === "ground") {
			footing = null
			levels.forget()
			above.copy(camera.position).sub(controls.target)
			const { x, y } = landing(frame)
			walk.start({ x, z: -y, turn: controls.getAzimuthalAngle(), tilt: 0 })
		} else {
			walk.stop()
			const { x, z } = camera.position
			controls.target.set(x, 0, z)
			camera.position.copy(controls.target).add(above)
			camera.fov = FIELD_OF_VIEW.above
			camera.updateProjectionMatrix()
			controls.update()
		}
		scheduler.requestRender()
	}

	// Keeps the view over the opened area and above its hills
	function settle(shown: SceneFrame) {
		const { target } = controls
		const reach = reachOf(shown)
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
		onFrame: (timeMs) => {
			if (!frame) return false
			const standing = lookout === "ground"
			const seconds = (timeMs - lastFrame) / 1000
			lastFrame = timeMs
			const walking = standing && stand({ shown: frame, seconds })
			if (!standing) settle(frame)
			const middle = standing ? camera.position : controls.target
			const { x, y } = frame.pointsOf({ x: middle.x, y: -middle.z })
			const view = {
				at: new THREE.Vector2(x, y),
				distanceKm: standing ? 0 : controls.getDistance(),
			}
			const drew = (standing || !moving) && levels.refresh({ frame, ...view })
			plants.place({ ...view, redrawn: drew })
			shared.uPlanted.value.set(x, y, RINGS[size][1].range[1])
			if (!standing || footing !== null) renderer.render(scene, camera)
			return drew || walking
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
		look("above")
		frame = SCENE_FRAME.of({ spec, scenery })
		radiusKm = spec.radiusKm
		const lakeSide = Math.sqrt(surroundings.lake.length)
		const lake = new Float32Array(4 * surroundings.lake.length)
		surroundings.lake.forEach((value, at) => {
			lake[4 * at] = value
			lake[4 * at + 1] = surroundings.lakeLevel[at]
			lake[4 * at + 2] = surroundings.inland[at]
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
			tLake: dataTexture({ data: lake, side: lakeSide, numbers: 4 }),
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
		plants.reset()
		levels.reset(riverPieces({ scenery, frame, cover }))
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
		walk.dispose()
		controls.dispose()
		plants.dispose()
		levels.dispose()
		dome.geometry.dispose()
		dome.material.dispose()
		for (const name of textures) shared[name].value?.dispose()
		renderer.dispose()
	}
	return { show, look, hold: walk.hold, resize, dispose }
}

export const LOCAL_SCENE = { create }
