import * as THREE from "three"
import { CUBE_BAKE } from "@/ui/genesis/renderer/cube-bake"
import { TECTONIC_TERRAIN_GLSL } from "@/ui/genesis/renderer/tectonic-planet/terrain"
import type {
	TectonicTerrainBakeInput,
	WeightedQuantileInput,
} from "@/ui/genesis/renderer/tectonic-planet/types"

const SEA_LEVEL_WIDTH = 256
const SEA_LEVEL_HEIGHT = 128
const SEA_LEVEL_PASSES = 2
const OUT_OF_RANGE_MARGIN = 0.01
const BAKE_FRAGMENT = `
${TECTONIC_TERRAIN_GLSL}
${CUBE_BAKE.directionGlsl}

void main() {
	TpTerrain terrain = tpTerrain(bakeDirection());
	gl_FragColor = vec4(terrain.height, terrain.detail, terrain.rift, 0.0);
}
`

function weightedQuantile(input: WeightedQuantileInput): number {
	const { heights, fraction } = input
	const count = SEA_LEVEL_WIDTH * SEA_LEVEL_HEIGHT
	const order = Array.from({ length: count }, (_, index) => index)
	order.sort((a, b) => heights[a * 4]! - heights[b * 4]!)
	if (fraction <= 0) return heights[order[0]! * 4]! - OUT_OF_RANGE_MARGIN
	if (fraction >= 1)
		return heights[order[count - 1]! * 4]! + OUT_OF_RANGE_MARGIN
	const rowWeight = (index: number) =>
		Math.cos(
			((Math.floor(index / SEA_LEVEL_WIDTH) + 0.5) / SEA_LEVEL_HEIGHT - 0.5) *
				Math.PI,
		)
	const total = order.reduce((sum, index) => sum + rowWeight(index), 0)
	let covered = 0
	for (const index of order) {
		covered += rowWeight(index)
		if (covered >= fraction * total) return heights[index * 4]!
	}
	return heights[order[count - 1]! * 4]!
}

export async function bakeTectonicTerrain(
	input: TectonicTerrainBakeInput,
): Promise<void> {
	const { renderer, terrainUniforms, hydrosphere, terrainMap } = input
	const seaLevelTarget = new THREE.WebGLRenderTarget(
		SEA_LEVEL_WIDTH,
		SEA_LEVEL_HEIGHT,
		{ type: THREE.FloatType, depthBuffer: false },
	)
	const material = CUBE_BAKE.material({
		uniforms: { ...terrainUniforms },
		fragmentShader: BAKE_FRAGMENT,
	})
	const bakeScene = CUBE_BAKE.scene(material)
	const { scene, camera } = bakeScene
	const heights = new Float32Array(SEA_LEVEL_WIDTH * SEA_LEVEL_HEIGHT * 4)
	await renderer.compileAsync(scene, camera)
	const previousTarget = renderer.getRenderTarget()
	for (let pass = 0; pass < SEA_LEVEL_PASSES; pass++) {
		renderer.setRenderTarget(seaLevelTarget)
		renderer.render(scene, camera)
		renderer.setRenderTarget(previousTarget)
		await renderer.readRenderTargetPixelsAsync(
			seaLevelTarget,
			0,
			0,
			SEA_LEVEL_WIDTH,
			SEA_LEVEL_HEIGHT,
			heights,
		)
		terrainUniforms.tpSeaLevel.value = weightedQuantile({
			heights,
			fraction: hydrosphere,
		})
	}
	CUBE_BAKE.renderFaces({
		renderer,
		material,
		target: terrainMap,
		...bakeScene,
	})
	seaLevelTarget.dispose()
	bakeScene.dispose()
}
