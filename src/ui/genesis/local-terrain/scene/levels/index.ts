import * as THREE from "three"
import type {
	Level,
	LevelSpec,
	LevelsParams,
	LevelsView,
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
// Levels move in whole steps of this many lattice points
const SNAP = 1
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

function create({ renderer, scene, specs, shared }: LevelsParams): SceneLevels {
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
				else
					level.center.set(
						Math.round(at.x / SNAP) * SNAP,
						Math.round(at.y / SNAP) * SNAP,
					)
				level.across.value = across
				draw(level)
				drew = true
			}
			level.finer.value.set(-1e6, 0, 0)
			widest?.finer.value.set(level.center.x, level.center.y, across)
			widest = level
		}
		return drew
	}

	function reset(next: THREE.InstancedBufferGeometry) {
		rivers.dispose()
		rivers = next
		for (const level of levels) {
			level.drawn = false
			level.mesh.visible = false
		}
	}

	function dispose() {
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
	return { reset, refresh, dispose }
}

export const SCENE_LEVELS = { create }
