import type * as THREE from "three"
import type { WarDamage } from "@/model/history/record/war-damage/types"
import { TECH_LEVEL } from "@/model/society/tech-level"
import { ARMY_CAMPS } from "@/ui/genesis/renderer/army-camps"
import { disposeGroup } from "@/ui/genesis/renderer/disposal"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { GREAT_WALLS } from "@/ui/genesis/renderer/great-walls"
import { SETTLEMENT_ICONS } from "@/ui/genesis/renderer/settlement-icons"
import {
	buildGlobeRealSettlements,
	buildGlobeSettlements,
	buildMapRealSettlements,
	buildMapSettlements,
} from "@/ui/genesis/renderer/settlement-overlay"
import { SETTLEMENT_SPRAWL } from "@/ui/genesis/renderer/settlement-sprawl"
import type { Country } from "@/ui/genesis/renderer/settlement-sprawl/camps/types"
import type { SprawlView } from "@/ui/genesis/renderer/settlement-sprawl/types"
import type { SetSettlementsParams } from "@/ui/genesis/renderer/types"
import type { FrontierRealms } from "@/ui/genesis/shared/frontier-realms/types"
import { SETTLEMENT_SITES } from "@/ui/genesis/shared/settlement-sites"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

export interface SettlementsControllerDeps {
	requestRender: () => void
	updateOverlayVisibility: () => void
	rebuildMerchantShips: () => void
}

interface DrawTownsParams {
	group: THREE.Group
	view: SprawlView
	styles: readonly SettlementStyle[]
	country: Country | null
	realms: FrontierRealms | null
	damage: () => ReadonlyMap<number, WarDamage>
}

const NO_DAMAGE: ReadonlyMap<number, WarDamage> = new Map()

export function createSettlementsController(
	ctx: GenesisContext,
	deps: SettlementsControllerDeps,
) {
	let routeEndpoints: ReadonlySet<number> = new Set()
	let capitalProvinces: ReadonlySet<number> = new Set()
	let eu4Styles: readonly SettlementStyle[] = []
	let country: Country | null = null
	let eu4Country: Country | null = null
	let realms: FrontierRealms | null = null
	let eu4Realms: FrontierRealms | null = null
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
	function drawTowns({
		group,
		view,
		styles,
		country,
		realms,
		damage,
	}: DrawTownsParams) {
		const world = ctx.currentWorld
		const techLevel = TECH_LEVEL.leaderOrDefault({
			target: world?.params?.targetTechLevel,
		})
		SETTLEMENT_ICONS.apply({ group, styles, techLevel })
		if (!world) return
		const ground = () => ({
			world,
			rivers: ctx.riversVisible ? ctx.riverData : null,
			network: ctx.infrastructureVisible ? ctx.infrastructureData : null,
		})
		SETTLEMENT_SPRAWL.add({
			group,
			view,
			country,
			renderer: ctx.renderer,
			ground,
			techLevel,
			damage,
			requestRender: deps.requestRender,
		})
		if (realms)
			GREAT_WALLS.add({
				group,
				view,
				renderer: ctx.renderer,
				ground,
				realms,
				styles,
				techLevel,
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
			const styles = ctx.settlementStyles
			const walls = ctx.currentWorld.isEarthImport ? null : realms
			drawTowns({
				group: ctx.globeSettlements,
				view: globeView(),
				styles,
				country,
				realms: walls,
				damage: () => ctx.warDamage,
			})
			drawTowns({
				group: ctx.mapSettlements,
				view: mapView(),
				styles,
				country,
				realms: walls,
				damage: () => ctx.warDamage,
			})
		}
		if (ctx.globeSettlements) ctx.globeGroup.add(ctx.globeSettlements)
		if (ctx.mapSettlements) {
			if (ctx.mapMesh) ctx.mapSettlements.position.copy(ctx.mapMesh.position)
			ctx.scene.add(ctx.mapSettlements)
		}
		scarTowns()
		pitchArmyCamps()
		deps.updateOverlayVisibility()
	}

	/** Shows what the wars have done to the towns, without laying them out again. */
	function scarTowns() {
		for (const group of [ctx.globeSettlements, ctx.mapSettlements]) {
			if (!group || !ctx.parchmentVisible) continue
			SETTLEMENT_ICONS.scar({ group, damage: ctx.warDamage })
			for (const child of group.children) child.userData.scar?.()
		}
		deps.requestRender()
	}

	/** Camps stand among the towns, so they are drawn and hidden along with them. */
	function pitchArmyCamps() {
		const world = ctx.currentWorld
		if (!ctx.parchmentVisible || !world) return
		for (const [group, view] of [
			[ctx.globeSettlements, globeView()],
			[ctx.mapSettlements, mapView()],
		] as const)
			if (group)
				ARMY_CAMPS.pitch({
					group,
					view,
					armies: ctx.armiesData?.armies ?? [],
					styles: ctx.settlementStyles,
					renderer: ctx.renderer,
					ground: {
						world,
						rivers: ctx.riversVisible ? ctx.riverData : null,
						network: null,
					},
					techLevel: TECH_LEVEL.leaderOrDefault({
						target: world.params?.targetTechLevel,
					}),
				})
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
			drawTowns({
				group: ctx.globeEu4Settlements,
				view: globeView(),
				styles: eu4Styles,
				country: eu4Country,
				realms: eu4Realms,
				damage: () => NO_DAMAGE,
			})
			drawTowns({
				group: ctx.mapEu4Settlements,
				view: mapView(),
				styles: eu4Styles,
				country: eu4Country,
				realms: eu4Realms,
				damage: () => NO_DAMAGE,
			})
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
		const { styles } = params
		country = params.country
		realms = params.realms
		const restyled =
			styles.length !== ctx.settlementStyles.length ||
			styles.some((style, province) => style !== ctx.settlementStyles[province])
		ctx.settlementStyles = styles
		if (restyled) deps.rebuildMerchantShips()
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
		provinceStyles: readonly SettlementStyle[],
		provinceCountry: Country | null,
		provinceRealms: FrontierRealms | null,
	) {
		ctx.eu4SettlementLats = lats
		ctx.eu4SettlementLons = lons
		ctx.eu4SettlementPopulation = population
		ctx.eu4SettlementProvinceIds = provinceIds
		ctx.eu4CapitalProvinceIds = capitalProvinceIds
		ctx.eu4SettlementIndices = indices
		eu4Styles = provinceStyles
		eu4Country = provinceCountry
		eu4Realms = provinceRealms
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
		pitchArmyCamps,
		scarTowns,
		setSettlements,
		setSettlementsVisible,
		setEu4Settlements,
		setEu4SettlementsVisible,
	}
}
