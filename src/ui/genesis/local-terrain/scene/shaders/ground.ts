import { NOISE_GLSL } from "@/ui/genesis/local-terrain/scene/shaders/noise"

export const FLAT_VERTEX = `
varying vec2 vPart;
void main() {
	vPart = uv;
	gl_Position = vec4(position.xy, 0., 1.);
}
`

// Reads a level's texture: the height is split into a coarse and a fine part so that half floats hold it to the
// centimetre, then how far a point stands out from the slope around it, and the depth of water over it
export const HEIGHT_GLSL = `
float heightIn(vec4 texel) { return texel.r + texel.g; }
float surfaceIn(vec4 texel) { return texel.r + texel.g + max(texel.a, 0.); }
`

// Ground finer than the carved points: gullies that run down the slope, then small roughness. Every point is worked out
// on its own
export const GROUND_FRAGMENT = `
precision highp float;
precision highp int;
varying vec2 vPart;
uniform sampler2D tInner;
uniform sampler2D tOuter;
uniform sampler2D tLake;
uniform sampler2D tWater;
uniform sampler2D tRock;
uniform float uCoverStride;
uniform vec2 uCenter;
uniform float uAcross;
uniform float uTexels;
uniform float uMargin;
uniform float uInner;
uniform float uOuter;
${NOISE_GLSL}
const float KM = .2;
vec4 spline(float t) { float t2 = t * t, t3 = t2 * t; return vec4(1. - 3. * t + 3. * t2 - t3, 4. - 6. * t2 + 3. * t3, 1. + 3. * t + 3. * t2 - 3. * t3, t3) / 6.; }
vec4 through(float t) { float t2 = t * t, t3 = t2 * t; return vec4(-.5 * t + t2 - .5 * t3, 1. - 2.5 * t2 + 1.5 * t3, .5 * t + 2. * t2 - 1.5 * t3, -.5 * t2 + .5 * t3); }
vec4 change(float t) { float t2 = t * t; return vec4(-.5 + t - .5 * t2, -2. * t + 1.5 * t2, .5 + t - 1.5 * t2, .5 * t2); }
// Height, then its change for one point across and one up
vec3 smoothed(sampler2D heights, vec2 at, int last) {
	ivec2 cell = ivec2(floor(at));
	vec2 f = at - vec2(cell);
	vec4 wx = mix(spline(f.x), through(f.x), .5), wy = mix(spline(f.y), through(f.y), .5);
	vec4 dx = change(f.x), dy = change(f.y);
	vec3 sum = vec3(0.);
	for (int b = 0; b < 4; b++)
		for (int a = 0; a < 4; a++) {
			float h = texelFetch(heights, clamp(cell + ivec2(a - 1, b - 1), ivec2(0), ivec2(last)), 0).r;
			sum += h * vec3(wx[a] * wy[b], dx[a] * wy[b], wx[a] * dy[b]);
		}
	return sum;
}
vec3 carved(vec2 at) {
	vec2 own = at - uMargin;
	float edge = min(min(own.x, own.y), uInner - max(own.x, own.y));
	float share = smoothstep(2., 30., edge);
	vec3 far = share < 1. ? smoothed(tOuter, at / 4., int(uOuter) / 4) * vec3(1., .25, .25) : vec3(0.);
	return share > 0. ? mix(far, smoothed(tInner, own, int(uInner)), share) : far;
}
// Long ridges across the wind with a gentle side and a steep one, bent and broken by noise, and small ones on their backs
float duneRow(vec2 at, ivec2 toward, int points, float bend, float steepSide) {
	int whole = ((uCorner.x * toward.x + uCorner.y * toward.y) % points + points) % points;
	float phase = (dot(at, vec2(toward)) + float(whole)) / float(points) + bend;
	float f = fract(phase);
	float rise = f < steepSide ? f / steepSide : (1. - f) / (1. - steepSide);
	// A hollow foot under a sharp crest
	return pow(rise, 1.35);
}
float dunesAt(vec2 at) {
	float bend = 1.45 * regional(at) + .17 * layered(at, 1, 2, 0.), broken = 1.3 * regional(at.yx + 640.) + .25 * layered(at + 91., 1, 1, 0.);
	float big = duneRow(at, ivec2(3, 1), 42, bend, .64) * (.4 + .8 * smoothstep(-.4, .35, broken));
	float middle = duneRow(at, ivec2(3, 2), 13, bend * 2.6 + .5 * broken, .66);
	float small = duneRow(at, ivec2(2, 1), 3, bend * 5. + .5 * layered(at, 5, 2, 0.), .68);
	return .23 * big + .028 * middle * (.35 + big) + .005 * small;
}
void main() {
	vec2 at = uCenter + (vPart - .5) * uAcross;
	vec3 base = carved(at);
	float h = base.x;
	vec2 slope = base.yz / KM;
	float texel = uAcross * KM / uTexels;
	vec4 water = texture2D(tWater, vPart + swayed(at) / uAcross);
	float bank = water.r;
	// Above 0 on a lake, the lake's level, and above 0 on land
	vec3 lake = texture2D(tLake, (at / 8. + .5) / (uOuter / 8. + 1.)).rgb;
	float calm = smoothstep(.01, .22, bank) * smoothstep(-.01, .03, h) * smoothstep(0., -.12, lake.x);
	float ridge = 0.;
	vec2 bent = slope;
	float strength = 1.;
	// Some slopes are cut deep and others hardly at all
	float worn = .35 + .8 * smoothstep(-.25, .45, regional(at) + .8 * layered(at, 1, 2, 0.));
	// Gentle ground has no gullies, and is spared the work
	int gullies = length(slope) > .055 && calm > .004 ? 7 : 0;
	for (int k = 0; k < gullies; k++) {
		float wave = exp2(1. - float(k));
		float km = wave * KM;
		if (km < texel * 3.) break;
		float steep = length(bent);
		vec2 down = bent / max(steep, 1e-4), aside = vec2(-down.y, down.x);
		vec2 q = at / wave;
		vec2 cell = floor(q);
		ivec2 corner = k == 0 ? uCorner / 2 : uCorner * (1 << (k - 1));
		vec2 sum = vec2(0.);
		float total = 0.;
		for (int y = -1; y <= 1; y++)
			for (int x = -1; x <= 1; x++) {
				ivec2 own = ivec2(cell) + ivec2(x, y) + corner;
				vec2 off = q - (cell + vec2(x, y) + random2(own * 7 + k * 131));
				float w = max(0., 1. - dot(off, off) / 1.9);
				w *= w;
				float phase = dot(off, aside) * 6.6 + random2(own * 3 + k * 17).y * 6.2832;
				sum += w * vec2(cos(phase), sin(phase));
				total += w;
			}
		sum /= total;
		sum /= max(length(sum), .35);
		float height = km * .05 * worn * smoothstep(.06, .55, steep) * min(steep, 1.) * calm * strength;
		h += height * (sum.x - .35);
		bent -= aside * sum.y * height * 6.6 / km;
		ridge += sum.x * exp2(-float(k) * .6) * smoothstep(.05, .4, steep) * calm;
		strength *= .93;
	}
	float rough = .007 * (.13 + 2.6 * min(length(slope), .8)) * (.15 + .85 * calm);
	vec2 p = at * .5;
	ivec2 corner = uCorner / 2;
	float km = 2. * KM;
	for (int k = 0; k < 11; k++) {
		if (km < texel * 2.5) break;
		h += rough * slopeNoise(p, corner + ivec2(k * 104729));
		p = TURN * p;
		corner = turned(corner);
		km /= 2.236;
		rough *= .5;
	}
	// Dunes where the globe has a sand sea
	float sand = smoothstep(.35, .8, texture2D(tRock, (at / uCoverStride + .5) / (uOuter / uCoverStride + 1.)).a);
	if (sand > 0.) h += sand * calm * smoothstep(.5, .15, length(slope)) * dunesAt(at);
	// Only the shore itself lets the sea in, so low ground further inland stays dry
	if (lake.z > .12) {
		h = max(h, .0006);
		base.x = max(base.x, .0006);
	}
	// A river lies in the floor the carving left it, with a low bank
	float depth = -h;
	if (lake.x > 0. && lake.y > base.x) depth = lake.y - h;
	else if (bank < .03 && base.x > .0002) {
		h = bank < 0. ? base.x : mix(max(h, base.x + .0004 + bank * .03), h, smoothstep(.004, .03, bank));
		depth = bank < 0. ? .0015 + min(.006, -bank * .05) : -bank * .05;
		h -= max(depth, 0.);
	}
	float coarse = floor(h * 64.) / 64.;
	gl_FragColor = vec4(coarse, h - coarse, ridge, depth);
}
`

