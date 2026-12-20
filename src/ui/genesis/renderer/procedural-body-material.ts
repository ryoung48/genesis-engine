import * as THREE from "three"
import type {
	AtmosphereProfile,
	OrbitBody,
} from "@/model/celestial/orbit-body/types"
import { HASH } from "@/model/shared/random/hash"
import { DEFERRED_SHADERS } from "@/ui/genesis/renderer/deferred-shaders"
import { buildRockyBodyLayers } from "@/ui/genesis/renderer/rocky-body"
import { buildTectonicPlanetLayers } from "@/ui/genesis/renderer/tectonic-planet"
import { tectonicBodyPlanetInput } from "@/ui/genesis/renderer/tectonic-planet/settings"
import type { TectonicBodyAttributes } from "@/ui/genesis/renderer/tectonic-planet/types"
import { loadBodyTexture } from "@/ui/genesis/solar-system/overlay/textures"

// Map bodies are usually a few hundred pixels across at most, so a 512 face
// (about 0.003 rad a texel) keeps them sharp at a quarter of the 1024 face's
// GPU memory: about 33 MB with mipmaps per tectonic body.
const MAP_TERRAIN_MAP_SIZE = 512
// Rocky moons are far more numerous (40+ in some systems) and smaller on
// screen, so they get 256 faces in half floats: about 4 MB each with mipmaps.
const MAP_ROCKY_MAP_SIZE = 256
const TECTONIC_SHADER_CLASSES: ReadonlySet<string> = new Set([
	"tectonic",
	"vesperian",
])

export interface ProceduralBodyMaterialInput {
	seed: number
	body: Pick<OrbitBody, "classification" | "diameterKm"> &
		TectonicBodyAttributes
	swatchHex: number
}

function hasThinAtmosphere(
	atmosphere: AtmosphereProfile | null | undefined,
): boolean {
	if (!atmosphere) return true
	if (atmosphere.type === "vacuum" || atmosphere.type === "trace") return true
	return atmosphere.subtype === "thin" || atmosphere.subtype === "very thin"
}

export function buildProceduralBodyMaterial(
	input: ProceduralBodyMaterialInput,
): THREE.MeshStandardMaterial {
	const classification = input.body.classification ?? ""
	if (
		!TECTONIC_SHADER_CLASSES.has(classification) &&
		classification !== "meltball"
	)
		return buildMappedBody(input)
	const material =
		classification !== "meltball"
			? buildTectonicBody(input)
			: buildMoltenBody(input)
	DEFERRED_SHADERS.mark({
		material,
		deferral: { kind: "stand-in", color: input.swatchHex, lit: true },
	})
	return material
}

function buildTectonicBody(
	input: ProceduralBodyMaterialInput,
): THREE.MeshStandardMaterial {
	const layers = buildTectonicPlanetLayers(
		tectonicBodyPlanetInput({
			seed: input.seed,
			swatchHex: input.swatchHex,
			body: input.body,
			terrainMapSize: MAP_TERRAIN_MAP_SIZE,
		}),
	)
	layers.clouds.dispose()
	layers.atmosphere.dispose()
	DEFERRED_SHADERS.markPrepare({
		material: layers.surface,
		prepare: layers.bake,
	})
	return layers.surface
}

function buildMoltenBody(
	input: ProceduralBodyMaterialInput,
): THREE.MeshStandardMaterial {
	const layers = buildRockyBodyLayers({
		style: "molten",
		seed: input.seed,
		hex: input.swatchHex,
		terrainMapSize: MAP_ROCKY_MAP_SIZE,
	})
	DEFERRED_SHADERS.markPrepare({
		material: layers.surface,
		prepare: layers.bake,
	})
	return layers.surface
}

const variantCounts = { giant: 20, ice: 10, rock: 10, dust: 10, cloud: 5 }

function surfaceKind({
	classification,
	atmosphere,
}: ProceduralBodyMaterialInput["body"]) {
	if (classification === "jovian") return "giant"
	if (classification === "rockball" || classification === "asteroid")
		return "rock"
	if (classification === "snowball") return "ice"
	if (
		classification === "panthalassic" ||
		classification === "telluric" ||
		!hasThinAtmosphere(atmosphere)
	)
		return "cloud"
	return "dust"
}

function buildMappedBody({
	body,
	seed,
	swatchHex,
}: ProceduralBodyMaterialInput): THREE.MeshStandardMaterial {
	const kind = surfaceKind(body)
	const channel = Math.round(body.diameterKm * 1000)
	const variant = Math.floor(
		HASH.unit({ seed, channel, salt: 0 }) * variantCounts[kind],
	)
	const map = loadBodyTexture(
		`${import.meta.env.BASE_URL}textures/celestial/generated/${kind}-${variant}.webp`,
	)
	map.wrapS = THREE.RepeatWrapping
	const color = new THREE.Color(swatchHex).lerp(
		new THREE.Color(0xffffff),
		kind === "giant" ? 0.32 : 0.62,
	)
	color.offsetHSL((HASH.unit({ seed, channel, salt: 1 }) - 0.5) * 0.08, 0, 0)
	const solid = kind !== "giant" && kind !== "cloud"
	return new THREE.MeshStandardMaterial({
		map,
		color,
		roughness: 1,
		bumpMap: solid ? map : null,
		bumpScale: kind === "ice" ? 0.0015 : 0.003,
	})
}
