import * as THREE from "three"
import type {
	HeightPatch,
	Level,
	LevelSpec,
	LevelsParams,
	LevelsView,
	NearGround,
	SceneLevels,
	TargetParams,
} from "@/ui/genesis/local-terrain/scene/levels/types"
import {
	FLAT_VERTEX,
	GROUND_FRAGMENT,
	LIGHT_FRAGMENT,
} from "@/ui/genesis/local-terrain/scene/shaders/ground"
import {
	SURFACE_FRAGMENT,
	SURFACE_VERTEX,
} from "@/ui/genesis/local-terrain/scene/shaders/surface"
import {
	WATER_FRAGMENT,
	WATER_VERTEX,
} from "@/ui/genesis/local-terrain/scene/shaders/water"

const LIGHT_TEXELS = 1024
// A level follows the camera once it is off by this share of its width
const BEHIND = 0.16
// Levels move in whole steps of this many lattice points, and the smallest in steps of a sixteenth of their width
const SNAP = 1
const SNAPS_ACROSS = 16
// Looks for a place to stand every 4 m or so, and weighs against each other the climb over one such step, in km, ground
// that rises around it, water, and how far it lies from where one asked to go, in points.
// Farther than close, the finest level has to be drawn once more
const REST = {
	stepPoints: 0.02,
	above: 0.5,
	water: 1,
	far: 0.004,
	close: 0.3,
	redraw: 0.004,
}
const DRY = new THREE.Color(9, 1, 0)

function target({ size, type }: TargetParams): THREE.WebGLRenderTarget {
	return new THREE.WebGLRenderTarget(size, size, {
		type,
		format: THREE.RGBAFormat,
		minFilter: THREE.LinearFilter,
		magFilter: THREE.LinearFilter,
		depthBuffer: false,
	})
}

// A flat square from -0.5 to 0.5; the third number marks the rim
function square(squares: number): THREE.BufferGeometry {
	const side = squares + 1
	const position = new Float32Array(3 * side * side)
	const index = new Uint32Array(6 * squares * squares)
	let next = 0
	for (let y = 0; y < side; y++)
		for (let x = 0; x < side; x++) {
			const at = y * side + x
			const rim = x === 0 || y === 0 || x === squares || y === squares
			position.set([x / squares - 0.5, y / squares - 0.5, rim ? 1 : 0], 3 * at)
			if (x === squares || y === squares) continue
			index.set([at, at + 1, at + side + 1, at, at + side + 1, at + side], next)
			next += 6
		}
	const geometry = new THREE.BufferGeometry()
	geometry.setAttribute("position", new THREE.BufferAttribute(position, 3))
	geometry.setIndex(new THREE.BufferAttribute(index, 1))
	return geometry
}

