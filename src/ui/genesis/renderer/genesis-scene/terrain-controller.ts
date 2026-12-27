import type * as THREE from "three"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { COAST_WAVES } from "@/ui/genesis/renderer/coast-waves"
import type { ContourDisplay } from "@/ui/genesis/renderer/contours/types"
import { CONTOUR_WORKER } from "@/ui/genesis/renderer/contours/worker"
import { disposeObject3D } from "@/ui/genesis/renderer/disposal"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { DEFAULT_WATER_SPECULAR } from "@/ui/genesis/renderer/genesis-scene/scene-setup"
import type { SameFloatsParams } from "@/ui/genesis/renderer/genesis-scene/types"
import type { PreparedGeometry } from "@/ui/genesis/renderer/geometry-preparation/types"
import { applyLakeShores } from "@/ui/genesis/renderer/lake-shore"
import { addMapSlideClones } from "@/ui/genesis/renderer/map-export"
import {
	createMapProjection,
	MAP_UNITS_PER_RADIAN,
} from "@/ui/genesis/renderer/map-projection"
import {
	applyFaceRegionColors,
	applyMapColorModeColors,
	applyTerrainColorModeColors,
	buildMapCloudMesh,
	buildMapMesh,
	buildTerrainMesh,
} from "@/ui/genesis/renderer/mesh-builders"
import { PAPER } from "@/ui/genesis/renderer/paper"
import { TERRAIN_PREVIEW } from "@/ui/genesis/renderer/terrain-preview"
import type {
	GenesisHoverInfo,
	GenesisViewMode,
} from "@/ui/genesis/renderer/types"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import {
	isColoredTerrainMode,
	VEGETATION_WATER_BLUE,
} from "@/ui/genesis/shared/colors"

/** Cross-controller calls `terrain-controller.ts` needs but doesn't own --
 * supplied by create-genesis-scene.ts at construction time. Most of these
 * point at functions that still live in create-genesis-scene.ts because
 * their own controllers (overlay aggregator, nation borders, interaction)
 * haven't been extracted yet; once they are, create-genesis-scene.ts can
 * swap these for the real controllers' methods without terrain-controller
 * itself changing. */
export interface TerrainControllerDeps {
	rebuildOverlays: () => void
	updateOverlayVisibility: () => void
	setViewMode: (mode: GenesisViewMode) => void
	syncLighting: () => void
	rebuildNationBorders: () => void
	rebuildSelectedProvinceBorder: () => void
	rebuildSettlementLabels: () => void
	emitHover: (info: GenesisHoverInfo | null) => void
	requestRender: () => void
	/** Disposes and clears the map solar-terminator overlay -- it has to be
	 * torn down and rebuilt whenever the terrain mesh is, since it's parented
	 * relative to the map mesh's position. */
	resetMapSolarTerminator: () => void
	/** Clears the heritage-script cache/queue that's keyed by world identity
	 * (nation-script-overlay.ts's pools) whenever the world object changes. */
	resetWorldChangeScriptState: () => void
	resetHoveredRegion: () => void
}

function sameFloats({ a, b }: SameFloatsParams): boolean {
	if (a === b) return true
	if (!a || !b || a.length !== b.length) return false
	for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
	return true
}

function reapplyMeshOverlayState(params: {
	world: SerializedGenesisWorld
	colorMode: ColorMode
	regionColors: Float32Array | null
	occupationOverlay: Float32Array | null
	terrainMesh: THREE.Mesh | null
	terrainFaceToRegion: Int32Array
	mapMesh: THREE.Mesh | null
	mapFaceToRegion: Int32Array
	mapCenterLongitudeDeg: number
	mapProjectionLatitudeDeg: number
}): void {
	const {
		world,
		colorMode,
		regionColors,
		occupationOverlay,
		terrainMesh,
		terrainFaceToRegion,
		mapMesh,
		mapFaceToRegion,
		mapCenterLongitudeDeg,
		mapProjectionLatitudeDeg,
	} = params

	if (regionColors) {
		applyFaceRegionColors(
			terrainMesh,
			terrainFaceToRegion,
			regionColors,
			occupationOverlay,
		)
		applyFaceRegionColors(
			mapMesh,
			mapFaceToRegion,
			regionColors,
			occupationOverlay,
		)
		for (const { meshObject, faceToRegion } of [
			{ meshObject: terrainMesh, faceToRegion: terrainFaceToRegion },
			{ meshObject: mapMesh, faceToRegion: mapFaceToRegion },
		])
			applyLakeShores({ meshObject, faceToRegion, world, occupationOverlay })
		return
	}

	applyTerrainColorModeColors(
		terrainMesh,
		world,
		colorMode,
		terrainFaceToRegion,
		occupationOverlay,
	)
	applyMapColorModeColors(
		mapMesh,
		world,
		colorMode,
		mapFaceToRegion,
		mapCenterLongitudeDeg,
		mapProjectionLatitudeDeg,
		occupationOverlay,
	)
}

