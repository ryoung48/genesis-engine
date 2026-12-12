import * as THREE from "three"
import type { SharedRng } from "@/model/shared/random/rng"
import { RNG } from "@/model/shared/random/rng"
import { CUBE_BAKE } from "@/ui/genesis/renderer/cube-bake"
import type {
	RockyBakeMaterialInput,
	RockyTerrainUniforms,
	RockyTerrainUniformsInput,
} from "@/ui/genesis/renderer/rocky-body/types"
import { TECTONIC_NOISE_GLSL } from "@/ui/genesis/renderer/tectonic-planet/glsl"

export const ROCKY_VOLCANO_COUNT = 3
// About one young crater in eight holds a lava pond; the rest have crusted over.
const LAVA_CRATER_SHARE = 0.12

// Heights are in planet radii, so slopes come out at their real angle.
// Crater shapes follow Pike (1977) lunar morphometry: simple bowls are about
// 0.2 diameters deep with a rim 0.04 diameters high; past the transition
// (~15 km on the Moon, about 0.01 radii) complex craters are flat-floored, only
// ~0.07 diameters deep, with a central peak. Ejecta thickness falls off as the
// cube of distance from the rim (McGetchin et al. 1973). Each layer doubles
// the grid density at constant crater odds, giving a cumulative count that
// grows as diameter^-2, the lunar highland production slope.
const ROCKY_TERRAIN_GLSL = `
${TECTONIC_NOISE_GLSL}
uniform vec3 rbOffset;
uniform int rbCraterLayers;
uniform float rbCraterBaseScale;
uniform float rbErosion;
uniform vec3 rbDichotomyAxis;
uniform vec4 rbVolcanoes[${ROCKY_VOLCANO_COUNT}];
uniform float rbCraterOdds;
uniform vec3 rbCanyonNormal;
uniform vec3 rbCanyonAlong;

struct RbSurface {
	float height;
	float albedo;
	float dark;
	float ice;
};

void rbCraters(inout RbSurface s, vec3 p, float scale, float erosion, float flood) {
	vec3 q = p * scale;
	vec3 base = floor(q);
	for (int x = -1; x <= 1; x++) {
		for (int y = -1; y <= 1; y++) {
			for (int z = -1; z <= 1; z++) {
				vec3 cell = base + vec3(float(x), float(y), float(z));
				vec3 id = cell + rbOffset + vec3(scale * 1.37);
				vec3 roll = tpHash3(id);
				if (roll.x > rbCraterOdds) continue;
				vec3 center = cell + tpHash3(id + vec3(17.0));
				if (abs(length(center) - scale) > 0.5) continue;
				vec3 centerOnSphere = normalize(center) * scale;
				float radiusCells = mix(0.18, 0.42, roll.y);
				vec3 offset = q - centerOnSphere;
				float d = length(offset) / radiusCells;
				if (d > 4.0) continue;
				float radius = radiusCells / scale;
				float age = roll.z;
				float survives = 1.0 - flood * step(0.3, age);
				float worn = clamp(age * erosion, 0.0, 0.92);
				float complexity = smoothstep(0.008, 0.03, radius);
				float depth = 2.0 * radius * mix(0.2, 0.07, complexity) * (1.0 - worn);
				float rim = 2.0 * radius * mix(0.04, 0.025, complexity) * (1.0 - worn * 0.85);
				float relief;
				if (d < 1.0) {
					float shape = mix(d * d, smoothstep(0.35, 1.0, d), complexity);
					relief = -depth + (depth + rim) * shape
						+ complexity * depth * 0.45 * exp(-pow(d / 0.16, 2.0));
				} else {
					relief = rim * pow(d, -3.0) * (1.0 - smoothstep(2.5, 4.0, d));
				}
				s.height += relief * survives;
				float fresh = 1.0 - smoothstep(0.0, 0.12, age);
#ifdef RB_MOLTEN
				float molten = step(tpHash3(id + vec3(5.0)).x, ${LAVA_CRATER_SHARE.toFixed(2)}) * step(age, 0.7) * survives;
				float pool = 1.0 - smoothstep(0.55, 0.75, d);
				s.ice = max(s.ice, pool * molten * (0.75 + 0.25 * tpNoise(offset * 40.0 + id)));
				s.dark = max(s.dark, (1.0 - smoothstep(0.7, 1.8, d)) * molten * 0.7);
#endif
#ifdef RB_MARS
				s.dark += 0.35 * (1.0 - smoothstep(0.4, 0.8, d)) * (1.0 - worn) * survives;
#else
				float rays = smoothstep(0.35, 0.75, tpNoise(normalize(offset) * 4.0 + id));
				float ejecta = d < 1.0 ? 0.6 : rays * pow(d, -1.2) * (1.0 - smoothstep(3.0, 4.0, d));
				s.albedo += fresh * 0.45 * ejecta * survives;
#endif
			}
		}
	}
}

RbSurface rbTerrain(vec3 p) {
	RbSurface s = RbSurface(0.0, 1.0, 0.0, 0.0);
	vec3 o = rbOffset;
	vec3 warp = vec3(tpFbm(p * 1.6 + o, 3), tpFbm(p * 1.6 + o + vec3(9.1), 3), tpFbm(p * 1.6 + o + vec3(21.7), 3));
	vec3 warped = p + warp * 0.35;
	float flood = 0.0;
	float lavaField = 0.0;
	float lavaCracks = 0.0;
#if defined(RB_MARS)
	float highlands = smoothstep(-0.2, 0.2, dot(p, rbDichotomyAxis) + tpFbm(warped * 1.5 + o, 4) * 0.4);
	s.height += (highlands - 0.5) * 0.003 + tpFbm(warped * 3.0 + o, 5) * 0.0015;
	flood = (1.0 - highlands) * 0.85;
	for (int i = 0; i < ${ROCKY_VOLCANO_COUNT}; i++) {
		vec4 volcano = rbVolcanoes[i];
		float spread = acos(clamp(dot(p, normalize(volcano.xyz)), -1.0, 1.0)) / volcano.w;
		float shield = pow(max(1.0 - spread * spread, 0.0), 1.5);
		float caldera = 1.0 - smoothstep(0.03, 0.06, spread);
		s.height += volcano.w * 0.05 * (shield - caldera * 0.06);
		flood = max(flood, shield);
	}
	float across = dot(p, rbCanyonNormal) + tpFbm(warped * 9.0 + o, 3) * 0.012;
	float along = atan(dot(p, cross(rbCanyonNormal, rbCanyonAlong)), dot(p, rbCanyonAlong));
	float reach = smoothstep(-0.75, -0.5, along) * (1.0 - smoothstep(0.35, 0.6, along));
	s.height -= 0.002 * exp(-pow(across / 0.018, 2.0)) * reach;
	s.dark = smoothstep(-0.02, 0.1, tpFbm(warped * 1.8 + o + vec3(5.3), 5)) * 0.9 * (0.5 + 0.5 * highlands);
	s.albedo = 1.0 + tpFbm(p * 14.0 + o, 4) * 0.12;
	float cap = abs(p.y) + tpFbm(p * 5.0 + o, 4) * 0.05 + (p.y > 0.0 ? 0.02 : 0.0);
	s.ice = smoothstep(0.88, 0.93, cap);
#elif defined(RB_MOLTEN)
	s.height += tpFbm(warped * 2.5 + o, 5) * 0.003
		+ tpFbm(p * 40.0 + o + vec3(23.0), 4) * 0.0005;
	s.albedo = 1.0 + tpFbm(p * 12.0 + o, 4) * 0.3;
	float trunk = tpFbm(warped * 1.2 + o + vec3(61.0), 5);
	float branch = tpFbm(warped * 3.5 + o + vec3(83.0), 4);
	lavaCracks = max(
		1.0 - smoothstep(0.0, 0.025, abs(trunk)),
		(1.0 - smoothstep(0.0, 0.015, abs(branch))) * smoothstep(0.1, 0.35, tpNoise(p * 3.0 + o)) * 0.75
	) * (0.6 + 0.4 * tpFbm(p * 30.0 + o + vec3(29.0), 3));
	s.height -= lavaCracks * 0.0006;
	lavaField = tpFbm(warped * 1.3 + o + vec3(13.0), 5)
		+ tpFbm(warped * 7.0 + o + vec3(41.0), 5) * 0.25
		+ tpFbm(p * 24.0 + o + vec3(17.0), 3) * 0.08;
#elif defined(RB_ICY)
	float young = smoothstep(-0.15, 0.1, tpFbm(warped * 1.4 + o + vec3(8.7), 4));
	s.height += tpFbm(warped * 3.0 + o, 4) * 0.0008;
	flood = young;
	float broadBand = tpFbm(warped * 2.2 + o + vec3(51.0), 4);
	float fineBand = tpFbm(warped * 5.0 + o + vec3(77.0), 3);
	float fineReach = smoothstep(-0.1, 0.2, tpNoise(p * 2.5 + o));
	float lineae = max(
		1.0 - smoothstep(0.0, 0.035, abs(broadBand)),
		(1.0 - smoothstep(0.0, 0.02, abs(fineBand))) * fineReach * 0.7
	);
	s.height += 0.0006 * ((1.0 - smoothstep(0.0, 0.05, abs(broadBand)))
		- 0.7 * (1.0 - smoothstep(0.0, 0.012, abs(broadBand))));
	float fractures = smoothstep(0.78, 0.95, tpRidged(warped * 9.0 + o, 4));
	float chaos = smoothstep(0.32, 0.45, tpFbm(warped * 2.2 + o + vec3(31.0), 4)) * young;
	s.height += chaos * tpFbm(p * 40.0 + o, 3) * 0.0012;
	s.dark = max(max(lineae * 0.85, fractures * 0.3) * young, max(chaos * 0.7, (1.0 - young) * 0.55));
	s.albedo = 1.0 + tpFbm(p * 16.0 + o, 4) * 0.08;
#else
	float maria = smoothstep(0.08, 0.28, -tpFbm(warped * 1.3 + o + vec3(3.1), 5));
	s.height += tpFbm(warped * 2.5 + o, 5) * 0.004 * (1.0 - maria) - 0.002 * maria;
	flood = maria;
	s.dark = maria;
	s.albedo = 1.0 + tpFbm(p * 12.0 + o, 4) * 0.14;
#endif
	for (int i = 0; i < rbCraterLayers; i++) {
		float scale = rbCraterBaseScale * exp2(float(i));
		rbCraters(s, p, scale, rbErosion * (1.0 + float(i) * 0.08), flood);
	}
	s.height += tpFbm(p * 90.0 + o, 3) * 0.0003;
#ifdef RB_MOLTEN
	float lava = smoothstep(0.24, 0.3, lavaField);
	float core = smoothstep(0.3, 0.55, lavaField);
	float flicker = 0.8 + 0.3 * tpFbm(p * 18.0 + o + vec3(9.0), 4);
	s.ice = clamp(max(max(lava * (0.45 + 0.55 * core) * flicker, s.ice), lavaCracks * 0.4), 0.0, 1.0);
	s.dark = max(s.dark, smoothstep(0.04, 0.22, lavaField) * 0.7);
	s.height = mix(s.height, -0.0015, lava);
#endif
	s.dark = clamp(s.dark, 0.0, 1.0);
	return s;
}
`

