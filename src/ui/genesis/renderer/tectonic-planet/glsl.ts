import { CLOUD_SHAPE_GLSL } from "@/ui/genesis/renderer/cloud-shape-glsl"

export const TECTONIC_STORM_COUNT = 6
// A tide-locked planet turns once per orbit, so its Coriolis force is a few
// percent of Earth's and cyclones barely spin up; simulations of such worlds
// show a convective cloud cap over the substellar point rather than storm
// spirals (Yang, Cowan & Abbot 2013).
const TIDAL_STORM_SCALE = 0.3

export const TECTONIC_NOISE_GLSL = `
const mat3 TP_ROTATION = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);

vec3 tpHash3(vec3 p) {
	p = vec3(
		dot(p, vec3(127.1, 311.7, 74.7)),
		dot(p, vec3(269.5, 183.3, 246.1)),
		dot(p, vec3(113.5, 271.9, 124.6))
	);
	return fract(sin(p) * 43758.5453123);
}

float tpHash(vec3 p) {
	return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

float tpCorner(vec3 cell, vec3 f, vec3 corner) {
	return dot(tpHash3(cell + corner) * 2.0 - 1.0, f - corner);
}

float tpNoise(vec3 p) {
	vec3 i = floor(p);
	vec3 f = fract(p);
	vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	return 1.6 * mix(
		mix(
			mix(tpCorner(i, f, vec3(0.0, 0.0, 0.0)), tpCorner(i, f, vec3(1.0, 0.0, 0.0)), u.x),
			mix(tpCorner(i, f, vec3(0.0, 1.0, 0.0)), tpCorner(i, f, vec3(1.0, 1.0, 0.0)), u.x),
			u.y
		),
		mix(
			mix(tpCorner(i, f, vec3(0.0, 0.0, 1.0)), tpCorner(i, f, vec3(1.0, 0.0, 1.0)), u.x),
			mix(tpCorner(i, f, vec3(0.0, 1.0, 1.0)), tpCorner(i, f, vec3(1.0, 1.0, 1.0)), u.x),
			u.y
		),
		u.z
	);
}

float tpFbm(vec3 p, int octaves) {
	float value = 0.0;
	float amplitude = 0.5;
	for (int i = 0; i < 10; i++) {
		if (i >= octaves) break;
		value += amplitude * tpNoise(p);
		p = TP_ROTATION * p * 2.03;
		amplitude *= 0.5;
	}
	return value;
}

float tpRidged(vec3 p, int octaves) {
	float value = 0.0;
	float amplitude = 0.5;
	float previous = 1.0;
	for (int i = 0; i < 8; i++) {
		if (i >= octaves) break;
		float n = 1.0 - abs(tpNoise(p));
		n *= n;
		value += n * amplitude * previous;
		previous = n;
		p = TP_ROTATION * p * 2.07;
		amplitude *= 0.5;
	}
	return value;
}

vec4 tpNoised(vec3 x) {
	vec3 i = floor(x);
	vec3 f = fract(x);
	vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
	vec3 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
	vec3 ga = tpHash3(i) * 2.0 - 1.0;
	vec3 gb = tpHash3(i + vec3(1.0, 0.0, 0.0)) * 2.0 - 1.0;
	vec3 gc = tpHash3(i + vec3(0.0, 1.0, 0.0)) * 2.0 - 1.0;
	vec3 gd = tpHash3(i + vec3(1.0, 1.0, 0.0)) * 2.0 - 1.0;
	vec3 ge = tpHash3(i + vec3(0.0, 0.0, 1.0)) * 2.0 - 1.0;
	vec3 gf = tpHash3(i + vec3(1.0, 0.0, 1.0)) * 2.0 - 1.0;
	vec3 gg = tpHash3(i + vec3(0.0, 1.0, 1.0)) * 2.0 - 1.0;
	vec3 gh = tpHash3(i + vec3(1.0, 1.0, 1.0)) * 2.0 - 1.0;
	float va = dot(ga, f);
	float vb = dot(gb, f - vec3(1.0, 0.0, 0.0));
	float vc = dot(gc, f - vec3(0.0, 1.0, 0.0));
	float vd = dot(gd, f - vec3(1.0, 1.0, 0.0));
	float ve = dot(ge, f - vec3(0.0, 0.0, 1.0));
	float vf = dot(gf, f - vec3(1.0, 0.0, 1.0));
	float vg = dot(gg, f - vec3(0.0, 1.0, 1.0));
	float vh = dot(gh, f - vec3(1.0, 1.0, 1.0));
	float k0 = va;
	float k1 = vb - va;
	float k2 = vc - va;
	float k3 = ve - va;
	float k4 = va - vb - vc + vd;
	float k5 = va - vc - ve + vg;
	float k6 = va - vb - ve + vf;
	float k7 = -va + vb + vc - vd + ve - vf - vg + vh;
	float value = k0 + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y
		+ k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z;
	vec3 gradient = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.z * (ge - ga)
		+ u.x * u.y * (ga - gb - gc + gd) + u.y * u.z * (ga - gc - ge + gg)
		+ u.z * u.x * (ga - gb - ge + gf)
		+ u.x * u.y * u.z * (-ga + gb + gc - gd + ge - gf - gg + gh)
		+ du * vec3(
			k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z,
			k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x,
			k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y
		);
	return vec4(value * 1.6, gradient * 1.6);
}

float tpErodedFbm(vec3 p, int octaves) {
	float value = 0.0;
	float amplitude = 0.5;
	vec3 slope = vec3(0.0);
	for (int i = 0; i < 10; i++) {
		if (i >= octaves) break;
		vec4 n = tpNoised(p);
		slope += n.yzw;
		value += amplitude * n.x / (1.0 + dot(slope, slope));
		p = TP_ROTATION * p * 2.03;
		amplitude *= 0.5;
	}
	return value;
}

vec3 tpRotateAround(vec3 p, vec3 axis, float angle) {
	float c = cos(angle);
	float s = sin(angle);
	return p * c + cross(axis, p) * s + axis * dot(axis, p) * (1.0 - c);
}
`

