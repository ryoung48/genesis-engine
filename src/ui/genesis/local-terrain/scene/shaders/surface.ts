import { HEIGHT_GLSL } from "@/ui/genesis/local-terrain/scene/shaders/ground"
import { NOISE_GLSL } from "@/ui/genesis/local-terrain/scene/shaders/noise"
import { SKY_GLSL } from "@/ui/genesis/local-terrain/scene/shaders/sky"

export const SURFACE_VERTEX = `
uniform sampler2D tGround;
uniform mat2 uToKm;
uniform vec2 uCenter;
uniform float uAcross;
uniform float uOuter;
uniform float uRadius;
varying vec2 vAt;
varying vec3 vPlace;
${HEIGHT_GLSL}
void main() {
	vAt = uCenter + position.xy * uAcross;
	vec2 km = uToKm * (vAt - .5 * uOuter);
	// The ground falls away with the planet's curve, and hangs down a little at a level's edge to close the gaps
	float height = surfaceIn(texture2D(tGround, position.xy + .5)) - dot(km, km) / (2. * uRadius) - position.z * uAcross * .002;
	vPlace = vec3(km.x, height, -km.y);
	gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.);
}
`

export const SURFACE_FRAGMENT = `
precision highp float;
precision highp int;
varying vec2 vAt;
varying vec3 vPlace;
uniform sampler2D tGround;
uniform sampler2D tLight;
uniform sampler2D tWater;
uniform sampler2D tLake;
uniform sampler2D tPlants;
uniform sampler2D tRock;
uniform sampler2D tClimate;
uniform mat2 uToPoints;
uniform vec2 uCenter;
uniform float uAcross;
uniform float uTexels;
uniform float uOuter;
uniform float uCoverStride;
uniform vec3 uFiner;
uniform float uFade;
${NOISE_GLSL}
${SKY_GLSL}
${HEIGHT_GLSL}
const float WARMTH = .7;
void main() {
	if (all(lessThan(abs(vAt - uFiner.xy), vec2(uFiner.z * .485)))) discard;
	vec2 part = (vAt - uCenter) / uAcross + .5;
	float one = 1. / uTexels;
	vec4 ground = texture2D(tGround, part);
	float h = heightIn(ground), ridge = ground.b, depth = ground.a;
	vec2 rise = vec2(
		heightIn(texture2D(tGround, part + vec2(one, 0.))) - heightIn(texture2D(tGround, part - vec2(one, 0.))),
		heightIn(texture2D(tGround, part + vec2(0., one))) - heightIn(texture2D(tGround, part - vec2(0., one)))) / (2. * one * uAcross);
	vec2 slope = vec2(dot(rise, uToPoints[0]), dot(rise, uToPoints[1]));
	vec3 normal = normalize(vec3(-slope.x, 1., slope.y));
	vec4 light = texture2D(tLight, part);
	vec2 water = texture2D(tWater, part).rg;
	vec3 way = vPlace - cameraPosition;
	float km = length(way);
	way /= km;

	vec2 coverPart = (vAt / uCoverStride + .5) / (uOuter / uCoverStride + 1.);
	vec4 plants = texture2D(tPlants, coverPart), stone = texture2D(tRock, coverPart), climate = texture2D(tClimate, coverPart);
	float warmest = climate.x - 6. * h, usual = mix(climate.y, climate.x, WARMTH) - 6. * h;
	float grain = max(length(dFdx(vAt)), length(dFdy(vAt)));
	float region = regional(vAt), broad = layered(vAt, 3, 5, grain), middle = layered(vAt, 14, 4, grain);
	float fine = km < 14. ? layered(vAt, 112, 3, grain) * smoothstep(14., 5., km) : 0.;
	float steep = 1. - normal.y;

	// Greener beside a river and in hollows
	float damp = smoothstep(.2, .02, water.r) * smoothstep(60., 350., climate.z) + .35 * smoothstep(.1, -.5, ridge);
	vec3 fromSpace = pow(plants.rgb, vec3(1.6)) * .95;
	vec3 grass = mix(fromSpace * 1.1, vec3(.098, .102, .042), .45);
	grass = mix(grass, vec3(.215, .165, .092), clamp((500. - climate.z - 260. * region - 420. * damp) / 600., 0., .75));
	grass *= 1. + .55 * region + .22 * broad + .16 * middle + .3 * fine;
	vec3 rock = mix(pow(stone.rgb, vec3(2.1)), vec3(.16, .15, .135), .35) * .62 * (.9 + .35 * broad + .5 * middle + .6 * fine);
	vec3 sand = vec3(.50, .40, .26) * (1. + .15 * broad + .2 * fine);
	vec3 wood = mix(fromSpace * .42, vec3(.030, .043, .020), .5) * (1. + .3 * broad + .45 * middle + .5 * fine);

	float cover = plants.a;
	float sheltered = .2 * smoothstep(.3, -.6, ridge) + .34 * damp;
	// Where single woods are too small to see, their share of the ground is drawn instead
	float lost = smoothstep(.3, 3., grain);
	float trees = smoothstep(-.02 - .3 * lost, .16 + .3 * lost, cover + sheltered * step(.05, cover) - .5 - (region * .8 + broad * .6 + middle * .4 * smoothstep(.05, .5, cover)) + (cover - .5) * .55);
	trees *= smoothstep(7.5, 10.5, warmest + broad * 1.5) * smoothstep(.46, .3, steep);
	float held = .1 * smoothstep(.1, .6, cover);
	float bare = smoothstep(.17 + held, .33 + held, steep + broad * .05 + middle * .1 + fine * .06 - ridge * .015);
	bare = max(bare, smoothstep(5.5, 2., warmest + broad * 2.) * .85);
	bare = max(bare, smoothstep(230., 90., climate.z) * .8);
	vec3 color = mix(mix(grass, rock, bare), sand, smoothstep(.25, .6, stone.a) * .8 * smoothstep(.35, .2, steep));
	float sea = 0.;
	for (int k = 0; k < 4; k++) {
		vec4 beside = texture2D(tGround, part + vec2(k < 2 ? 1.6 : -1.6, k % 2 == 0 ? 1.6 : -1.6) / uAcross);
		sea = max(sea, step(abs(surfaceIn(beside)), .0002) * smoothstep(0., .003, beside.a));
	}
	float beach = sea * smoothstep(.0028, .0012, h + middle * .0008) * step(-.0001, h) * smoothstep(.12, .05, steep);
	color = mix(color, sand, beach * .6);
	color = mix(color, wood, trees * (1. - beach));
	color = mix(vec3(dot(color, vec3(.3, .59, .11))), color, .8);
	float snow = smoothstep(1.5, -2.5, usual + broad * 2.5 + middle * 1.2) * smoothstep(.42, .2, steep - .06 * ridge) * (1. - trees * .55);
	color = mix(color, vec3(.40, .42, .455) * (1. + .12 * broad + .1 * middle), snow);

	vec3 bumpy = normalize(normal + vec3(fine, 0., layered(vAt + 31., 112, 2, grain)) * .22 * (1. - snow * .6));
	float facing = max(dot(bumpy, uSun), 0.) * (1. - .35 * trees * smoothstep(.1, -.3, middle + fine));
	vec3 ambient = mix(vec3(.26, .24, .19), skyAt(vec3(0., 1., 0.)) * vec3(1.5, 1.1, .8) + .14, .5 + .5 * normal.y) * light.g * clamp(.75 + .25 * ridge, .45, 1.15);
	color *= SUNLIGHT * facing * light.r + ambient * 1.1;

	float wet = smoothstep(0., .0004, depth);
	if (wet > 0.) {
		// A river takes the sea's colour over its last few km
		float inland = texture2D(tLake, (vAt / 8. + .5) / (uOuter / 8. + 1.)).b;
		float river = smoothstep(.02, 0., water.r), fresh = river * smoothstep(-.05, .5, inland);
		float level = surfaceIn(ground);
		float salt = (1. - fresh) * (level < .0002 ? 1. : river * smoothstep(.01, .002, level));
		wet *= 1. - water.g * fresh;
		vec3 shallow = mix(vec3(.05, .075, .06), vec3(.06, .21, .23), salt), deep = mix(vec3(.022, .055, .062), vec3(.012, .05, .10), salt);
		vec3 body = mix(shallow, deep, 1. - exp(-depth * mix(260., 22., salt)));
		body = mix(body, vec3(.75, .82, .88), smoothstep(-5., -11., usual));
		body *= SUNLIGHT * .3 * light.r + .5;
		vec3 ripple = normalize(vec3(layered(vAt, 120, 2, grain) * .05, 1., layered(vAt + 9., 96, 2, grain) * .05) * vec3(exp(-km * .1), 1., exp(-km * .1)));
		vec3 mirrored = reflect(way, ripple);
		mirrored.y = abs(mirrored.y);
		float shine = min(.02 + .98 * pow(1. - max(dot(-way, ripple), 0.), 5.), .6);
		body = mix(body, skyAt(mirrored), shine) + SUNLIGHT * .25 * pow(max(dot(mirrored, uSun), 0.), 180.) * light.r;
		color = mix(color, body, wet);
	}
	color = throughAir(color, cameraPosition, way, km);
	vec2 off = (vAt - .5 * uOuter) / (.5 * uOuter);
	color = mix(color, skyAt(normalize(vec3(way.x, .04, way.z))), smoothstep(uFade, .99, length(off)));
	if (length(off) > .995) discard;
	gl_FragColor = vec4(color, 1.);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}
`
