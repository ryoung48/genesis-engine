import { disposeGroup } from "@/ui/genesis/renderer/disposal"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { LOCATION_MARKERS } from "@/ui/genesis/renderer/location-markers"
import { SETTLEMENT_ICONS } from "@/ui/genesis/renderer/settlement-icons"
import {
	buildGlobeRealSettlements,
	buildMapRealSettlements,
} from "@/ui/genesis/renderer/settlement-overlay"
import type { LocationSiteSet } from "@/ui/genesis/shared/location-display/types"
import type { SettlementLook } from "@/ui/genesis/shared/settlement-styles/types"

export interface SettlementsControllerDeps {
	requestRender: () => void
	updateOverlayVisibility: () => void
}

export function createSettlementsController(
	ctx: GenesisContext,
	deps: SettlementsControllerDeps,
) {
	let siteSet: LocationSiteSet | null = null
	let eu4Looks: readonly SettlementLook[] = []
	let rebuildQueued = false
	function rebuildSettlementOverlay() {
		if (rebuildQueued) return
		rebuildQueued = true
		queueMicrotask(() => {
			rebuildQueued = false
			buildSettlementOverlay()
		})
	}

	function buildSettlementOverlay() {
		disposeGroup(ctx.globeGroup, ctx.globeSettlements)
		disposeGroup(ctx.scene, ctx.mapSettlements)
		ctx.globeSettlements = null
		ctx.mapSettlements = null
		if (!siteSet || !ctx.settlementsVisible) {
			deps.requestRender()
			return
		}
		ctx.globeSettlements = LOCATION_MARKERS.globe({
			set: siteSet,
			parchment: ctx.parchmentVisible,
			elevationVisible: ctx.elevationVisible,
		})
		ctx.mapSettlements = LOCATION_MARKERS.map({
			set: siteSet,
			parchment: ctx.parchmentVisible,
			centerLongitudeDeg: ctx.currentMapCenterLongitudeDeg,
			projectionLatitudeDeg: ctx.currentMapProjectionLatitudeDeg,
		})
		ctx.globeGroup.add(ctx.globeSettlements)
		if (ctx.mapMesh) ctx.mapSettlements.position.copy(ctx.mapMesh.position)
		ctx.scene.add(ctx.mapSettlements)
		deps.updateOverlayVisibility()
	}

	function rebuildEu4SettlementOverlay() {
		disposeGroup(ctx.globeGroup, ctx.globeEu4Settlements)
		disposeGroup(ctx.scene, ctx.mapEu4Settlements)
		ctx.globeEu4Settlements = null
		ctx.mapEu4Settlements = null
		if (
			!ctx.eu4SettlementLats ||
			!ctx.eu4SettlementLons ||
			!ctx.eu4SettlementPopulation ||
			!ctx.eu4SettlementProvinceIds ||
			ctx.eu4SettlementIndices.length === 0 ||
			!ctx.eu4SettlementsVisible
		) {
			deps.requestRender()
			return
		}
		ctx.globeEu4Settlements = buildGlobeRealSettlements({
			lats: ctx.eu4SettlementLats,
			lons: ctx.eu4SettlementLons,
			populations: ctx.eu4SettlementPopulation,
			provinceIds: ctx.eu4SettlementProvinceIds,
			capitalProvinceIds: ctx.eu4CapitalProvinceIds,
			indices: ctx.eu4SettlementIndices,
		})
		ctx.mapEu4Settlements = buildMapRealSettlements({
			lats: ctx.eu4SettlementLats,
			lons: ctx.eu4SettlementLons,
			populations: ctx.eu4SettlementPopulation,
			provinceIds: ctx.eu4SettlementProvinceIds,
			capitalProvinceIds: ctx.eu4CapitalProvinceIds,
			indices: ctx.eu4SettlementIndices,
			centerLongitudeDeg: ctx.currentMapCenterLongitudeDeg,
			projectionLatitudeDeg: ctx.currentMapProjectionLatitudeDeg,
		})
		if (ctx.parchmentVisible) {
			SETTLEMENT_ICONS.apply({
				group: ctx.globeEu4Settlements,
				looks: eu4Looks,
			})
			SETTLEMENT_ICONS.apply({
				group: ctx.mapEu4Settlements,
				looks: eu4Looks,
			})
		}
		if (ctx.globeEu4Settlements) ctx.globeGroup.add(ctx.globeEu4Settlements)
		if (ctx.mapEu4Settlements) {
			if (ctx.mapMesh) ctx.mapEu4Settlements.position.copy(ctx.mapMesh.position)
			ctx.scene.add(ctx.mapEu4Settlements)
		}
		deps.updateOverlayVisibility()
	}

	function setLocationSites(set: LocationSiteSet | null) {
		siteSet = set
		rebuildSettlementOverlay()
	}

	function setSettlementsVisible(visible: boolean) {
		if (ctx.settlementsVisible === visible) return
		ctx.settlementsVisible = visible
		rebuildSettlementOverlay()
	}

	function setEu4Settlements(
		lats: Float32Array | null,
		lons: Float32Array | null,
		population: Float32Array | null,
		provinceIds: Int32Array | null,
		capitalProvinceIds: ReadonlySet<number>,
		indices: number[],
		nextLooks: readonly SettlementLook[],
	) {
		eu4Looks = nextLooks
		ctx.eu4SettlementLats = lats
		ctx.eu4SettlementLons = lons
		ctx.eu4SettlementPopulation = population
		ctx.eu4SettlementProvinceIds = provinceIds
		ctx.eu4CapitalProvinceIds = capitalProvinceIds
		ctx.eu4SettlementIndices = indices
		rebuildEu4SettlementOverlay()
	}

	function setEu4SettlementsVisible(visible: boolean) {
		if (ctx.eu4SettlementsVisible === visible) return
		ctx.eu4SettlementsVisible = visible
		rebuildEu4SettlementOverlay()
	}

	return {
		rebuildSettlementOverlay,
		rebuildEu4SettlementOverlay,
		setLocationSites,
		setSettlementsVisible,
		setEu4Settlements,
		setEu4SettlementsVisible,
	}
}
