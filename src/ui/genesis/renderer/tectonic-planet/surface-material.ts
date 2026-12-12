import * as THREE from "three"
import { EARTH_HYDROSPHERE } from "@/ui/genesis/renderer/tectonic-planet/atmosphere"
import {
	TECTONIC_CLOUD_GLSL,
	TECTONIC_NOISE_GLSL,
} from "@/ui/genesis/renderer/tectonic-planet/glsl"
import type { TectonicSurfaceInput } from "@/ui/genesis/renderer/tectonic-planet/types"

const RELIEF = 0.16
const CLOUD_SHADOW_LIFT = 0.018
// The vegetation band spans moisture 0.12-0.42 around a 0.5 mean, so a gain of
// 1 turns a 30%-water world mostly to desert (mean shift -0.41) while a 95%
// ocean world gains +0.24 and is almost all vegetated.
const HYDROSPHERE_MOISTURE_GAIN = 1
// Warmth offsets that break up the ice edge. The sea-ice fade spans 0.08 of
// warmth, so the broad term (+-~0.25, warped lobes ~1000 km across)
// pushes tongues and bays well past it, and the fine term frays the edge into
// floes. The banded warmth falls ~0.5 per 30 degrees of latitude, so the broad
// term moves the edge by up to about 15 degrees.
const ICE_EDGE_BROAD = 0.3
const ICE_EDGE_FINE = 0.07
// Tide-locked warmth on the same scale as the banded climate, where the
// equator sits at 1.0 and the poles at -0.2. Insolation goes as the cosine of
// the star's zenith angle, and the square root flattens it the way heat
// transport spreads it across the dayside. The substellar point reaches 1.1,
// the terminator -0.3 and the antistellar point -0.7, so at Earth's mean
// temperature open water stays within ~75 degrees of the substellar point: the
// "eyeball" of Pierrehumbert (2011). Warmer settings shift the whole curve up
// and open a habitable ring around a scorched dayside.
const TIDAL_TERMINATOR_WARMTH = -0.3
const TIDAL_DAYSIDE_GAIN = 1.4
const TIDAL_NIGHTSIDE_GAIN = 0.4

const SURFACE_PARS = `
varying vec3 vTpPosition;
varying vec3 vTpViewX;
varying vec3 vTpViewY;
varying vec3 vTpViewZ;
uniform samplerCube tpTerrainMap;
uniform float tpTerrainTexel;
uniform vec3 tpCloudColor;
uniform float tpCloudOpacity;
uniform vec3 tpSeedOffset;
uniform float tpSeaLevel;
uniform float tpContinentalShare;
uniform vec3 tpOceanDeep;
uniform vec3 tpOceanShallow;
uniform vec3 tpReef;
uniform vec3 tpFloraDeep;
uniform vec3 tpFloraBright;
uniform vec3 tpDesert;
uniform vec3 tpDesertAlt;
uniform vec3 tpRock;
uniform vec3 tpIce;
uniform vec3 tpSky;
uniform vec3 tpLava;
uniform vec3 tpHighland;
uniform float tpHazeStrength;
uniform float tpTemperatureOffset;
uniform float tpHeatDryness;
${TECTONIC_NOISE_GLSL}
${TECTONIC_CLOUD_GLSL}

`