/** Owns the terrain/map mesh pair and the color-mode/region-color state
 * that drives their vertex colors -- `rebuildTerrain` (full geometry
 * rebuild), `updateWorld` (the top-level "swap worlds" entry point), the
 * in-place recolor fast paths, and the water material's per-mode tint. See
 * plans/genesis-scene-controller-split.md. */
export function createTerrainController(
	ctx: GenesisContext,
	deps: TerrainControllerDeps,
) {
	function recolorMeshesInPlace(): boolean {
		if (!ctx.currentRegionColors) return false
		const terrainUpdated = applyFaceRegionColors(
			ctx.terrainMesh,
			ctx.terrainFaceToRegion,
			ctx.currentRegionColors,
			ctx.currentOccupationOverlay,
		)
		const mapUpdated = applyFaceRegionColors(
			ctx.mapMesh,
			ctx.mapFaceToRegion,
			ctx.currentRegionColors,
			ctx.currentOccupationOverlay,
		)
		if (ctx.currentWorld)
			for (const { meshObject, faceToRegion } of [
				{ meshObject: ctx.terrainMesh, faceToRegion: ctx.terrainFaceToRegion },
				{ meshObject: ctx.mapMesh, faceToRegion: ctx.mapFaceToRegion },
			])
				applyLakeShores({
					meshObject,
					faceToRegion,
					world: ctx.currentWorld,
					occupationOverlay: ctx.currentOccupationOverlay,
				})
		return terrainUpdated || mapUpdated
	}

	function recolorModeColorsInPlace(): boolean {
		if (!ctx.currentWorld || ctx.currentRegionColors) return false
		const terrainUpdated = applyTerrainColorModeColors(
			ctx.terrainMesh,
			ctx.currentWorld,
			ctx.currentColorMode,
			ctx.terrainFaceToRegion,
			ctx.currentOccupationOverlay,
		)
		const mapUpdated = applyMapColorModeColors(
			ctx.mapMesh,
			ctx.currentWorld,
			ctx.currentColorMode,
			ctx.mapFaceToRegion,
			ctx.currentMapCenterLongitudeDeg,
			ctx.currentMapProjectionLatitudeDeg,
			ctx.currentOccupationOverlay,
		)
		return terrainUpdated || mapUpdated
	}

	function applyWaterMaterialForMode(mode: ColorMode) {
		const useTerrainWaterMaterial = isColoredTerrainMode(mode)
		const useVegetationWaterMaterial =
			mode === "vegetation" ||
			mode === "vegetationMaps" ||
			mode === "vegetationSatellite" ||
			mode === "realVegetationSatellite"
		if (useTerrainWaterMaterial) {
			ctx.waterMat.color.set(0xffffff)
			ctx.waterMat.opacity = 0.12
			ctx.waterMat.specular.set(DEFAULT_WATER_SPECULAR)
		} else {
			if (useVegetationWaterMaterial) {
				ctx.waterMat.color.setRGB(
					VEGETATION_WATER_BLUE[0],
					VEGETATION_WATER_BLUE[1],
					VEGETATION_WATER_BLUE[2],
				)
			} else {
				ctx.waterMat.color.set(0x0c3a6e)
			}
			ctx.waterMat.opacity = 0.12
			ctx.waterMat.specular.set(0x000000)
		}
		if (ctx.currentViewMode === "globe") {
			ctx.waterMesh.visible = true
			ctx.atmosMesh.visible = ctx.sun.intensity > 0
		}
	}

	function disposeMapCloudMesh() {
		ctx.mapCloudMesh?.removeFromParent()
		ctx.mapCloudMesh = null
	}

	function setContours(contours: ContourDisplay) {
		ctx.contours = contours
		for (const mesh of [ctx.terrainMesh, ctx.mapMesh]) {
			if (!mesh) continue
			CONTOUR_WORKER.setVisible({
				mesh,
				visible: contours.visible,
				field: contours.field,
				requestRender: deps.requestRender,
			})
		}
		deps.requestRender()
	}

	function syncPaper() {
		const { currentWorld: world, parchmentVisible } = ctx
		if (!world) return
		const surface = isColoredTerrainMode(ctx.currentColorMode)
			? "surface"
			: "tint"
		const style = parchmentVisible ? surface : "off"
		if (ctx.terrainMesh)
			PAPER.setStyle({
				mesh: ctx.terrainMesh,
				world,
				faceToRegion: ctx.terrainFaceToRegion,
				style,
			})
		if (ctx.mapMesh)
			PAPER.setStyle({
				mesh: ctx.mapMesh,
				world,
				faceToRegion: ctx.mapFaceToRegion,
				style,
			})
	}

	function setParchmentVisible(visible: boolean) {
		if (ctx.parchmentVisible === visible) return
		ctx.parchmentVisible = visible
		syncPaper()
		// Coastlines and rivers switch between their usual colours and ink.
		deps.rebuildOverlays()
		deps.requestRender()
	}

	function syncCoastWaves() {
		const { currentWorld: world, coastWavesVisible: visible } = ctx
		if (!world) return
		if (ctx.terrainMesh)
			COAST_WAVES.setVisible({
				mesh: ctx.terrainMesh,
				world,
				worldPerRadian: 1,
				visible,
				clearings: ctx.townClearings.uniforms,
			})
		if (ctx.mapMesh)
			COAST_WAVES.setVisible({
				mesh: ctx.mapMesh,
				world,
				worldPerRadian: MAP_UNITS_PER_RADIAN,
				visible,
				clearings: ctx.townClearings.uniforms,
			})
	}

	function setCoastWavesVisible(visible: boolean) {
		if (ctx.coastWavesVisible === visible) return
		ctx.coastWavesVisible = visible
		syncCoastWaves()
		deps.requestRender()
	}

	function showTerrainPreview(prepared: PreparedGeometry) {
		updateWorld(null)
		const preview = TERRAIN_PREVIEW.create(prepared)
		ctx.terrainMesh = preview.globe
		ctx.mapMesh = preview.map
		ctx.globeGroup.add(preview.globe)
		ctx.scene.add(preview.map)
		deps.setViewMode(ctx.currentViewMode)
		deps.requestRender()
	}

	function rebuildTerrain() {
		if (!ctx.currentWorld) return
		disposeObject3D(ctx.globeGroup, ctx.terrainMesh)
		disposeObject3D(ctx.scene, ctx.mapMesh)
		disposeMapCloudMesh()
		deps.resetMapSolarTerminator()
		ctx.terrainMesh = null
		ctx.mapMesh = null
		ctx.mapCloudMesh = null
		const terrainBuild = buildTerrainMesh(
			ctx.currentWorld,
			ctx.currentColorMode,
			ctx.currentRegionColors,
			ctx.elevationVisible,
		)
		ctx.terrainMesh = terrainBuild.mesh
		ctx.terrainFaceToRegion = terrainBuild.faceToRegion
		const mapBuild = buildMapMesh(
			ctx.currentWorld,
			ctx.currentColorMode,
			ctx.currentRegionColors,
			ctx.currentMapCenterLongitudeDeg,
			ctx.currentMapProjectionLatitudeDeg,
		)
		ctx.mapMesh = mapBuild.mesh
		ctx.mapFaceToRegion = mapBuild.faceToRegion
		setContours(ctx.contours)
		syncPaper()
		syncCoastWaves()
		ctx.globeGroup.add(ctx.terrainMesh)
		ctx.scene.add(ctx.mapMesh)
		ctx.clouds.mapRotation.copy(
			createMapProjection(
				ctx.currentMapCenterLongitudeDeg,
				ctx.currentMapProjectionLatitudeDeg,
			).worldRotation(),
		)
		ctx.mapCloudMesh = buildMapCloudMesh({
			mapMeshGeometry: ctx.mapMesh.geometry,
			material: ctx.clouds.mapMaterial,
		})
		addMapSlideClones(ctx.mapCloudMesh)
		ctx.scene.add(ctx.mapCloudMesh)
		reapplyMeshOverlayState({
			world: ctx.currentWorld,
			colorMode: ctx.currentColorMode,
			regionColors: ctx.currentRegionColors,
			occupationOverlay: ctx.currentOccupationOverlay,
			terrainMesh: ctx.terrainMesh,
			terrainFaceToRegion: ctx.terrainFaceToRegion,
			mapMesh: ctx.mapMesh,
			mapFaceToRegion: ctx.mapFaceToRegion,
			mapCenterLongitudeDeg: ctx.currentMapCenterLongitudeDeg,
			mapProjectionLatitudeDeg: ctx.currentMapProjectionLatitudeDeg,
		})
		deps.syncLighting()
		deps.rebuildOverlays()
		deps.setViewMode(ctx.currentViewMode)
	}

	function refreshMeshColors() {
		syncPaper()
		if (ctx.currentRegionColors) {
			if (!recolorMeshesInPlace()) rebuildTerrain()
			else deps.requestRender()
			return
		}
		if (!recolorModeColorsInPlace()) rebuildTerrain()
		else deps.requestRender()
	}

	function updateWorld(world: SerializedGenesisWorld | null) {
		if (ctx.currentWorld !== world) {
			deps.resetWorldChangeScriptState()
		}
		if (!world) {
			ctx.currentWorld = null
			deps.resetHoveredRegion()
			disposeObject3D(ctx.globeGroup, ctx.terrainMesh)
			disposeObject3D(ctx.scene, ctx.mapMesh)
			disposeMapCloudMesh()
			ctx.terrainMesh = null
			ctx.mapMesh = null
			ctx.mapCloudMesh = null
			deps.rebuildOverlays()
			deps.emitHover(null)
			return
		}
		const geometryUnchanged =
			!!ctx.currentWorld &&
			ctx.currentWorld.mesh === world.mesh &&
			ctx.currentWorld.elevation === world.elevation &&
			ctx.currentWorld.elevation_km === world.elevation_km &&
			ctx.currentWorld.provinces?.regionProvince ===
				world.provinces?.regionProvince
		ctx.currentWorld = world
		if (geometryUnchanged) {
			deps.rebuildNationBorders()
			deps.rebuildSelectedProvinceBorder()
			deps.rebuildSettlementLabels()
			return
		}
		rebuildTerrain()
	}

	function setColorMode(mode: ColorMode) {
		if (mode === ctx.currentColorMode) return
		ctx.currentColorMode = mode
		applyWaterMaterialForMode(mode)
		refreshMeshColors()
	}

	function setRegionColors(colors: Float32Array | null) {
		if (ctx.currentRegionColors === colors) return
		ctx.currentRegionColors = colors
		refreshMeshColors()
	}

	function setDisplayColors(mode: ColorMode, colors: Float32Array | null) {
		if (
			mode === ctx.currentColorMode &&
			sameFloats({ a: ctx.currentRegionColors, b: colors })
		)
			return
		ctx.currentColorMode = mode
		ctx.currentRegionColors = colors
		applyWaterMaterialForMode(mode)
		refreshMeshColors()
	}

	function setOccupationOverlay(overlay: Float32Array | null) {
		if (sameFloats({ a: ctx.currentOccupationOverlay, b: overlay })) return
		ctx.currentOccupationOverlay = overlay
		if (!recolorMeshesInPlace()) {
			rebuildTerrain()
			return
		}
		deps.updateOverlayVisibility()
	}

	return {
		showTerrainPreview,
		rebuildTerrain,
		updateWorld,
		recolorMeshesInPlace,
		recolorModeColorsInPlace,
		applyWaterMaterialForMode,
		refreshMeshColors,
		setColorMode,
		setRegionColors,
		setDisplayColors,
		setOccupationOverlay,
		setContours,
		setParchmentVisible,
		setCoastWavesVisible,
	}
}
