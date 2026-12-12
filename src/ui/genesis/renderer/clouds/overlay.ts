import * as THREE from "three"
import { RNG } from "@/model/shared/random/rng"
import { UNITS } from "@/model/shared/units"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { atmospherePressureFactor } from "@/ui/genesis/renderer/atmosphere-material"
import { CLOUD_SHAPE_GLSL } from "@/ui/genesis/renderer/cloud-shape-glsl"
import type {
	CloudDisplay,
	CloudLighting,
	CloudTextureInput,
} from "@/ui/genesis/renderer/clouds/types"
import type { CloudClimateGrid } from "@/ui/genesis/renderer/clouds/vendor/orogen.js"
import {
	CLOUDS,
	cloudFields,
	cloudStorms,
	cloudStormsAt,
	driftRadPerS,
	MAX_STORMS,
} from "@/ui/genesis/renderer/clouds/vendor/orogen.js"
import { rasterizeCloudWeather } from "@/ui/genesis/renderer/clouds/weather"
import { SURFACE_LIGHTING_GLSL } from "@/ui/genesis/renderer/surface-lighting"
import { TECTONIC_NOISE_GLSL } from "@/ui/genesis/renderer/tectonic-planet/glsl"

export const CLOUD_FRAME_MS = 80

const GLOBE_VERTEX = `
	varying vec3 vCloudPoint;
	void main() {
		vCloudPoint = position;
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`

const MAP_VERTEX = `
	attribute vec2 lonLat;
	uniform mat3 uCloudMapRotation;
	varying vec3 vCloudPoint;
	void main() {
		vec3 p = uCloudMapRotation * vec3(cos(lonLat.y) * cos(lonLat.x), cos(lonLat.y) * sin(lonLat.x), sin(lonLat.y));
		vCloudPoint = vec3(p.x, p.z, -p.y);
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`

// Half-width of the clear-to-cloud fade, in noise units. The noise spreads
// about 0.18 either side of its middle (90% level 0.229 / 1.28), so +-0.08
// leaves about a third of a half-covered area semi-transparent where +-0.2
// left three quarters of it, which read as grey mush on the flat map.
const COVER_EDGE = 0.08
// Noise above the cover threshold at which cloud counts as fully thick.
const THICK_ABOVE_EDGE = 0.2

// Cloud noise level (warped body plus 0.22 wisps) left uncovered at 0%, 10%,
// ... 100% of the sphere's area, averaged over GPU bakes of three offsets at
// feature scales 1 and 2 (each within 0.01 of the mean). The ends are past the
// measured 2% and 98% levels (-0.36 and 0.36) so 0% and 100% cover are exact.
const COVER_NOISE_LEVELS = [
	-0.5, -0.225, -0.147, -0.091, -0.043, 0.002, 0.047, 0.096, 0.152, 0.229, 0.5,
]

