import { HEIGHT_GLSL } from "@/ui/genesis/local-terrain/scene/shaders/ground"
import { GROWTH_GLSL } from "@/ui/genesis/local-terrain/scene/shaders/growth"
import { NOISE_GLSL } from "@/ui/genesis/local-terrain/scene/shaders/noise"
import { SKY_GLSL } from "@/ui/genesis/local-terrain/scene/shaders/sky"

// Every plant has its own small cell of the world's lattice, and its luck comes from that cell alone, so the same trees
// stand in the same places on every visit
const CELL_GLSL = `
uniform vec2 uPlaced;
uniform int uSide;
uniform int uPerPoint;
ivec2 cellOf(ivec2 at) { return at - uSide / 2 + ivec2((uPlaced - floor(uPlaced)) * float(uPerPoint)); }
ivec2 ownOf(ivec2 cell) { return cell + (uCorner + ivec2(floor(uPlaced))) * uPerPoint; }
`

// What stands in each cell of a ring: worked out once when the view moves on, then read by every point of the plant
export const PLACE_FRAGMENT = `
precision highp float;
precision highp int;
layout(location = 0) out vec4 oSize;
layout(location = 1) out vec4 oColor;
layout(location = 2) out vec4 oLight;
uniform sampler2D tNear0;
uniform sampler2D tNear1;
uniform sampler2D tNear2;
uniform sampler2D tNearLight0;
uniform sampler2D tNearLight1;
uniform sampler2D tNearLight2;
uniform vec3 uNear[3];
uniform mat2 uToKm;
${NOISE_GLSL}
${GROWTH_GLSL}
${HEIGHT_GLSL}
${CELL_GLSL}
// The finest ground drawn at a place, and how much sun and sky it gets
vec4 groundAt(vec2 at, out vec2 light, out float texel) {
	vec2 a = (at - uNear[0].xy) / uNear[0].z, b = (at - uNear[1].xy) / uNear[1].z, c = (at - uNear[2].xy) / uNear[2].z;
	if (max(abs(a.x), abs(a.y)) < .48) { light = texture2D(tNearLight0, a + .5).rg; texel = uNear[0].z / 1024.; return texture2D(tNear0, a + .5); }
	if (max(abs(b.x), abs(b.y)) < .48) { light = texture2D(tNearLight1, b + .5).rg; texel = uNear[1].z / 1024.; return texture2D(tNear1, b + .5); }
	light = texture2D(tNearLight2, c + .5).rg;
	texel = uNear[2].z / 1024.;
	return texture2D(tNear2, c + .5);
}
void main() {
	oSize = oColor = oLight = vec4(0.);
	ivec2 cell = cellOf(ivec2(gl_FragCoord.xy)), own = ownOf(cell);
	vec2 luck = random2(own), chance = random2(own + 7919), more = random2(own + 104729);
	vec2 at = floor(uPlaced) + (vec2(cell) + luck) / float(uPerPoint);
	if (any(lessThan(at, vec2(0.))) || any(greaterThan(at, vec2(uOuter)))) return;
	vec2 light, beside;
	float texel, ignored;
	vec4 ground = groundAt(at, light, texel);
	if (ground.a > -.0002) return;
	float h = heightIn(ground), step_ = max(texel, .004);
	vec2 rise = vec2(
		heightIn(groundAt(at + vec2(step_, 0.), beside, ignored)) - h,
		heightIn(groundAt(at + vec2(0., step_), beside, ignored)) - h) / (step_ * length(uToKm[0]));
	float steep = 1. - 1. / sqrt(1. + dot(rise, rise));
	Site s = siteAt(at, h, ground.b, steep, 1., 0.);
	vec3 color;
	float tall = 0., wide = 0., cold = 0., flat_ = 0., woods = woodsOf(s, 0.), snow = snowOf(s);
#ifdef TREE
	// Lone trees where the land is mostly open
	float lone = .035 * smoothstep(.02, .12, s.plants.a) * smoothstep(7.5, 10.5, s.warmest) * smoothstep(.4, .2, steep);
	if (chance.x > max(woods * .92, lone)) return;
	float rain = s.climate.z;
	cold = smoothstep(21., 13., s.warmest + 5. * (more.y - .5));
	flat_ = smoothstep(17., 21., s.usual) * smoothstep(1000., 600., rain) * (1. - cold);
	float lush = smoothstep(1500., 2400., rain) * smoothstep(17., 22., s.usual);
	tall = mix(mix(mix(15., 19., cold), 6.5, flat_), 27., lush) * (.55 + .75 * chance.y) * mix(.55, 1., smoothstep(8., 13., s.warmest));
	wide = tall * mix(mix(.3, .17, cold), .62, flat_) * (.8 + .4 * luck.y);
#ifdef CLUMP
	wide = 550. / float(uPerPoint) * length(uToKm[0]);
	tall *= .85;
#endif
	color = woodOf(s) * mix(vec3(1.75, 1.6, 1.3), vec3(1.15, 1.25, 1.2), cold) * (.75 + .5 * more.y);
#endif
#if defined(BUSH) || defined(STONE)
	float bare = bareOf(s, 0.);
	float stony = .16 * smoothstep(.25, .8, bare) * (1. - s.stone.a) + .03;
	float bushy = (.05 + .42 * smoothstep(.1, .5, s.middle + s.broad + .3 * s.damp + .2)) * smoothstep(60., 260., s.climate.z) * (1. - .75 * smoothstep(.5, 1., bare)) * (1. - .6 * woods) * smoothstep(6., 9., s.warmest);
#ifdef BUSH
	if (chance.x < bushy) {
		wide = 1.1 * (.35 + chance.y * chance.y * 1.3);
		tall = wide * 1.15;
		color = mix(grassOf(s) * .5, woodOf(s) * 1.8, .65) * (.7 + .6 * more.y);
	} else return;
#else
	if (chance.x > bushy && chance.x < bushy + stony) {
		wide = .45 * (.25 + 2.6 * pow(chance.y, 6.));
		tall = wide * .75;
		color = rockOf(s) * (.8 + .5 * more.y);
	} else return;
#endif
#endif
#ifdef GRASS
	float thick = (1. - smoothstep(.3, .85, bareOf(s, 0.))) * smoothstep(5., 9., s.warmest) * (1. - .55 * woods) * (1. - .9 * snow) * smoothstep(90., 420., s.climate.z + 260. * (s.middle + s.broad)) * smoothstep(-.0004, -.0015, ground.a);
	if (chance.x > thick) return;
	tall = float(BLADE) * (.45 + .8 * chance.y) * (.6 + .5 * smoothstep(300., 900., s.climate.z)) * (1. + .5 * s.middle);
	wide = tall * .75;
	color = grassOf(s);
#endif
	oSize = vec4(ground.rg, tall, wide);
	oColor = vec4(color, snow);
	oLight = vec4(light, cold, flat_);
}
`

