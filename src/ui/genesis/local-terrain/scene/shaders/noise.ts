// Noise laid on the world's own lattice. The cell a point falls in is counted in whole numbers from the corner of the
// cube face, so the same place gets the same noise whichever area it is drawn in
export const NOISE_GLSL = `
uniform ivec2 uCorner;
const mat2 TURN = mat2(2., -1., 1., 2.);
ivec2 turned(ivec2 c) { return ivec2(2 * c.x + c.y, 2 * c.y - c.x); }
uint hashed(uvec2 p) {
	p *= uvec2(1597334673u, 3812015801u);
	uint h = (p.x ^ p.y) * 1597334673u;
	h ^= h >> 15; h *= 2246822519u; h ^= h >> 13;
	return h;
}
vec2 random2(ivec2 cell) {
	uint a = hashed(uvec2(cell));
	uint b = a * 3266489917u;
	b ^= b >> 14;
	return vec2(a >> 8, b >> 8) / 16777216.;
}
// Slopes at the corners of each cell rather than heights, or woods and hills would line up with the lattice
float slopeAt(ivec2 cell, vec2 off) {
	float angle = random2(cell).x * 6.2832;
	return cos(angle) * off.x + sin(angle) * off.y;
}
float slopeNoise(vec2 p, ivec2 corner) {
	vec2 whole = floor(p), f = p - whole;
	vec2 ease = f * f * f * (f * (f * 6. - 15.) + 10.);
	ivec2 c = ivec2(whole) + corner;
	return 1.7 * mix(
		mix(slopeAt(c, f), slopeAt(c + ivec2(1, 0), f - vec2(1., 0.)), ease.x),
		mix(slopeAt(c + ivec2(0, 1), f - vec2(0., 1.)), slopeAt(c + ivec2(1, 1), f - vec2(1., 1.)), ease.x), ease.y);
}
// Eighths of a wave for each lattice point, which the corner is a whole multiple of
// Waves finer than the grain, the lattice points one pixel covers, are left out before they turn to speckle
float layered(vec2 at, int eighths, int layers, float grain) {
	vec2 p = at * float(eighths) / 8.;
	ivec2 corner = (uCorner / 8) * eighths;
	float sum = 0., strength = .5, waves = grain * float(eighths) / 8.;
	for (int k = 0; k < layers; k++) {
		float share = 1. - smoothstep(.3, .8, waves);
		if (share <= 0.) break;
		sum += share * strength * slopeNoise(p, corner + ivec2(k * 7919));
		waves *= 2.236;
		p = TURN * p;
		corner = turned(corner);
		strength *= .45;
	}
	return sum;
}
// A few metres either way, so a brook doesn't run dead straight between the points of its course
vec2 swayed(vec2 at) { return .07 * vec2(layered(at, 24, 3, 0.), layered(at + 53., 24, 3, 0.)); }
// Waves of about 0.4 m and shorter, counted from the middle of a level so that they keep their fineness
float close(vec2 off, vec2 center, int layers, float grain) {
	vec2 whole = floor(center);
	vec2 p = (off + center - whole) * 512.;
	ivec2 corner = (uCorner + ivec2(whole)) * 512;
	float sum = 0., strength = .5, waves = grain * 512.;
	for (int k = 0; k < layers; k++) {
		float share = 1. - smoothstep(.3, .8, waves);
		if (share <= 0.) break;
		sum += share * strength * slopeNoise(p, corner + ivec2(k * 7919));
		waves *= 2.236;
		p = TURN * p;
		corner = turned(corner);
		strength *= .6;
	}
	return sum;
}
// Waves of about 13 km and shorter
float regional(vec2 at) {
	vec2 p = (at + vec2(uCorner & 63)) / 64.;
	ivec2 corner = uCorner >> 6;
	return .55 * slopeNoise(p, corner + 5) + .3 * slopeNoise(TURN * p, turned(corner) + 71) + .2 * slopeNoise(TURN * TURN * p, turned(turned(corner)) + 137);
}
`
