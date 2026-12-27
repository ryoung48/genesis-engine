import { disposeGroup, disposeObject3D } from "@/ui/genesis/renderer/disposal"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import {
	createNationLabelPools,
	disposePool,
} from "@/ui/genesis/renderer/nation-label-overlay/pool"
import { disposeScriptTextureCache } from "@/ui/genesis/renderer/nation-script-overlay"
import { terminateTradeRouteWorker } from "@/ui/genesis/renderer/trade-route-overlay"

export interface DisposeControllerDeps {
	/** Removes the canvas/controls event listeners interaction-controller.ts
	 * wired up. */
	removeEventListeners: () => void
	disposeAnimationLoop: () => void
	disposeLabelPools: () => void
	disposeTerrainIcons: () => void
	disposeDisease: () => void
	/** The org-name label overlay's pools -- still owned directly by
	 * create-genesis-scene.ts (see labels.ts's doc comment on why: the
	 * group refs it pairs with, ctx.globeOrgLabel/ctx.mapOrgLabel, are
	 * permanently-null pre-existing dead code left as-is). */
	orgLabelPools: ReturnType<typeof createNationLabelPools>
}

/** Aggregates every controller's own disposal into the single `dispose()`
 * GenesisScene exposes -- tears down event listeners, the render loop,
 * every overlay's THREE objects/materials/pools, and the base scene
 * objects (water/atmosphere/starfield geometries+materials) scene-setup.ts
 * constructed. See plans/genesis-scene-controller-split.md. */
export function createDisposeController(
	ctx: GenesisContext,
	deps: DisposeControllerDeps,
) {
	function dispose() {
		deps.disposeAnimationLoop()
		deps.removeEventListeners()
		ctx.solarSystemOverlayState?.dispose()
		ctx.controls.dispose()
		ctx.mapControls.dispose()
		ctx.renderer.dispose()
		disposeObject3D(ctx.globeGroup, ctx.terrainMesh)
		disposeObject3D(ctx.scene, ctx.mapMesh)
		disposeObject3D(ctx.globeGroup, ctx.globeGrid)
		ctx.globeGroup.remove(ctx.clouds.globe)
		ctx.mapCloudMesh?.removeFromParent()
		ctx.clouds.dispose()
		ctx.townClearings.dispose()
		disposeObject3D(ctx.scene, ctx.mapGrid)
		disposeGroup(ctx.globeGroup, ctx.globeSolarTerminator)
		disposeGroup(ctx.scene, ctx.mapSolarTerminator)
		disposeObject3D(ctx.globeGroup, ctx.globeNationBorders)
		disposeObject3D(ctx.scene, ctx.mapNationBorders)
		disposeObject3D(ctx.globeGroup, ctx.globeNationFill)
		disposeObject3D(ctx.scene, ctx.mapNationFill)
		disposeObject3D(ctx.globeGroup, ctx.globeOccupationStripes)
		disposeObject3D(ctx.scene, ctx.mapOccupationStripes)
		disposeObject3D(ctx.globeGroup, ctx.pulseGlobe)
		disposeObject3D(ctx.scene, ctx.pulseMap)
		disposeObject3D(ctx.globeGroup, ctx.globeCoastlineOverlay)
		disposeObject3D(ctx.scene, ctx.mapCoastlineOverlay)
		disposeObject3D(ctx.globeGroup, ctx.globeRivers)
		disposeObject3D(ctx.scene, ctx.mapRivers)
		deps.disposeDisease()
		disposeGroup(ctx.globeGroup, ctx.globeRealmBorders)
		disposeGroup(ctx.scene, ctx.mapRealmBorders)
		disposeGroup(ctx.globeGroup, ctx.globeSettlements)
		disposeGroup(ctx.scene, ctx.mapSettlements)
		disposeGroup(ctx.globeGroup, ctx.globeEu4Settlements)
		disposeGroup(ctx.scene, ctx.mapEu4Settlements)
		disposeGroup(ctx.globeGroup, ctx.globeInfrastructure)
		disposeGroup(ctx.scene, ctx.mapInfrastructure)
		disposeGroup(ctx.globeGroup, ctx.globeMigrationRoutes)
		disposeGroup(ctx.scene, ctx.mapMigrationRoutes)
		disposeGroup(ctx.globeGroup, ctx.globeNationLabels)
		disposeGroup(ctx.scene, ctx.mapNationLabels)
		disposeGroup(ctx.globeGroup, ctx.globeOrgLabel)
		disposeGroup(ctx.scene, ctx.mapOrgLabel)
		disposePool(deps.orgLabelPools.globe)
		disposePool(deps.orgLabelPools.map)
		if (ctx.globeNationScripts) ctx.globeGroup.remove(ctx.globeNationScripts)
		if (ctx.mapNationScripts) ctx.scene.remove(ctx.mapNationScripts)
		ctx.pendingNationScriptTextureQueue = null
		ctx.pendingSettlementScriptTextureQueue = null
		disposeScriptTextureCache(ctx.nationScriptTextureCache)
		disposeGroup(ctx.globeGroup, ctx.globeSettlementLabels)
		disposeGroup(ctx.scene, ctx.mapSettlementLabels)
		deps.disposeLabelPools()
		deps.disposeTerrainIcons()
		terminateTradeRouteWorker()
		ctx.waterGeo.dispose()
		ctx.waterMat.dispose()
		ctx.atmosGeo.dispose()
		ctx.atmosMat.dispose()
		ctx.starGeo.dispose()
		ctx.starMat.dispose()
		ctx.scene.remove(ctx.starPoints)
		disposeObject3D(ctx.solarSystemGroup, ctx.nebulaBackground)
	}

	return { dispose }
}