const SURFACE_FRAGMENT = `
vec3 tpPoint = normalize(vTpPosition);
vec3 tpO = tpSeedOffset;
#if NUM_POINT_LIGHTS > 0
vec3 tpViewSun = normalize(pointLights[0].position + vViewPosition);
#elif NUM_DIR_LIGHTS > 0
vec3 tpViewSun = directionalLights[0].direction;
#else
vec3 tpViewSun = vec3(0.0, 0.0, 1.0);
#endif
vec3 tpSunObject = normalize(transpose(mat3(vTpViewX, vTpViewY, vTpViewZ)) * tpViewSun);
float tpEps = max(length(fwidth(vTpPosition)) * 1.2, tpTerrainTexel);
vec3 tpUp = abs(tpPoint.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
vec3 tpTangent = normalize(cross(tpUp, tpPoint));
vec3 tpBitangent = cross(tpPoint, tpTangent);
vec4 tpT = texture(tpTerrainMap, tpPoint);
float tpHeight = tpT.r;
float tpDetail = tpT.g;
float tpRift = tpT.b;
float tpHeightX = texture(tpTerrainMap, tpPoint + tpTangent * tpEps).r;
float tpHeightY = texture(tpTerrainMap, tpPoint + tpBitangent * tpEps).r;
float tpHx = max(tpHeightX, tpSeaLevel) - max(tpHeight, tpSeaLevel);
float tpHy = max(tpHeightY, tpSeaLevel) - max(tpHeight, tpSeaLevel);
vec3 tpGradient = (tpHx * tpTangent + tpHy * tpBitangent) / tpEps;
vec3 tpObjectNormal = normalize(tpPoint - tpGradient * ${RELIEF.toFixed(3)});
float tpSlope = 1.0 - dot(tpObjectNormal, tpPoint);

float tpElevation = tpHeight - tpSeaLevel;
float tpCoastBlur = max(abs(tpHeightX - tpHeight) + abs(tpHeightY - tpHeight), 0.002);
float tpLand = smoothstep(-tpCoastBlur, tpCoastBlur, tpElevation);
float tpRise = max(tpElevation, 0.0);
float tpDepth = max(-tpElevation, 0.0);
float tpLatitude = asin(clamp(tpPoint.y, -1.0, 1.0));
float tpClimateNoise = tpFbm(tpPoint * 3.2 + tpO + vec3(41.0), 4);
float tpStarward = dot(tpPoint, tpSubstellar);
float tpBandedWarmth = 1.0 - pow(abs(tpPoint.y), 1.6) * 1.2;
float tpTidalWarmth = tpStarward > 0.0
	? ${TIDAL_TERMINATOR_WARMTH.toFixed(2)} + ${TIDAL_DAYSIDE_GAIN.toFixed(2)} * sqrt(tpStarward)
	: ${TIDAL_TERMINATOR_WARMTH.toFixed(2)} + ${TIDAL_NIGHTSIDE_GAIN.toFixed(2)} * tpStarward;
float tpSeaTemperature = mix(tpBandedWarmth, tpTidalWarmth, tpTideLock) + tpClimateNoise * 0.12 + tpTemperatureOffset;
float tpTemperature = tpSeaTemperature - tpRise * 0.75;
float tpMoisture = 0.5 + 0.3 * mix(cos(tpLatitude * 6.0), 2.0 * smoothstep(0.4, 0.95, tpStarward) - 1.0, tpTideLock)
	+ tpFbm(tpPoint * 2.6 + tpO + vec3(17.0), 6) * 0.65
	+ (1.0 - smoothstep(0.0, 0.18, tpRise)) * 0.12
	- tpRise * 0.3 - tpDetail * 0.45
	+ (1.0 - tpContinentalShare - ${EARTH_HYDROSPHERE.toFixed(2)}) * ${HYDROSPHERE_MOISTURE_GAIN.toFixed(2)}
	- tpHeatDryness;
float tpFine = tpFbm(tpPoint * 42.0 + tpO, 5);
float tpSteep = smoothstep(0.03, 0.16, tpSlope);
float tpRidge = smoothstep(0.02, 0.3, tpDetail);
float tpValley = smoothstep(0.05, -0.3, tpDetail);

vec3 tpFlora = mix(tpFloraDeep, tpFloraBright, smoothstep(-0.35, 0.45, tpFine + tpClimateNoise * 0.5));
vec3 tpDry = mix(tpDesert, tpDesertAlt, smoothstep(-0.2, 0.6, tpFine * 0.8 + tpClimateNoise * 0.4));
vec3 tpLandColor = mix(tpDry, tpFlora, smoothstep(0.12, 0.42, tpMoisture));
tpLandColor = mix(tpLandColor, tpHighland, smoothstep(0.22, 0.65, tpRise) * (1.0 - tpValley) * 0.75);
tpLandColor = mix(tpLandColor, tpRock * (0.8 + 0.4 * tpFine), clamp(tpSteep * 0.7 + tpRidge * 0.5, 0.0, 0.9));
vec3 tpIceWarp = vec3(tpFbm(tpPoint * 4.0 + tpO + vec3(3.0), 3), tpFbm(tpPoint * 4.0 + tpO + vec3(11.0), 3), 0.0);
float tpIceNoise = tpFbm(tpPoint * 5.0 + tpIceWarp * 0.6 + tpO + vec3(29.0), 5) * ${ICE_EDGE_BROAD.toFixed(2)}
	+ tpFbm(tpPoint * 28.0 + tpIceWarp * 0.2 + tpO, 4) * ${ICE_EDGE_FINE.toFixed(2)};
float tpSnow = smoothstep(0.3, 0.16, tpTemperature + tpSteep * 0.12 - tpRidge * 0.08 + tpFine * 0.04 + tpIceNoise * 0.6);
tpLandColor = mix(tpLandColor, tpIce, tpSnow);
tpLandColor = mix(tpLandColor, tpLava * 0.25 + tpRock * 0.5, clamp(tpRift * 1.6, 0.0, 1.0) * 0.6);
tpLandColor = mix(mix(tpDesertAlt, tpLandColor, 0.5), tpLandColor, smoothstep(0.0, 0.012, tpElevation));
tpLandColor *= 0.72 + 0.28 * (1.0 - tpValley) + tpFine * 0.08;

vec3 tpWater = mix(tpOceanShallow, tpOceanDeep, smoothstep(0.0, 0.3, tpDepth));
tpWater = mix(tpWater, tpReef, (1.0 - smoothstep(0.0, 0.09, tpDepth)) * 0.18 * (0.6 + 0.4 * tpFine));
tpWater *= 0.94 + tpFbm(tpPoint * 8.0 + tpO, 3) * 0.08;
float tpSeaIce = smoothstep(0.1, 0.02, tpSeaTemperature + tpIceNoise);
tpWater = mix(tpWater, tpIce, tpSeaIce);

float tpIceCover = max(tpSeaIce * (1.0 - tpLand), tpSnow * tpLand);
vec3 tpSurface = mix(tpWater, tpLandColor, tpLand);

TpCloudSample tpShadowCloud = tpClouds(normalize(tpPoint + tpSunObject * ${CLOUD_SHADOW_LIFT.toFixed(3)}));
tpSurface *= 1.0 - tpShadowCloud.coverage * 0.5;
float tpCloudAlpha = 0.0;
#ifdef TP_CLOUDS_IN_SURFACE
TpCloudSample tpCloud = tpClouds(tpPoint);
tpCloudAlpha = tpCloud.coverage * 0.96 * tpCloudOpacity;
tpSurface = mix(tpSurface, tpCloudColor * (0.78 + 0.22 * (1.0 - tpCloud.thickness)), tpCloudAlpha);
tpObjectNormal = normalize(mix(tpObjectNormal, tpPoint, tpCloudAlpha));
#endif
diffuseColor.rgb = tpSurface;
`

