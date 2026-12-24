import type * as THREE from "three"
import { disposeObject3D } from "@/ui/genesis/renderer/disposal"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { addMapSlideClones } from "@/ui/genesis/renderer/map-export"
import { TERRAIN_ICON_OVERLAY } from "@/ui/genesis/renderer/terrain-icon-overlay"
import { TERRAIN_GLYPHS } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs"
import type { TerrainIconSites } from "@/ui/genesis/shared/terrain-icons/types"

interface TerrainIconsControllerDeps {
	updateOverlayVisibility: () => void
	setCoastWavesVisible: (visible: boolean) => void
}

export function createTerrainIconsController(
	ctx: GenesisContext,
	deps: TerrainIconsControllerDeps,
) {
	let sites: TerrainIconSites | null = null
	let atlas: THREE.Texture | null = null
	let builtRaised: boolean | null = null
	let builtLatitude: number | null = null

	function clear() {
		disposeObject3D(ctx.globeGroup, ctx.globeTerrainIcons)
		disposeObject3D(ctx.scene, ctx.mapTerrainIcons)
		ctx.globeTerrainIcons = null
		ctx.mapTerrainIcons = null
		builtRaised = null
		builtLatitude = null
	}

	function buildGlobe() {
		if (!sites || builtRaised === ctx.elevationVisible) return
		atlas ??= TERRAIN_GLYPHS.atlas()
		disposeObject3D(ctx.globeGroup, ctx.globeTerrainIcons)
		builtRaised = ctx.elevationVisible
		ctx.globeTerrainIcons = TERRAIN_ICON_OVERLAY.globe({
			sites,
			atlas,
			raised: builtRaised,
		})
		ctx.globeGroup.add(ctx.globeTerrainIcons)
	}

	function buildMap() {
		if (!sites || builtLatitude === ctx.currentMapProjectionLatitudeDeg) return
		atlas ??= TERRAIN_GLYPHS.atlas()
		disposeObject3D(ctx.scene, ctx.mapTerrainIcons)
		builtLatitude = ctx.currentMapProjectionLatitudeDeg
		ctx.mapTerrainIcons = TERRAIN_ICON_OVERLAY.map({
			sites,
			atlas,
			projectionLatitudeDeg: builtLatitude,
		})
		addMapSlideClones(ctx.mapTerrainIcons)
		ctx.scene.add(ctx.mapTerrainIcons)
	}

	/** Lays out only the view on screen; the other waits until it is shown. */
	function rebuild() {
		if (ctx.currentViewMode === "map") buildMap()
		else buildGlobe()
	}

	function setTerrainIcons(next: TerrainIconSites | null) {
		if (sites === next) return
		clear()
		sites = next
		rebuild()
		deps.setCoastWavesVisible(next !== null)
		deps.updateOverlayVisibility()
	}

	function dispose() {
		clear()
		atlas?.dispose()
	}

	return { rebuild, buildMap, setTerrainIcons, dispose }
}