export const PLANT_VERTEX = `
precision highp float;
precision highp int;
attribute float aCrown;
attribute vec3 aLeaf;
uniform sampler2D tSize;
uniform sampler2D tColor;
uniform sampler2D tSun;
uniform mat2 uToKm;
uniform vec2 uMiddle;
uniform vec2 uRange;
uniform float uRadius;
uniform float uOuter;
varying vec3 vColor;
varying vec3 vPlace;
varying vec2 vSpray;
varying vec3 vMass;
${NOISE_GLSL}
${SKY_GLSL}
${CELL_GLSL}
void main() {
	gl_Position = vec4(2., 2., 2., 1.);
	// Where in its spray of leaves a point lies, or outside of one
	vSpray = aCrown < 1.5 ? vec2(-9.) : aCrown < 2.5 ? vec2(0.) : aCrown < 3.5 ? vec2(1., 0.) : vec2(.5, 1.);
	vColor = vPlace = vMass = vec3(0.);
	ivec2 slot = ivec2(gl_InstanceID % uSide, gl_InstanceID / uSide);
	vec4 size = texelFetch(tSize, slot, 0);
	if (size.z <= 0.) return;
	ivec2 cell = cellOf(slot), own = ownOf(cell);
	vec2 whole = floor(uPlaced), off = (vec2(cell) + random2(own)) / float(uPerPoint);
	float gap = length(uToKm * (whole - uMiddle + off));
	// Plants rise out of the ground near the edge of their ring, so none pops up
	float risen = smoothstep(uRange.y, uRange.y * .86, gap) * step(uRange.x, gap);
	if (risen <= 0.) return;
	vec4 paint = texelFetch(tColor, slot, 0), sun = texelFetch(tSun, slot, 0);
	vec2 kmAt = uToKm * (whole - .5 * uOuter) + uToKm * off, more = random2(own + 104729);
	vec3 base = vec3(kmAt.x, size.x + size.y - dot(kmAt, kmAt) / (2. * uRadius), -kmAt.y);
	float tall = size.z * .001, wide = size.w * .001, cold = sun.z, flat_ = sun.w, turn = more.x * 6.2832, v = position.y, shade, through = 0.;
	vec3 body, normal, color = paint.rgb, white = vec3(.4, .42, .45);
	float lump = random2(own + ivec2(position.x * 37., position.z * 41. + v * 97.)).x;
#ifdef TREE
	float foot = mix(mix(.22, .1, cold), .62, flat_);
	if (aCrown > .5) {
		float round_ = pow(max(1. - pow(abs(2. * v - .92) / 1.08, 2.4), 0.), .5) * smoothstep(-.02, .2, v), cone = (1.02 - v) * (.82 + .18 * cos(v * 38.)) * smoothstep(-.03, .13, v);
		float r = mix(round_, cone, cold) * wide * (.72 + .56 * lump) * (aCrown < 1.5 ? BODY : .86);
		body = vec3(position.x * r, mix(foot, 1., v) * tall, position.z * r);
		body += aLeaf * wide * mix(.46, .5, cold) * (.65 + .7 * lump) * vec3(1., mix(1., -.75, cold) * mix(1., .3, flat_), 1.);
		normal = normalize(vec3(position.x, mix(2.2 * v - .7, .45, cold), position.z) + aLeaf * .3);
		// The crown's own body is what one sees between its leaves
		through = 1.;
		shade = mix(.8, 1.05, smoothstep(0., .8, v)) * (1. + .6 * (lump - .5)) * (aCrown < 1.5 ? BODY : 1.05) * (BODY > .9 ? 1.4 : 1.);
		color = mix(color, white, paint.a * smoothstep(.1, .8, normal.y) * .8);
	} else {
		body = vec3(position.x * tall * .017, v * tall * (foot + .15), position.z * tall * .017);
		normal = vec3(position.x, 0., position.z);
		shade = .6;
		color = vec3(.085, .066, .05);
	}
	body.y -= tall * .02;
#endif
#ifdef STONE
	body = vec3(position.x * wide * (1. + more.y * .6), v * tall, position.z * wide) * (.75 + .5 * lump);
	normal = normalize(vec3(position.x, .3 + v, position.z));
	shade = mix(.7, 1.08, v);
	body.y -= wide * .25;
	color = mix(color, white, paint.a * smoothstep(.2, .8, normal.y));
#endif
#ifdef BUSH
	float r = sqrt(max(1. - v * v, 0.)) * .75 * (.35 + .75 * lump);
	body = vec3(position.x * r * wide, v * tall * .8, position.z * r * wide) + aLeaf * wide * .25 * (.7 + .6 * lump);
	normal = normalize(vec3(position.x, .35 + v, position.z) + aLeaf * .35);
	through = .7;
	shade = mix(.6, 1.1, clamp(v + .3 * aLeaf.y, 0., 1.)) * (.75 + .5 * lump);
	body.y -= wide * .08;
	color = mix(color, white, paint.a * smoothstep(.2, .8, normal.y));
#endif
#ifdef GRASS
	body = vec3(position.x * wide, v * tall, position.z * wide);
	normal = normalize(vec3(position.x * .4, 1., position.z * .4));
	color *= mix(vec3(.62, .66, .55), mix(vec3(1.25, 1.2, 1.05), vec3(1.5, 1.3, .95), more.y), v);
	shade = mix(.7, 1.12, v);
#endif
	mat2 spin = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
	body.xz = spin * body.xz;
	normal.xz = spin * normal.xz;
	vPlace = base + body * risen;
	float facing = max(dot(normal, uSun) * .8 + .2, 0.);
	vec3 ambient = mix(vec3(.26, .24, .19), skyAt(vec3(0., 1., 0.)) * vec3(1.5, 1.1, .8) + .14, .5 + .5 * normal.y) * sun.g;
	// Leaves let some of the sun and of the sky through to whoever stands under them
	vColor = color * (SUNLIGHT * mix(facing, max(facing, .42), through) * mix(sun.r, max(sun.r, .25), through) + ambient * (1.1 + .5 * through)) * shade;
#ifdef TREE
	if (aCrown > .5 && aCrown < 1.5) vMass = body * 1000. + 60.;
#endif
	gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.);
}
`

