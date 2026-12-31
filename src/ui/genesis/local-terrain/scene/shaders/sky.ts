export const SKY_GLSL = `
uniform vec3 uSun;
const vec3 SUNLIGHT = vec3(3.1, 2.8, 2.35);
vec3 skyAt(vec3 way) {
	float up = max(way.y, 0.);
	float toSun = max(dot(way, uSun), 0.);
	vec3 color = mix(vec3(.60, .74, .92), vec3(.11, .25, .56), 1. - exp(-up * 3.6));
	return color + vec3(1., .82, .6) * (.12 * pow(toSun, 8.) + .3 * pow(toSun, 64.));
}
// Air between the eye and a point: blue in the shade of distance, thinner with height
vec3 throughAir(vec3 color, vec3 eye, vec3 way, float km) {
	float rise = way.y * km;
	float low = exp(-max(min(eye.y, eye.y + rise), 0.) * .42), high = exp(-max(eye.y, eye.y + rise) * .42);
	float thickness = abs(rise) < .05 ? low : (low - high) / (.42 * abs(rise));
	vec3 kept = exp(-km * .0085 * thickness * vec3(.7, 1., 1.6));
	return color * kept + skyAt(normalize(vec3(way.x, .04, way.z))) * (1. - kept);
}
`

export const SKY_VERTEX = `
varying vec3 vWay;
void main() {
	vWay = position;
	gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.);
}
`

export const SKY_FRAGMENT = `
precision highp float;
varying vec3 vWay;
${SKY_GLSL}
void main() {
	vec3 way = normalize(vWay);
	gl_FragColor = vec4(skyAt(normalize(vec3(way.x, max(way.y, .04), way.z))), 1.);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}
`
