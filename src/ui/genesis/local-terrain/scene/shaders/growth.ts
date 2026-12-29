// What grows at a place, told from the world's own plants, rock and climate there. The ground's colours and the plants
// standing on it read the same answer
export const GROWTH_GLSL = `
uniform sampler2D tPlants;
uniform sampler2D tRock;
uniform sampler2D tClimate;
uniform float uOuter;
uniform float uCoverStride;
const float WARMTH = .7;
struct Site {
	vec4 plants, stone, climate;
	float warmest, usual, region, broad, middle, damp, ridge, steep;
};
Site siteAt(vec2 at, float h, float ridge, float steep, float bank, float grain) {
	Site s;
	vec2 part = (at / uCoverStride + .5) / (uOuter / uCoverStride + 1.);
	s.plants = texture2D(tPlants, part);
	s.stone = texture2D(tRock, part);
	s.climate = texture2D(tClimate, part);
	s.warmest = s.climate.x - 6. * h;
	s.usual = mix(s.climate.y, s.climate.x, WARMTH) - 6. * h;
	s.region = regional(at);
	s.broad = layered(at, 3, 5, grain);
	s.middle = layered(at, 14, 4, grain);
	// Greener beside a river and in hollows
	s.damp = smoothstep(.2, .02, bank) * smoothstep(60., 350., s.climate.z) + .35 * smoothstep(.1, -.5, ridge);
	s.ridge = ridge;
	s.steep = steep;
	return s;
}
vec3 fromSpace(Site s) { return pow(s.plants.rgb, vec3(1.6)) * .95; }
vec3 grassOf(Site s) {
	vec3 grass = mix(fromSpace(s) * 1.1, vec3(.098, .102, .042), .45);
	grass = mix(grass, vec3(.215, .165, .092), clamp((500. - s.climate.z - 260. * s.region - 420. * s.damp) / 600., 0., .75));
	return grass * (1. + .55 * s.region + .22 * s.broad + .16 * s.middle);
}
vec3 woodOf(Site s) { return mix(fromSpace(s) * .42, vec3(.030, .043, .020), .5); }
vec3 rockOf(Site s) { return mix(pow(s.stone.rgb, vec3(2.1)), vec3(.16, .15, .135), .35) * .62; }
// Where single woods are too small to see, their share of the ground is drawn instead
float woodsOf(Site s, float lost) {
	float cover = s.plants.a;
	float sheltered = .2 * smoothstep(.3, -.6, s.ridge) + .34 * s.damp;
	float trees = smoothstep(-.02 - .3 * lost, .16 + .3 * lost, cover + sheltered * step(.05, cover) - .5 - (s.region * .8 + s.broad * .6 + s.middle * .4 * smoothstep(.05, .5, cover)) + (cover - .5) * .55);
	return trees * smoothstep(7.5, 10.5, s.warmest + s.broad * 1.5) * smoothstep(.46, .3, s.steep);
}
float bareOf(Site s, float fine) {
	float held = .1 * smoothstep(.1, .6, s.plants.a);
	float bare = smoothstep(.17 + held, .33 + held, s.steep + s.broad * .05 + s.middle * .1 + fine * .06 - s.ridge * .015);
	bare = max(bare, smoothstep(5.5, 2., s.warmest + s.broad * 2.) * .85);
	return max(bare, smoothstep(230., 90., s.climate.z) * .8);
}
float snowOf(Site s) {
	return smoothstep(1.5, -2.5, s.usual + s.broad * 2.5 + s.middle * 1.2) * smoothstep(.42, .2, s.steep - .06 * s.ridge);
}
`
