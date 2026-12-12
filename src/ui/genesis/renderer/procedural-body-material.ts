import type * as THREE from "three"
import type {
	AtmosphereProfile,
	OrbitBody,
} from "@/model/celestial/orbit-body/types"
import {
	buildCloudBandMaterial,
	swatchCloudBandPalette,
} from "@/ui/genesis/renderer/cloud-band-material"
import { DEFERRED_SHADERS } from "@/ui/genesis/renderer/deferred-shaders"
import { buildRockyBodyLayers } from "@/ui/genesis/renderer/rocky-body"
import type { RockyBodyStyle } from "@/ui/genesis/renderer/rocky-body/types"
import { buildTectonicPlanetLayers } from "@/ui/genesis/renderer/tectonic-planet"
import { tectonicBodyPlanetInput } from "@/ui/genesis/renderer/tectonic-planet/settings"
import type { TectonicBodyAttributes } from "@/ui/genesis/renderer/tectonic-planet/types"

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
	body: Pick<OrbitBody, "classification"> & TectonicBodyAttributes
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
	const material = TECTONIC_SHADER_CLASSES.has(input.body.classification ?? "")
		? buildTectonicBody(input)
		: selectProceduralBodyMaterial(input)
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

function selectProceduralBodyMaterial(
	input: ProceduralBodyMaterialInput,
): THREE.MeshStandardMaterial {
	const { seed, swatchHex } = input
	const { classification, atmosphere } = input.body
	const cloudy = (style: "cloudy" | "banded" | "venusian") =>
		buildCloudBandMaterial({
			seed,
			style,
			palette: swatchCloudBandPalette({ hex: swatchHex }),
		})
	const cratered = (style: RockyBodyStyle) => {
		const layers = buildRockyBodyLayers({
			style,
			seed,
			hex: swatchHex,
			terrainMapSize: MAP_ROCKY_MAP_SIZE,
		})
		DEFERRED_SHADERS.markPrepare({
			material: layers.surface,
			prepare: layers.bake,
		})
		return layers.surface
	}

	// Panthalassic is always a full ocean world regardless of atmosphere, so
	// it always keeps the cloudy look -- helian is not (a thin/trace/vacuum
	// atmosphere reads as a bare rock, same as any other classification), so
	// it falls through to the shared atmosphere check below instead.
	if (classification === "panthalassic") return cloudy("cloudy")
	if (classification === "jovian") return cloudy("banded")
	if (classification === "telluric") return cloudy("venusian")
	if (classification === "meltball") return cratered("molten")
	if (classification === "rockball") return cratered("cratered")
	if (classification === "snowball" && hasThinAtmosphere(atmosphere))
		return cratered("icy")
	return hasThinAtmosphere(atmosphere) ? cratered("martian") : cloudy("cloudy")
}