// What of the sun and of the sky each point of a level sees
export const LIGHT_FRAGMENT = `
precision highp float;
varying vec2 vPart;
uniform sampler2D tOwn;
uniform sampler2D tWider;
uniform sampler2D tWiderLight;
uniform bool uHasWider;
uniform mat2 uToKm;
uniform mat2 uToPoints;
uniform vec2 uCenter;
uniform vec2 uWiderCenter;
uniform float uAcross;
uniform float uWiderAcross;
uniform float uTexels;
uniform vec3 uSun;
${HEIGHT_GLSL}
float surfaceAt(vec2 at) {
	vec2 part = (at - uCenter) / uAcross + .5;
	if (uHasWider && (any(lessThan(part, vec2(0.))) || any(greaterThan(part, vec2(1.)))))
		return surfaceIn(texture2D(tWider, (at - uWiderCenter) / uWiderAcross + .5));
	return surfaceIn(texture2D(tOwn, part));
}
void main() {
	vec2 at = uCenter + (vPart - .5) * uAcross;
	float texel = uAcross * length(uToKm[0]) / uTexels;
	float h = surfaceAt(at) + texel * .12;
	vec2 toSun = vec2(uSun.x, -uSun.z);
	float climb = uSun.y / length(toSun);
	vec2 step_ = uToPoints * normalize(toSun);
	float lit = 1., km = texel * 1.5;
	for (int k = 0; k < 80; k++) {
		float over = h + km * climb - surfaceAt(at + step_ * km);
		lit = min(lit, .5 + .5 * clamp(over / (km * .035 + 1e-5), -1., 1.));
		if (lit < .01 || h + km * climb > 9.) break;
		km = km * 1.06 + texel * .6;
	}
	float open = 0.;
	for (int k = 0; k < 10; k++) {
		float angle = float(k) * .62832 + .2;
		vec2 way = uToPoints * vec2(cos(angle), sin(angle));
		float highest = 0., reach = texel * 2.;
		for (int j = 0; j < 8; j++) {
			highest = max(highest, (surfaceAt(at + way * reach) - h) / reach);
			reach *= 1.8;
		}
		open += 1. - highest / sqrt(1. + highest * highest);
	}
	vec2 seen = vec2(smoothstep(0., 1., lit), open / 10.);
	// The smallest levels can't see as far as the hills that shade them
	if (uHasWider && uAcross < 10.) seen = min(seen, texture2D(tWiderLight, (at - uWiderCenter) / uWiderAcross + .5).rg);
	gl_FragColor = vec4(seen, 0., 1.);
}
`