const FRAGMENT = `
	${TECTONIC_NOISE_GLSL}
	${CLOUD_SHAPE_GLSL}
	${SURFACE_LIGHTING_GLSL}
	uniform sampler2D uCloudCover;
	uniform float uCloudLevels[${COVER_NOISE_LEVELS.length}];
	uniform vec4 uCloudStorm[${MAX_STORMS}];
	uniform float uCloudStormSize[${MAX_STORMS}];
	uniform int uCloudStorms;
	uniform float uCloudStormKm, uCloudRadiusKm, uCloudScale;
	uniform vec3 uCloudOffset;
	uniform float uCloudOpacity, uCloudDensity;
	uniform float uCloudTime, uCloudDrift, uCloudEvolve;
	uniform float uCloudShadow, uCloudShadowStep;
	uniform bool uCloudDaylight;
	varying vec3 vCloudPoint;
	vec2 cloudUv(vec3 p) {
		float longitude = atan(-p.z, p.x);
		return vec2(longitude / 6.283185307 + 0.5, asin(clamp(p.y, -1.0, 1.0)) / 3.141592654 + 0.5);
	}
	float cloudCoverAt(vec2 uv) {
		vec4 layers = texture(uCloudCover, vec2(uv.x, 1.0 - uv.y));
		return 1.0 - (1.0 - layers.r) * (1.0 - layers.g) * (1.0 - layers.b) * (1.0 - layers.a);
	}
	float cloudLevel(float cover) {
		float x = clamp(1.0 - cover, 0.0, 1.0) * ${(COVER_NOISE_LEVELS.length - 1).toFixed(1)};
		int i = int(min(floor(x), ${(COVER_NOISE_LEVELS.length - 2).toFixed(1)}));
		return mix(uCloudLevels[i], uCloudLevels[i + 1], x - float(i));
	}
	vec2 mapClouds(vec3 p, float px) {
		CloudSwirl swirl = CloudSwirl(p, 0.0, 0.0);
		for (int i = 0; i < ${MAX_STORMS}; i++) {
			if (i >= uCloudStorms) break;
			float radius = uCloudStormKm * uCloudStormSize[i] / uCloudRadiusKm;
			cloudSwirl(swirl, normalize(uCloudStorm[i].xyz), uCloudStorm[i].w, radius);
		}
		float spin = uCloudTime * uCloudDrift;
		vec3 drifted = vec3(
			swirl.point.x * cos(spin) - swirl.point.z * sin(spin),
			swirl.point.y,
			swirl.point.x * sin(spin) + swirl.point.z * cos(spin)
		);
		vec3 offset = uCloudOffset + vec3(1.0, 0.3, 0.7) * uCloudTime * uCloudEvolve;
		float body = cloudBody(drifted, offset, uCloudScale, 7);
		float wisps = cloudWisps(drifted, offset, uCloudScale);
		float wispFade = 1.0 - smoothstep(0.004, 0.02, px);
		float noise = body + wisps * 0.22 * wispFade + swirl.density;
		float level = cloudLevel(cloudCoverAt(cloudUv(p)));
		float coverage = smoothstep(level - ${COVER_EDGE.toFixed(2)}, level + ${COVER_EDGE.toFixed(2)}, noise) * (1.0 - clamp(swirl.eye, 0.0, 1.0));
		float thickness = clamp((noise - level) / ${THICK_ABOVE_EDGE.toFixed(2)} * uCloudDensity, 0.0, 1.0);
		return vec2(coverage, thickness);
	}
	vec3 cloudTowardLight(vec3 p, float stepL) {
		vec3 east = normalize(vec3(p.z + 1e-6, 0.0, -p.x));
		return normalize(p + stepL * normalize(cross(p, east) - east));
	}
	void main() {
		vec3 p = normalize(vCloudPoint);
		float px = length(fwidth(p));
		float daylight = sunlightAt(p);
		float shadow = 0.0;
		#if defined(CLOUD_SHADOW) || defined(CLOUD_MAP)
		float shadowStrength = uCloudShadow * (uCloudDaylight ? daylight : 1.0);
		if (shadowStrength > 0.0) {
			vec3 towardLight = uCloudDaylight
				? normalize(p + uSunDirection * uCloudShadowStep)
				: cloudTowardLight(p, uCloudShadowStep);
			shadow = shadowStrength * mapClouds(towardLight, px).x * uCloudOpacity;
		}
		#endif
		#ifdef CLOUD_SHADOW
		gl_FragColor = vec4(0.0, 0.0, 0.0, shadow);
		#else
		vec2 cloud = mapClouds(p, px);
		float alpha = cloud.x * mix(0.75, 0.98, cloud.y) * uCloudOpacity;
		float shade = 0.9 + 0.1 * cloud.y;
		vec3 rgb = sRGBTransferEOTF(vec4(shade, shade, min(1.0, shade * 1.02), 1.0)).rgb * surfaceLight(daylight);
		float total = alpha + shadow * (1.0 - alpha);
		gl_FragColor = vec4(rgb * alpha / max(total, 1e-4), total);
		#endif
		#include <colorspace_fragment>
	}
`

