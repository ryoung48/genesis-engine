export const CLOUD_SHAPE_GLSL = `
struct CloudSwirl {
	vec3 point;
	float density;
	float eye;
};

void cloudSwirl(inout CloudSwirl swirl, vec3 axis, float strength, float radius) {
	float d = acos(clamp(dot(swirl.point, axis), -1.0, 1.0));
	float falloff = exp(-d / radius * 2.2);
	swirl.point = tpRotateAround(swirl.point, axis, strength * 4.5 * falloff);
	swirl.density += falloff * abs(strength) * 0.55;
	swirl.eye += exp(-pow(d / (radius * 0.07), 2.0)) * abs(strength);
}

float cloudBody(vec3 swirled, vec3 offset, float scale, int octaves) {
	vec3 q = vec3(swirled.x, swirled.y * 2.4, swirled.z) * 2.2 * scale + offset;
	vec3 warp = vec3(
		tpFbm(q + vec3(1.7, 9.2, 3.1), 4),
		tpFbm(q + vec3(8.3, 2.8, 5.6), 4),
		tpFbm(q + vec3(4.4, 6.1, 7.9), 4)
	);
	return tpFbm(q * 1.3 + warp * 1.6, octaves);
}

float cloudWisps(vec3 swirled, vec3 offset, float scale) {
	return tpFbm(swirled * 26.0 * scale + offset * 1.7, 5);
}
`
