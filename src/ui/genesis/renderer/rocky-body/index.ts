import * as THREE from "three"
import { CUBE_BAKE } from "@/ui/genesis/renderer/cube-bake"
import { buildRockySurfaceMaterial } from "@/ui/genesis/renderer/rocky-body/surface-material"
import {
	buildRockyTerrainUniforms,
	rockyBakeMaterial,
} from "@/ui/genesis/renderer/rocky-body/terrain"
import type {
	RockyBodyInput,
	RockyBodyLayers,
	RockyBodyStyle,
	RockyBodyStyleConfig,
} from "@/ui/genesis/renderer/rocky-body/types"

// Lunar maria reflect about 0.07 against 0.12 for the highlands, a bluer grey;
// Mars's dark regions (Syrtis Major, Acidalia) reflect about 0.1 against 0.25
// for the bright dust. Mars erodes craters far harder than the airless Moon,
// so its craters are shallower and its small ones fade fastest. Icy moons are
// young and few-cratered (Europa's surface is ~60 Myr old), and warm ice
// relaxes what craters they have; their reddish-brown lineae and the darker
// old terrain of Ganymede and Callisto set the dark tint. Lava worlds keep a
// cratered crust like the Moon's, with lava ponding in some crater floors.
const STYLE_CONFIG: Record<RockyBodyStyle, RockyBodyStyleConfig> = {
	cratered: {
		define: "",
		craterLayers: 6,
		craterOdds: 0.35,
		craterBaseScale: 2.5,
		erosion: 0.55,
		darkTint: new THREE.Color(0.48, 0.5, 0.55),
	},
	martian: {
		define: "RB_MARS",
		craterLayers: 5,
		craterOdds: 0.35,
		craterBaseScale: 3,
		erosion: 0.95,
		darkTint: new THREE.Color(0.36, 0.3, 0.28),
	},
	molten: {
		define: "RB_MOLTEN",
		craterLayers: 6,
		craterOdds: 0.35,
		craterBaseScale: 2.5,
		erosion: 0.55,
		darkTint: new THREE.Color(1, 1, 1),
	},
	icy: {
		define: "RB_ICY",
		craterLayers: 5,
		craterOdds: 0.1,
		craterBaseScale: 3,
		erosion: 1,
		darkTint: new THREE.Color(0.62, 0.48, 0.38),
	},
}

export function buildRockyBodyLayers(input: RockyBodyInput): RockyBodyLayers {
	const config = STYLE_CONFIG[input.style]
	const terrainUniforms = buildRockyTerrainUniforms({ ...input, config })
	// Rocky relief spans about +-0.01 radii, where half floats still resolve
	// steps of ~0.00001, far below one texel's slope.
	const terrainMap = CUBE_BAKE.createTarget({
		faceSize: input.terrainMapSize,
		precision: "half",
	})
	const surface = buildRockySurfaceMaterial({
		hex: input.hex,
		define: config.define,
		darkTint: config.darkTint,
		terrainMap: terrainMap.texture,
		terrainTexel: 2 / input.terrainMapSize,
	})
	surface.addEventListener("dispose", () => terrainMap.dispose())
	return {
		surface,
		bake: (renderer: THREE.WebGLRenderer) =>
			CUBE_BAKE.bake({
				renderer,
				material: rockyBakeMaterial({ ...terrainUniforms, config }),
				target: terrainMap,
			}),
	}
}
