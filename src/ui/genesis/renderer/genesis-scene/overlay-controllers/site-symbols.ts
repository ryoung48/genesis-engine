import { uiSiteSymbols } from "@/ui/components/tokens"
import { disposeGroup } from "@/ui/genesis/renderer/disposal"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { addMapSlideClones } from "@/ui/genesis/renderer/map-export"
import { DOT_SYMBOLS } from "@/ui/genesis/renderer/overlay-builders/dot-symbols"
import type { SiteSymbolSet } from "@/ui/genesis/renderer/types"

export interface SiteSymbolsControllerDeps {
	rebuildOverlays: () => void
}

export function createSiteSymbolsController(
	ctx: GenesisContext,
	deps: SiteSymbolsControllerDeps,
) {
	function dispose() {
		disposeGroup(ctx.globeGroup, ctx.globeSiteSymbols)
		disposeGroup(ctx.scene, ctx.mapSiteSymbols)
		ctx.globeSiteSymbols = null
		ctx.mapSiteSymbols = null
	}

	function rebuild() {
		dispose()
		if (!ctx.siteSymbolSet) return
		ctx.globeSiteSymbols = DOT_SYMBOLS.buildGlobeDots({
			data: ctx.siteSymbolSet.data,
			colors: ctx.siteSymbolSet.colors,
			radiusScales: ctx.siteSymbolSet.radiusScales,
			radiusRad: uiSiteSymbols.radiusRad,
			globeRadius: ctx.elevationVisible
				? uiSiteSymbols.raisedGlobeRadius
				: uiSiteSymbols.globeRadius,
			viewMode: ctx.currentViewMode,
		})
		ctx.mapSiteSymbols = DOT_SYMBOLS.buildMapDots({
			data: ctx.siteSymbolSet.data,
			colors: ctx.siteSymbolSet.colors,
			radiusScales: ctx.siteSymbolSet.radiusScales,
			radiusRad: uiSiteSymbols.radiusRad,
			mapDepth: uiSiteSymbols.mapDepth,
			viewMode: ctx.currentViewMode,
			projectionLatitudeDeg: ctx.currentMapProjectionLatitudeDeg,
		})
		if (ctx.globeSiteSymbols) ctx.globeGroup.add(ctx.globeSiteSymbols)
		if (ctx.mapSiteSymbols) {
			addMapSlideClones(ctx.mapSiteSymbols)
			ctx.scene.add(ctx.mapSiteSymbols)
		}
	}

	function setSiteSymbols(set: SiteSymbolSet | null) {
		ctx.siteSymbolSet = set
		deps.rebuildOverlays()
	}

	return { rebuild, setSiteSymbols }
}