function create({
	renderer,
	scene,
	specs,
	shared,
	onHeights,
}: LevelsParams): SceneLevels {
	const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
	const sheet = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(
		new THREE.PlaneGeometry(2, 2),
	)
	sheet.frustumCulled = false
	let rivers = new THREE.InstancedBufferGeometry()

	const levels: Level[] = specs.map((spec: LevelSpec) => {
		const water = target({ size: spec.texels, type: THREE.HalfFloatType })
		const ground = target({ size: spec.texels, type: THREE.HalfFloatType })
		const lightSize = Math.min(LIGHT_TEXELS, spec.texels)
		const light = target({ size: lightSize, type: THREE.UnsignedByteType })
		const center = new THREE.Vector2()
		const across = { value: spec.across ?? 1 }
		const own = {
			...shared,
			uCenter: { value: center },
			uAcross: across,
			uTexels: { value: spec.texels },
		}
		const finer = { value: new THREE.Vector3(-1e6, 0, 0) }
		const mesh = new THREE.Mesh(
			square(spec.squares),
			new THREE.ShaderMaterial({
				vertexShader: SURFACE_VERTEX,
				fragmentShader: SURFACE_FRAGMENT,
				side: THREE.DoubleSide,
				uniforms: {
					...own,
					tGround: { value: ground.texture },
					tLight: { value: light.texture },
					tWater: { value: water.texture },
					uFiner: finer,
				},
			}),
		)
		mesh.frustumCulled = false
		mesh.visible = false
		scene.add(mesh)
		return {
			spec,
			mesh,
			center,
			across,
			finer,
			water,
			ground,
			light,
			drawn: false,
			passes: {
				water: new THREE.ShaderMaterial({
					vertexShader: WATER_VERTEX,
					fragmentShader: WATER_FRAGMENT,
					uniforms: own,
					side: THREE.DoubleSide,
					depthTest: false,
					depthWrite: false,
					transparent: true,
					blending: THREE.CustomBlending,
					blendEquation: THREE.MinEquation,
					blendSrc: THREE.OneFactor,
					blendDst: THREE.OneFactor,
				}),
				ground: new THREE.ShaderMaterial({
					vertexShader: FLAT_VERTEX,
					fragmentShader: GROUND_FRAGMENT,
					uniforms: { ...own, tWater: { value: water.texture } },
				}),
				light: new THREE.ShaderMaterial({
					vertexShader: FLAT_VERTEX,
					fragmentShader: LIGHT_FRAGMENT,
					uniforms: {
						...own,
						uTexels: { value: lightSize },
						tOwn: { value: ground.texture },
						tWider: { value: null },
						tWiderLight: { value: null },
						uHasWider: { value: false },
						uWiderCenter: { value: new THREE.Vector2() },
						uWiderAcross: { value: 1 },
					},
				}),
			},
		}
	})
	levels.forEach((level, at) => {
		const wider = levels[at - 1]
		if (!wider) return
		const { uniforms } = level.passes.light
		uniforms.tWider.value = wider.ground.texture
		uniforms.tWiderLight.value = wider.light.texture
		uniforms.uHasWider.value = true
		uniforms.uWiderCenter.value = wider.center
		uniforms.uWiderAcross = wider.across
	})

	function draw(level: Level) {
		const color = renderer.getClearColor(new THREE.Color())
		const alpha = renderer.getClearAlpha()
		renderer.setClearColor(DRY, 1)
		sheet.geometry = rivers
		sheet.material = level.passes.water
		renderer.setRenderTarget(level.water)
		renderer.clear()
		renderer.render(sheet, flat)
		sheet.geometry = plane
		for (const pass of ["ground", "light"] as const) {
			sheet.material = level.passes[pass]
			renderer.setRenderTarget(level[pass])
			renderer.render(sheet, flat)
		}
		renderer.setRenderTarget(null)
		renderer.setClearColor(color, alpha)
		level.drawn = true
	}
	const plane = sheet.geometry
	const finest = levels[levels.length - 1]
	const near: NearGround = {
		tNear0: { value: null },
		tNear1: { value: null },
		tNear2: { value: null },
		tNearLight0: { value: null },
		tNearLight1: { value: null },
		tNearLight2: { value: null },
		uNear: { value: [0, 1, 2].map(() => new THREE.Vector3(-1e6, 0, 1)) },
	}
	const nearNames = [
		["tNear0", "tNearLight0"],
		["tNear1", "tNearLight1"],
		["tNear2", "tNearLight2"],
	] as const

	function noteNear() {
		const shown = levels.filter(({ mesh, drawn }) => mesh.visible && drawn)
		nearNames.forEach(([ground, light], at) => {
			const level = shown[shown.length - 1 - at]
			const place: THREE.Vector3 = near.uNear.value[at]
			if (!level) place.set(-1e6, 0, 1)
			else place.set(level.center.x, level.center.y, level.across.value)
			near[ground].value = (level ?? finest).ground.texture
			near[light].value = (level ?? finest).light.texture
		})
	}
	let patch: HeightPatch | null = null
	let reading = 0

	// The middle half of the finest level, copied back so that one can stand on the ground as it is drawn
	async function read() {
		reading++
		const mine = reading
		const { texels } = finest.spec
		const side = texels / 2
		const corner = texels / 4
		const across = finest.across.value
		const from = finest.center.clone().subScalar(across / 4)
		const numbers = new Uint16Array(4 * side * side)
		await renderer.readRenderTargetPixelsAsync(
			finest.ground,
			corner,
			corner,
			side,
			side,
			numbers,
		)
		if (mine !== reading) return
		const half = THREE.DataUtils.fromHalfFloat
		const heights = new Float32Array(side * side)
		const wet = new Uint8Array(side * side)
		for (let at = 0; at < heights.length; at++) {
			const depth = half(numbers[4 * at + 3])
			heights[at] =
				half(numbers[4 * at]) + half(numbers[4 * at + 1]) + Math.max(0, depth)
			wet[at] = depth > 0 ? 1 : 0
		}
		patch = { from, perPoint: texels / across, side, heights, wet }
		onHeights()
	}

	function forget() {
		patch = null
		reading++
		finest.drawn = false
	}

	function restNear(at: THREE.Vector2): THREE.Vector2 | null {
		if (!patch) return null
		const { from, perPoint, side, heights, wet } = patch
		const step = Math.max(1, Math.round(REST.stepPoints * perPoint))
		const wide = 6 * step
		let best = at.clone()
		let least = Number.POSITIVE_INFINITY
		for (let row = wide; row < side - wide; row += step)
			for (let column = wide; column < side - wide; column += step) {
				const here = row * side + column
				const own = heights[here]
				let water = wet[here]
				let rough = 0
				let above = 0
				for (const way of [1, -1, side, -side]) {
					water += wet[here + way * step]
					rough = Math.max(rough, Math.abs(heights[here + way * step] - own))
					above = Math.max(above, heights[here + way * wide] - own)
				}
				const spot = new THREE.Vector2(column, row)
					.addScalar(0.5)
					.divideScalar(perPoint)
					.add(from)
				const far = spot.distanceTo(at)
				const score =
					rough +
					REST.above * above +
					REST.water * water +
					REST.far * far +
					(far > REST.close ? REST.redraw : 0)
				if (score >= least) continue
				least = score
				best = spot
			}
		return best
	}

	function heightAt(at: THREE.Vector2): number | null {
		if (!patch) return null
		const { from, perPoint, side, heights } = patch
		const x = (at.x - from.x) * perPoint - 0.5
		const y = (at.y - from.y) * perPoint - 0.5
		const column = Math.floor(x)
		const row = Math.floor(y)
		if (column < 0 || row < 0 || column + 1 >= side || row + 1 >= side)
			return null
		const k = row * side + column
		const [u, v] = [x - column, y - row]
		return (
			(heights[k] * (1 - u) + heights[k + 1] * u) * (1 - v) +
			(heights[k + side] * (1 - u) + heights[k + side + 1] * u) * v
		)
	}

	function refresh({ frame, at, distanceKm }: LevelsView): boolean {
		let widest: Level | null = null
		let drew = false
		for (const level of levels) {
			const shown = distanceKm <= level.spec.within
			level.mesh.visible = shown && (level.drawn || !drew)
			if (!level.mesh.visible) continue
			const across = level.spec.across ?? frame.across
			const still =
				level.drawn &&
				(level.spec.across === null ||
					level.spec.across === frame.inner ||
					level.center.distanceTo(at) < across * BEHIND)
			if (!still && !drew) {
				if (across >= frame.inner) level.center.setScalar(frame.across / 2)
				else {
					const snap = Math.min(SNAP, across / SNAPS_ACROSS)
					level.center.set(
						Math.round(at.x / snap) * snap,
						Math.round(at.y / snap) * snap,
					)
				}
				level.across.value = across
				draw(level)
				if (level === finest) void read()
				drew = true
			}
			level.finer.value.set(-1e6, 0, 0)
			widest?.finer.value.set(level.center.x, level.center.y, across)
			widest = level
		}
		noteNear()
		return drew
	}

	function reset(next: THREE.InstancedBufferGeometry) {
		rivers.dispose()
		rivers = next
		forget()
		for (const level of levels) {
			level.drawn = false
			level.mesh.visible = false
		}
	}

	function dispose() {
		reading++
		rivers.dispose()
		plane.dispose()
		for (const { mesh, water, ground, light, passes } of levels) {
			scene.remove(mesh)
			mesh.geometry.dispose()
			mesh.material.dispose()
			for (const texture of [water, ground, light]) texture.dispose()
			for (const pass of Object.values(passes)) pass.dispose()
		}
	}
	return { near, reset, refresh, heightAt, restNear, forget, dispose }
}

export const SCENE_LEVELS = { create }
