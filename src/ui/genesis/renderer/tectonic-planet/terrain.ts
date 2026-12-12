import { CRATER_LAYER_GLSL } from "@/ui/genesis/renderer/crater-layer-glsl"
import { TECTONIC_NOISE_GLSL } from "@/ui/genesis/renderer/tectonic-planet/glsl"
import type {
	TectonicTerrainUniforms,
	TectonicTerrainUniformsInput,
} from "@/ui/genesis/renderer/tectonic-planet/types"

// Distinct plates on the sphere per unit of squared plate scale, counted from
// 512x256 plate-id bakes over three seeds: 21-23 plates at scale 1 and
// 736-759 at scale 6 (no size variety).
const PLATES_PER_SCALE_SQUARED = 20

export const TECTONIC_TERRAIN_GLSL = `
uniform vec3 tpSeedOffset;
uniform float tpSeaLevel;
uniform float tpContinentalShare;
uniform float tpConcentration;
uniform float tpSizeVariety;
uniform float tpPlateScale;
uniform vec3 tpPole;
uniform float tpRuggedness;
uniform float tpCraterAmount;
uniform float craterSeed;
${TECTONIC_NOISE_GLSL}
${CRATER_LAYER_GLSL}

float tpContinental(vec3 id, vec3 center) {
	float landIsMinority = step(tpContinentalShare, 0.5);
	float minorityShare = min(tpContinentalShare, 1.0 - tpContinentalShare);
	float cap = dot(normalize(center), tpPole) * 0.5 + 0.5;
	float score = mix(tpHash(id + tpSeedOffset + vec3(3.3)), cap, tpConcentration);
	float minority = step(1.0 - minorityShare, score);
	return mix(1.0 - minority, minority, landIsMinority);
}

struct TpPlates {
	float edge;
	vec3 id1;
	vec3 id2;
	vec3 c1;
	vec3 c2;
};

TpPlates tpPlates(vec3 p) {
	vec3 base = floor(p);
	float f1 = 1e3;
	float f2 = 1e3;
	TpPlates plates;
	for (int x = -1; x <= 1; x++) {
		for (int y = -1; y <= 1; y++) {
			for (int z = -1; z <= 1; z++) {
				vec3 cell = base + vec3(float(x), float(y), float(z));
				vec3 center = cell + 0.1 + 0.8 * tpHash3(cell + tpSeedOffset);
				float weight = (tpHash(cell + tpSeedOffset + vec3(5.5)) - 0.5) * tpSizeVariety * 0.9;
				float d = length(p - center) - weight;
				if (d < f1) {
					f2 = f1;
					plates.id2 = plates.id1;
					plates.c2 = plates.c1;
					f1 = d;
					plates.id1 = cell;
					plates.c1 = center;
				} else if (d < f2) {
					f2 = d;
					plates.id2 = cell;
					plates.c2 = center;
				}
			}
		}
	}
	plates.edge = 0.5 * (f2 - f1);
	return plates;
}

struct TpTerrain {
	float height;
	float uplift;
	float rift;
	float arc;
	float detail;
};

TpTerrain tpTerrain(vec3 p) {
	vec3 o = tpSeedOffset;
	vec3 warp = vec3(
		tpFbm(p * 2.1 + o, 4),
		tpFbm(p * 2.1 + o + vec3(13.7), 4),
		tpFbm(p * 2.1 + o + vec3(27.1), 4)
	);
	vec3 platePoint = (p + warp * 0.3) * tpPlateScale;
	TpPlates plates = tpPlates(platePoint);
	float edge = plates.edge / tpPlateScale;
	float continental1 = tpContinental(plates.id1, plates.c1);
	float continental2 = tpContinental(plates.id2, plates.c2);
	vec3 drift1 = tpHash3(plates.id1 + o + vec3(9.1)) * 2.0 - 1.0;
	vec3 drift2 = tpHash3(plates.id2 + o + vec3(9.1)) * 2.0 - 1.0;
	vec3 across = normalize(plates.c2 - plates.c1);
	float convergence = clamp(0.5 * (dot(drift1, across) - dot(drift2, across)), -1.0, 1.0);
	float plateLift1 = mix(-0.6, 0.4, continental1) + (tpHash(plates.id1 + o) - 0.5) * 0.18;
	float plateLift2 = mix(-0.6, 0.4, continental2) + (tpHash(plates.id2 + o) - 0.5) * 0.18;
	float base = mix(0.5 * (plateLift1 + plateLift2), plateLift1, smoothstep(0.0, 0.09, edge));

	float continents = tpFbm(p * 1.7 + o + vec3(5.2), 7);
	float ridges = tpRidged(p * 6.5 + warp * 0.6 + o, 6);
	float boundary = 1.0 - smoothstep(0.0, 0.07, edge);
	float inlandBelt = smoothstep(0.0, 0.03, edge) * (1.0 - smoothstep(0.05, 0.14, edge));
	float arcBand = exp(-pow((edge - 0.035) / 0.018, 2.0));
	float squeeze = max(convergence, 0.0);
	float pull = max(-convergence, 0.0);

	float collision = continental1 * continental2 * squeeze * boundary * (0.55 + 0.9 * ridges);
	float subductionRange = continental1 * (1.0 - continental2) * squeeze * inlandBelt * (0.45 + 0.8 * ridges);
	float trench = (1.0 - continental1) * continental2 * squeeze * boundary * 0.55;
	float overriding = step(0.5, tpHash(plates.id1 + plates.id2 + o));
	float arc = (1.0 - continental1) * (1.0 - continental2) * squeeze * arcBand * overriding
		* smoothstep(0.35, 0.75, tpRidged(p * 18.0 + o, 3)) * 1.1;
	float rift = continental1 * continental2 * pull * boundary * 0.55;
	float midOceanRidge = (1.0 - continental1) * (1.0 - continental2) * pull * boundary * (0.18 + 0.12 * ridges);

	TpTerrain terrain;
	terrain.uplift = collision + subductionRange;
	terrain.rift = rift;
	terrain.arc = arc;
	float macro = base + continents * 0.62 + terrain.uplift + arc + midOceanRidge - trench - rift
		+ ridges * terrain.uplift * 0.4;
	float shoreBand = 1.0 - smoothstep(0.0, 0.35, abs(macro - tpSeaLevel));
	macro += tpFbm(p * 9.0 + warp * 1.5 + o + vec3(61.0), 6) * 0.22 * shoreBand;
	float landness = smoothstep(-0.15, 0.2, macro - tpSeaLevel);
	float rugged = clamp(0.7 + terrain.uplift * 1.2 + tpFbm(p * 2.3 + o + vec3(83.0), 3) * 0.9, 0.15, 1.4)
		* tpRuggedness;
	float eroded = tpErodedFbm(p * 7.0 + warp * 0.8 + o + vec3(29.0), 8);
	float craters = (craterLayer(CraterLayerInput(p, 5.0, 0.22, 0.55))
		+ craterLayer(CraterLayerInput(p, 12.0, 0.25, 0.4)) * 0.6) * tpCraterAmount;
	terrain.detail = eroded * rugged;
	terrain.height = macro + eroded * mix(0.06, 0.34 * rugged, landness)
		+ craters * 0.24 * (0.3 + 0.7 * landness);
	return terrain;
}
`

export function buildTectonicTerrainUniforms(
	input: TectonicTerrainUniformsInput,
): TectonicTerrainUniforms {
	const { palette, terrain } = input
	return {
		tpSeedOffset: { value: palette.seedOffset },
		tpSeaLevel: { value: 0 },
		tpContinentalShare: { value: 1 - terrain.hydrosphere },
		tpConcentration: { value: terrain.concentration },
		tpSizeVariety: { value: terrain.sizeVariety },
		tpPlateScale: {
			value: Math.sqrt(terrain.plates / PLATES_PER_SCALE_SQUARED),
		},
		tpPole: { value: palette.pole },
		tpRuggedness: { value: terrain.ruggedness },
		tpCraterAmount: { value: terrain.craters },
		craterSeed: { value: palette.craterSeed },
	}
}