export const PLANT_FRAGMENT = `
precision highp float;
varying vec3 vColor;
varying vec3 vPlace;
varying vec2 vSpray;
varying vec3 vMass;
${SKY_GLSL}
void main() {
	if (vSpray.x > -.5) {
		// Leaves cut out of the spray, in rows set off from each other
		vec2 leaf = vSpray * ROWS;
		leaf.x += .5 * mod(floor(leaf.y), 2.);
		vec2 luck = fract(sin(floor(leaf) * mat2(127.1, 311.7, 269.5, 183.3)) * 43758.5);
		vec2 off = fract(leaf) - .5 + .35 * (luck - .5);
		off = vec2(off.x + off.y * (luck.x - .5) * 1.6, off.y);
		if (dot(off, off * vec2(2.6, 1.)) > .1 + .2 * luck.y) discard;
	}
	vec3 way = vPlace - cameraPosition;
	float km = length(way);
	way /= km;
#ifdef AIRY
	// The body of a crown is a mass of leaves with gaps between them
	if (vMass.x > 0.) {
		vec3 p = vMass * 2.6;
		vec3 nook = floor(p), luck = fract(sin(vec3(dot(nook, vec3(127.1, 311.7, 74.7)), dot(nook, vec3(269.5, 183.3, 246.1)), dot(nook, vec3(113.5, 271.9, 124.6)))) * 43758.5);
		if (length(fract(p) - .5 + .5 * (luck - .5)) > .34 + .34 * luck.z) discard;
	}
#endif
	gl_FragColor = vec4(throughAir(vColor, cameraPosition, way, km), 1.);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}
`