export const TECTONIC_CLOUD_GLSL = `
${CLOUD_SHAPE_GLSL}
uniform vec3 tpCloudOffset;
uniform vec4 tpStorms[${TECTONIC_STORM_COUNT}];
uniform float tpCloudCover;
uniform float tpTideLock;
uniform vec3 tpSubstellar;

struct TpCloudSample {
	float coverage;
	float thickness;
};

TpCloudSample tpClouds(vec3 p) {
	CloudSwirl swirl = CloudSwirl(p, 0.0, 0.0);
	for (int i = 0; i < ${TECTONIC_STORM_COUNT}; i++) {
		float strength = tpStorms[i].w * mix(1.0, ${TIDAL_STORM_SCALE.toFixed(2)}, tpTideLock);
		cloudSwirl(swirl, normalize(tpStorms[i].xyz), strength, 0.16 + 0.12 * abs(strength));
	}
	float body = cloudBody(swirl.point, tpCloudOffset, 1.0, 7);
	float wisps = cloudWisps(swirl.point, tpCloudOffset, 1.0);
	float latitude = asin(clamp(p.y, -1.0, 1.0));
	float banded = 0.16 * cos(latitude * 6.0)
		+ 0.18 * exp(-pow(latitude / 0.13, 2.0))
		- 0.25 * smoothstep(1.2, 1.5, abs(latitude));
	float tidal = 0.5 * smoothstep(0.45, 0.95, dot(p, tpSubstellar)) - 0.16;
	float circulation = mix(banded, tidal, tpTideLock);
	float coverage = body + circulation + swirl.density + tpCloudCover + wisps * 0.22;
	coverage = smoothstep(0.02, 0.42, coverage) * (1.0 - clamp(swirl.eye, 0.0, 1.0));
	TpCloudSample sampleOut;
	sampleOut.coverage = coverage;
	sampleOut.thickness = clamp(body * 1.4 + swirl.density, 0.0, 1.0);
	return sampleOut;
}
`
