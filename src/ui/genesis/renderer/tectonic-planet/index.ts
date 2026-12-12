import type * as THREE from "three"
import { buildAtmosphereMaterial } from "@/ui/genesis/renderer/atmosphere-material"
import { CUBE_BAKE } from "@/ui/genesis/renderer/cube-bake"
import { buildTectonicAtmosphere } from "@/ui/genesis/renderer/tectonic-planet/atmosphere"
import { buildTectonicCloudMaterial } from "@/ui/genesis/renderer/tectonic-planet/cloud-material"
import { buildTectonicPalette } from "@/ui/genesis/renderer/tectonic-planet/palette"
import { buildTectonicSurfaceMaterial } from "@/ui/genesis/renderer/tectonic-planet/surface-material"
import { buildTectonicTerrainUniforms } from "@/ui/genesis/renderer/tectonic-planet/terrain"
import { bakeTectonicTerrain } from "@/ui/genesis/renderer/tectonic-planet/terrain-bake"
import type {
	TectonicPlanetInput,
	TectonicPlanetLayers,
} from "@/ui/genesis/renderer/tectonic-planet/types"

const ATMOSPHERE_LIMB_CONCENTRATION = 1.2

export function buildTectonicPlanetLayers(
	input: TectonicPlanetInput,
): TectonicPlanetLayers {
	const palette = buildTectonicPalette(input)
	const terrainUniforms = buildTectonicTerrainUniforms({
		palette,
		terrain: input.terrain,
	})
	const terrainMap = CUBE_BAKE.createTarget({
		faceSize: input.terrainMapSize,
		precision: "float",
	})
	const air = buildTectonicAtmosphere({
		palette,
		settings: input.terrain,
	})
	const climateUniforms = {
		tpTideLock: { value: input.rotation === "tide-locked" ? 1 : 0 },
		tpSubstellar: { value: input.substellar.clone().normalize() },
	}
	const surface = buildTectonicSurfaceMaterial({
		palette,
		atmosphere: air,
		terrainUniforms,
		climateUniforms,
		terrainMap: terrainMap.texture,
		terrainTexel: 2 / input.terrainMapSize,
		cloudsInSurface: input.cloudsInSurface,
	})
	surface.addEventListener("dispose", () => terrainMap.dispose())
	const clouds = buildTectonicCloudMaterial({
		palette,
		atmosphere: air,
		climateUniforms,
	})
	const atmosphere = buildAtmosphereMaterial({
		color: palette.sky,
		strength: air.rimStrength,
		limbConcentration: ATMOSPHERE_LIMB_CONCENTRATION,
	})
	return {
		surface,
		clouds,
		atmosphere,
		bake: (renderer: THREE.WebGLRenderer) =>
			bakeTectonicTerrain({
				renderer,
				terrainUniforms,
				hydrosphere: input.terrain.hydrosphere,
				terrainMap,
			}),
		setSunDirection(worldDirection: THREE.Vector3): void {
			atmosphere.uniforms.sunDirection!.value.copy(worldDirection)
		},
		dispose(): void {
			surface.dispose()
			clouds.dispose()
			atmosphere.dispose()
		},
	}
}