const BAKE_FRAGMENT = `
${ROCKY_TERRAIN_GLSL}
${CUBE_BAKE.directionGlsl}

void main() {
	RbSurface s = rbTerrain(bakeDirection());
	gl_FragColor = vec4(s.height, s.albedo, s.dark, s.ice);
}
`

function unitVector(rng: SharedRng): THREE.Vector3 {
	const z = rng.uniform(-1, 1)
	const angle = rng.uniform(0, Math.PI * 2)
	const ring = Math.sqrt(1 - z * z)
	return new THREE.Vector3(ring * Math.cos(angle), z, ring * Math.sin(angle))
}

export function buildRockyTerrainUniforms(
	input: RockyTerrainUniformsInput,
): RockyTerrainUniforms {
	const rng = RNG.createStringRng({ seed: `rocky-body:${input.seed}` })
	const offset = new THREE.Vector3(
		rng.uniform(-40, 40),
		rng.uniform(-40, 40),
		rng.uniform(-40, 40),
	)
	const dichotomy = unitVector(rng)
	dichotomy.y = -Math.abs(dichotomy.y) - 0.4
	const volcanoes = Array.from({ length: ROCKY_VOLCANO_COUNT }, () => {
		const center = unitVector(rng)
		center.y *= 0.5
		return new THREE.Vector4(
			center.x,
			center.y,
			center.z,
			rng.uniform(0.06, 0.12),
		)
	})
	const canyonAlong = unitVector(rng)
	canyonAlong.y *= 0.3
	canyonAlong.normalize()
	const canyonNormal = canyonAlong
		.clone()
		.cross(new THREE.Vector3(0, 1, 0).cross(canyonAlong))
		.normalize()
		.applyAxisAngle(canyonAlong, rng.uniform(-0.3, 0.3))
	return {
		rbOffset: { value: offset },
		rbCraterOdds: { value: input.config.craterOdds },
		rbCraterLayers: { value: input.config.craterLayers },
		rbCraterBaseScale: { value: input.config.craterBaseScale },
		rbErosion: { value: input.config.erosion },
		rbDichotomyAxis: { value: dichotomy.normalize() },
		rbVolcanoes: { value: volcanoes },
		rbCanyonNormal: { value: canyonNormal },
		rbCanyonAlong: { value: canyonAlong },
	}
}

export function rockyBakeMaterial(
	input: RockyBakeMaterialInput,
): THREE.ShaderMaterial {
	const { config, ...uniforms } = input
	return CUBE_BAKE.material({
		uniforms,
		defines: config.define ? { [config.define]: "" } : {},
		fragmentShader: BAKE_FRAGMENT,
	})
}
