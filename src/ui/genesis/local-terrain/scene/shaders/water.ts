// Each piece of a river writes how far every point near it lies from its bank, and the nearest bank wins
export const WATER_VERTEX = `
attribute vec2 aFrom;
attribute vec2 aTo;
attribute vec2 aWidth;
uniform mat2 uToKm;
uniform vec2 uCenter;
uniform float uAcross;
uniform float uTexels;
varying vec2 vKm;
flat varying vec4 vEnds;
flat varying vec2 vHalf;
const float REACH = .24;
void main() {
	vec2 from = uToKm * (aFrom - uCenter), to = uToKm * (aTo - uCenter);
	vec2 along = to - from;
	along = length(along) > 1e-6 ? normalize(along) : vec2(1., 0.);
	vec2 aside = vec2(-along.y, along.x);
	float half_ = .5 * max(aWidth.x, aWidth.y) + REACH + 2. * length(uToKm[0]) * uAcross / uTexels;
	vec2 km = mix(from - along * half_, to + along * half_, position.x) + aside * half_ * position.y;
	vKm = km;
	vEnds = vec4(from, to);
	vHalf = .5 * aWidth;
	vec2 place = inverse(uToKm) * km / (.5 * uAcross);
	gl_Position = vec4(place, 0., 1.);
}
`

export const WATER_FRAGMENT = `
precision highp float;
uniform mat2 uToKm;
uniform float uAcross;
uniform float uTexels;
varying vec2 vKm;
flat varying vec4 vEnds;
flat varying vec2 vHalf;
void main() {
	vec2 way = vEnds.zw - vEnds.xy, off = vKm - vEnds.xy;
	float t = clamp(dot(off, way) / max(dot(way, way), 1e-12), 0., 1.);
	float half_ = mix(vHalf.x, vHalf.y, t);
	// A river thinner than a texel is drawn a texel wide, but fainter
	float least = .62 * length(uToKm[0]) * uAcross / uTexels;
	float gap = length(off - way * t) - max(half_, least);
	float strength = gap < least ? min(1., half_ / least) : 0.;
	gl_FragColor = vec4(gap, 1. - strength, 0., 1.);
}
`