const ROUGHNESS_FRAGMENT = `
#include <roughnessmap_fragment>
roughnessFactor = mix(mix(mix(0.62, 0.95, tpLand), 0.65, tpIceCover), 1.0, tpCloudAlpha);
`

const NORMAL_FRAGMENT = `
normal = normalize(mat3(vTpViewX, vTpViewY, vTpViewZ) * tpObjectNormal);
`

const SCATTER_FRAGMENT = `
vec3 tpGeoNormal = normalize(vNormal);
float tpSunFacing = dot(tpGeoNormal, tpViewSun);
float tpFacing = max(dot(tpGeoNormal, normalize(vViewPosition)), 0.0);
float tpDaylight = smoothstep(-0.3, 0.55, tpSunFacing);
float tpHaze = clamp((0.12 + 0.88 * pow(1.0 - tpFacing, 2.2)) * tpHazeStrength, 0.0, 0.92);
vec3 tpHazeColor = tpSky * (0.04 + 1.1 * tpDaylight);
outgoingLight = mix(outgoingLight, tpHazeColor, tpHaze * (0.2 + 0.8 * tpDaylight));
#include <opaque_fragment>
`

export function buildTectonicSurfaceMaterial(
	input: TectonicSurfaceInput,
): THREE.MeshStandardMaterial {
	const {
		palette,
		atmosphere,
		terrainUniforms,
		terrainMap,
		terrainTexel,
		cloudsInSurface,
		climateUniforms,
	} = input
	const material = new THREE.MeshStandardMaterial({
		roughness: 1,
		metalness: 0,
	})
	if (cloudsInSurface) material.defines = { TP_CLOUDS_IN_SURFACE: "" }
	material.customProgramCacheKey = () =>
		cloudsInSurface
			? "tectonic-planet-surface-clouded"
			: "tectonic-planet-surface"
	const uniforms = {
		...terrainUniforms,
		...climateUniforms,
		tpTerrainMap: { value: terrainMap },
		tpTerrainTexel: { value: terrainTexel },
		tpCloudColor: { value: palette.cloud },
		tpCloudOpacity: { value: atmosphere.cloudOpacity },
		tpCloudOffset: { value: palette.cloudOffset },
		tpStorms: { value: palette.storms },
		tpCloudCover: { value: atmosphere.cloudCover },
		tpOceanDeep: { value: palette.oceanDeep },
		tpOceanShallow: { value: palette.oceanShallow },
		tpReef: { value: palette.reef },
		tpFloraDeep: { value: palette.floraDeep },
		tpFloraBright: { value: palette.floraBright },
		tpDesert: { value: palette.desert },
		tpDesertAlt: { value: palette.desertAlt },
		tpRock: { value: palette.rock },
		tpIce: { value: palette.ice },
		tpSky: { value: palette.sky },
		tpLava: { value: palette.lava },
		tpHighland: { value: palette.highland },
		tpHazeStrength: { value: atmosphere.hazeStrength },
		tpTemperatureOffset: { value: atmosphere.temperatureOffset },
		tpHeatDryness: { value: atmosphere.heatDryness },
	}
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms)
		shader.vertexShader = shader.vertexShader
			.replace(
				"#include <common>",
				"#include <common>\nvarying vec3 vTpPosition;\nvarying vec3 vTpViewX;\nvarying vec3 vTpViewY;\nvarying vec3 vTpViewZ;",
			)
			.replace(
				"#include <begin_vertex>",
				"#include <begin_vertex>\nvTpPosition = position;\nvTpViewX = normalMatrix[0];\nvTpViewY = normalMatrix[1];\nvTpViewZ = normalMatrix[2];",
			)
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", `#include <common>\n${SURFACE_PARS}`)
			.replace("#include <map_fragment>", SURFACE_FRAGMENT)
			.replace("#include <roughnessmap_fragment>", ROUGHNESS_FRAGMENT)
			.replace("#include <normal_fragment_maps>", NORMAL_FRAGMENT)
			.replace("#include <opaque_fragment>", SCATTER_FRAGMENT)
	}
	return material
}
