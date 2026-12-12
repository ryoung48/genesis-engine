export const CRATER_LAYER_GLSL = `
struct CraterLayerInput {
	vec3 position;
	float scale;
	float presence;
	float depth;
};

float craterHash(vec3 p) {
	return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

vec3 craterHash3(vec3 p) {
	return vec3(
		craterHash(p),
		craterHash(p + vec3(19.1, 4.7, 31.3)),
		craterHash(p + vec3(43.7, 17.3, 9.2))
	);
}

float craterLayer(CraterLayerInput layer) {
	vec3 samplePoint = layer.position * layer.scale;
	vec3 baseCell = floor(samplePoint);
	float relief = 0.0;
	for (int x = -1; x <= 1; x++) {
		for (int y = -1; y <= 1; y++) {
			for (int z = -1; z <= 1; z++) {
				vec3 cell = baseCell + vec3(float(x), float(y), float(z));
				vec3 identity = cell + vec3(craterSeed * 0.13, craterSeed * 0.37, craterSeed * 0.19);
				if (craterHash(identity + vec3(7.0)) > layer.presence) continue;
				vec3 center = cell + craterHash3(identity);
				float radius = mix(0.15, 0.5, craterHash(identity + vec3(13.0)));
				vec3 displacement = samplePoint - center;
				float distanceFromCenter = length(displacement) / radius;
				float bowl = 1.0 - smoothstep(0.2, 0.85, distanceFromCenter);
				float rim = smoothstep(0.82, 0.96, distanceFromCenter)
					* (1.0 - smoothstep(1.0, 1.12, distanceFromCenter));
				relief += rim * 0.15 - bowl * layer.depth;
			}
		}
	}
	return relief;
}
`