export function createCloudOverlay() {
	const K = CLOUDS
	const lit = !window.matchMedia?.("(pointer: coarse)").matches
	const mapRotation = new THREE.Matrix3()
	const uniforms = {
		uAmbient: { value: new THREE.Vector3(1, 1, 1) },
		uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
		uSunLight: { value: new THREE.Vector3() },
		uCloudDaylight: { value: false },
		uCloudCover: { value: null as THREE.DataTexture | null },
		uCloudLevels: { value: COVER_NOISE_LEVELS },
		uCloudMapRotation: { value: mapRotation },
		uCloudScale: { value: 1 },
		uCloudRadiusKm: { value: 1 },
		uCloudOffset: { value: new THREE.Vector3() },
		uCloudStormKm: { value: K.stormKm },
		uCloudEvolve: { value: K.evolve },
		uCloudTime: { value: 0 },
		uCloudDrift: { value: driftRadPerS() },
		uCloudStorm: {
			value: Array.from({ length: MAX_STORMS }, () => new THREE.Vector4()),
		},
		uCloudStormSize: { value: new Float32Array(MAX_STORMS) },
		uCloudStorms: { value: 0 },
		uCloudOpacity: { value: 1 },
		uCloudDensity: { value: 1 },
		uCloudShadow: { value: lit ? K.shadow : 0 },
		uCloudShadowStep: { value: 0 },
	}

	const globeMaterial = new THREE.ShaderMaterial({
		uniforms,
		vertexShader: GLOBE_VERTEX,
		fragmentShader: FRAGMENT,
		transparent: true,
		depthWrite: false,
	})
	const shadowMaterial = globeMaterial.clone()
	shadowMaterial.uniforms = uniforms
	shadowMaterial.defines = { CLOUD_SHADOW: 1 }
	const mapMaterial = globeMaterial.clone()
	mapMaterial.uniforms = uniforms
	mapMaterial.defines = { CLOUD_MAP: 1 }
	mapMaterial.vertexShader = MAP_VERTEX
	mapMaterial.side = THREE.DoubleSide
	mapMaterial.forceSinglePass = true

	const globe = new THREE.Group()
	globe.visible = false
	const shell = new THREE.Mesh(
		new THREE.SphereGeometry(1.035, 64, 48),
		globeMaterial,
	)
	const shadow = new THREE.Mesh(
		new THREE.SphereGeometry(1.0015, 64, 48),
		shadowMaterial,
	)
	shell.rotation.x = Math.PI / 2
	shadow.rotation.copy(shell.rotation)
	shell.renderOrder = 2
	shadow.renderOrder = 1
	shadow.visible = lit
	globe.add(shadow, shell)

	let source: CloudDisplay["world"] = null
	let currentMonth = 0
	let ready = false
	let frozen = false
	let started = 0
	let updated = 0
	let storms: ReturnType<typeof cloudStorms> = []
	let belts: CloudClimateGrid["belts"] = null

	function setLighting({
		enabled,
		direction,
		ambient,
		sunlight,
	}: CloudLighting) {
		uniforms.uCloudDaylight.value = enabled
		uniforms.uSunDirection.value.set(direction.x, direction.z, -direction.y)
		if (enabled) {
			uniforms.uAmbient.value.copy(ambient)
			uniforms.uSunLight.value.copy(sunlight)
		} else {
			uniforms.uAmbient.value.setScalar(1)
			uniforms.uSunLight.value.setScalar(0)
		}
	}

	function setTime(time: number) {
		uniforms.uCloudTime.value = time
		const positions = cloudStormsAt(storms, time, belts)
		for (let i = 0; i < positions.length; i++) {
			const [x, y, z, strength, size] = positions[i]
			uniforms.uCloudStorm.value[i].set(x, y, z, strength)
			uniforms.uCloudStormSize.value[i] = size
		}
	}

	function setDisplay({ world, month, visible }: CloudDisplay) {
		ready = visible && !!world?.mesh.numRegions
		if (!ready) {
			if (world !== source) source = null
			return
		}
		if (world === source && month === currentMonth) return

		const weather = rasterizeCloudWeather({ world, month })
		const { w, h, cover } = cloudFields(weather)
		uniforms.uCloudCover.value?.dispose()
		uniforms.uCloudCover.value = createWeatherTexture({ data: cover, w, h })

		const radiusKm = world.params.planetRadiusKm
		uniforms.uCloudScale.value = radiusKm / UNITS.defaultPlanetRadiusKm
		uniforms.uCloudRadiusKm.value = radiusKm
		uniforms.uCloudShadowStep.value = K.shadowKm / radiusKm
		const pressureFactor = atmospherePressureFactor(
			world.params.pressure ?? DEFAULT_WORLD_PARAMS.pressure,
		)
		uniforms.uCloudOpacity.value = 0.7 * Math.min(1, pressureFactor)
		uniforms.uCloudDensity.value = pressureFactor
		const rng = RNG.createStringRng({ seed: `map-clouds:${world.params.seed}` })
		uniforms.uCloudOffset.value.set(
			rng.uniform(-40, 40),
			rng.uniform(-40, 40),
			rng.uniform(-40, 40),
		)
		belts = weather.belts
		storms = cloudStorms(world.params.seed, weather)
		uniforms.uCloudStorms.value = storms.length
		source = world
		currentMonth = month
		started = updated = performance.now()
		setTime(0)
	}

	function advance() {
		const now = performance.now()
		if (frozen || now - updated < CLOUD_FRAME_MS) return
		updated = now
		setTime((now - started) / 1000)
	}

	function freezeForExport() {
		const before = uniforms.uCloudTime.value
		frozen = true
		setTime(0)
		return () => {
			frozen = false
			setTime(before)
		}
	}

	function dispose() {
		shell.geometry.dispose()
		shadow.geometry.dispose()
		globeMaterial.dispose()
		shadowMaterial.dispose()
		mapMaterial.dispose()
		uniforms.uCloudCover.value?.dispose()
	}

	return {
		globe,
		mapMaterial,
		mapRotation,
		get ready() {
			return ready
		},
		get frozen() {
			return frozen
		},
		setDisplay,
		setLighting,
		advance,
		freezeForExport,
		dispose,
	}
}

function createWeatherTexture({ data, w, h }: CloudTextureInput) {
	const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat)
	texture.minFilter = texture.magFilter = THREE.LinearFilter
	texture.wrapS = THREE.RepeatWrapping
	texture.needsUpdate = true
	return texture
}
