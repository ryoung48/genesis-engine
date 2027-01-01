import type * as THREE from "three"
import { TECH_LEVEL } from "@/model/society/tech-level"
import { disposeGroup } from "@/ui/genesis/renderer/disposal"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { SETTLEMENT_ICONS } from "@/ui/genesis/renderer/settlement-icons"
import {
	buildGlobeRealSettlements,
	buildGlobeSettlements,
	buildMapRealSettlements,
	buildMapSettlements,
} from "@/ui/genesis/renderer/settlement-overlay"
import { SETTLEMENT_SPRAWL } from "@/ui/genesis/renderer/settlement-sprawl"
import type { SprawlView } from "@/ui/genesis/renderer/settlement-sprawl/types"
import type { SetSettlementsParams } from "@/ui/genesis/renderer/types"
import { SETTLEMENT_SITES } from "@/ui/genesis/shared/settlement-sites"

export interface SettlementsControllerDeps {
	requestRender: () => void
	updateOverlayVisibility: () => void
}

export function createSettlementsController(
	ctx: GenesisContext,
	deps: SettlementsControllerDeps,
) {
	let routeEndpoints: ReadonlySet<number> = new Set()
	let capitalProvinces: ReadonlySet<number> = new Set()
	let rebuildQueued = false
	function rebuildSettlementOverlay() {
		if (rebuildQueued) return
		rebuildQueued = true
		queueMicrotask(() => {
			rebuildQueued = false
			buildSettlementOverlay()
		})
	}

	const globeView = (): SprawlView => ({
		kind: "globe",
		raised: ctx.elevationVisible,
	})

	const mapView = (): SprawlView => ({
		kind: "map",
		centerLongitudeDeg: ctx.currentMapCenterLongitudeDeg,
		projectionLatitudeDeg: ctx.currentMapProjectionLatitudeDeg,
	})

	/** Draws the markers as towns, with houses to spread into. */
	function drawTowns(group: THREE.Group, view: SprawlView) {
		const world = ctx.currentWorld
		SETTLEMENT_ICONS.apply({
			group,
			techLevel: TECH_LEVEL.leaderOrDefault({
				target: world?.params?.targetTechLevel,
			}),
		})
		if (!world) return
		SETTLEMENT_SPRAWL.add({
			group,
			view,
			renderer: ctx.renderer,
			ground: () => ({
				world,
				rivers: ctx.riversVisible ? ctx.riverData : null,
				network: ctx.infrastructureVisible ? ctx.infrastructureData : null,
			}),
			requestRender: deps.requestRender,
		})
	}

	function buildSettlementOverlay() {
		disposeGroup(ctx.globeGroup, ctx.globeSettlements)
		disposeGroup(ctx.scene, ctx.mapSettlements)
		ctx.globeSettlements = null
		ctx.mapSettlements = null
		if (
			!ctx.currentWorld?.provinces ||
			!ctx.settlementLocations ||
			!ctx.settlementUrbanPop ||
			!ctx.settlementsVisible
		) {
			deps.requestRender()
			return
		}
		const world = SETTLEMENT_SITES.place(ctx.currentWorld)
		ctx.globeSettlements = buildGlobeSettlements({
			world,
			locations: ctx.settlementLocations,
			urbanPop: ctx.settlementUrbanPop,
			elevationVisible: ctx.elevationVisible,
			routeEndpoints,
			capitalProvinces,
		})
		ctx.mapSettlements = buildMapSettlements({
			world,
			locations: ctx.settlementLocations,
			urbanPop: ctx.settlementUrbanPop,
			routeEndpoints,
			capitalProvinces,
			centerLongitudeDeg: ctx.currentMapCenterLongitudeDeg,
			projectionLatitudeDeg: ctx.currentMapProjectionLatitudeDeg,
		})
		if (ctx.parchmentVisible) {
			drawTowns(ctx.globeSettlements, globeView())
			drawTowns(ctx.mapSettlements, mapView())
		}
		if (ctx.globeSettlements) ctx.globeGroup.add(ctx.globeSettlements)
		if (ctx.mapSettlements) {
			if (ctx.mapMesh) ctx.mapSettlements.position.copy(ctx.mapMesh.position)
			ctx.scene.add(ctx.mapSettlements)
		}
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
			drawTowns(ctx.globeEu4Settlements, globeView())
			drawTowns(ctx.mapEu4Settlements, mapView())
		}
		if (ctx.globeEu4Settlements) ctx.globeGroup.add(ctx.globeEu4Settlements)
		if (ctx.mapEu4Settlements) {
			if (ctx.mapMesh) ctx.mapEu4Settlements.position.copy(ctx.mapMesh.position)
			ctx.scene.add(ctx.mapEu4Settlements)
		}
		deps.updateOverlayVisibility()
	}

	function setSettlements(params: SetSettlementsParams) {
		const { urbanPop } = params
		routeEndpoints = params.routeEndpoints
		capitalProvinces = params.capitalProvinces
		if (
			!urbanPop ||
			!ctx.currentWorld?.provinces ||
			!ctx.currentWorld.settlementRegions
		) {
			ctx.settlementUrbanPop = null
			ctx.settlementLocations = null
			rebuildSettlementOverlay()
			return
		}
		ctx.settlementLocations = ctx.currentWorld.settlementRegions
		ctx.settlementUrbanPop = urbanPop
		ctx.settlementsDirty = false
		rebuildSettlementOverlay()
	}

	function setSettlementsVisible(visible: boolean) {
		if (ctx.settlementsVisible === visible) return
		ctx.settlementsVisible = visible
		if (
			visible &&
			ctx.settlementsDirty &&
			ctx.settlementUrbanPop &&
			ctx.currentWorld?.provinces &&
			ctx.currentWorld.settlementRegions
		) {
			ctx.settlementLocations = ctx.currentWorld.settlementRegions
			ctx.settlementsDirty = false
		}
		rebuildSettlementOverlay()
	}

	function setEu4Settlements(
		lats: Float32Array | null,
		lons: Float32Array | null,
		population: Float32Array | null,
		provinceIds: Int32Array | null,
		capitalProvinceIds: ReadonlySet<number>,
		indices: number[],
	) {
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
		setSettlements,
		setSettlementsVisible,
		setEu4Settlements,
		setEu4SettlementsVisible,
	}
}
