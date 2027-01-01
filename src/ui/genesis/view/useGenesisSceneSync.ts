import { useEffect, useMemo } from "react"
import { DATE } from "@/model/history/earth/date"
import { RECORD_ROUTES } from "@/model/history/record/routes"
import {
	buildGhslSettlementPopulationSlice,
	topSettlementIndices,
} from "@/ui/genesis/generation/earth-assets"
import { CAMPS } from "@/ui/genesis/renderer/settlement-sprawl/camps"
import { DISEASE_DISPLAY } from "@/ui/genesis/shared/disease-display"
import { FRONTIER_REALMS } from "@/ui/genesis/shared/frontier-realms"
import { MARKET_DISPLAY } from "@/ui/genesis/shared/market-display"
import { getMigrationRoutes } from "@/ui/genesis/shared/migration-arrival"
import { SETTLEMENT_STYLES } from "@/ui/genesis/shared/settlement-styles"
import {
	buildDistrictBorderLayer,
	buildRealmBorderLayers,
} from "@/ui/genesis/view/realm-border-layers"
import type { GenesisSceneSyncInput } from "@/ui/genesis/view/types"
export function useGenesisSceneSync(input: GenesisSceneSyncInput) {
	const {
		getProvinceName,
		sceneRef,
		worldForDisplay,
		history,
		hoverInfo,
		viewMode,
		solarSystemViewActive,
		mapProjectionLatitude,
		setDraftMapProjectionLatitude,
		exportCenterLongitude,
		showNationBorders,
		showDistrictBorders,
		showDisease,
		titleBorderTiers,
		sceneFrame,
		contours,
		showCoastlines,
		showGrid,
		weatherBadges,
		pointBadges,
		showInfrastructure,
		showMarkets,
		showMigrationRoutes,
		tradeFlows,
		showElevation,
		eu4GhslSettlements,
		labelMode,
		sampledNationLabelsArray,
		sampledDynastyLabelsArray,
		sampledSettlementLabelsArray,
		sampledCultureLabelsArray,
		sampledHeritageLabelsArray,
		sampledReligionLabelsArray,
	} = input

	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setHoveredRegion(hoverInfo?.region ?? null)
	}, [hoverInfo])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setNationBordersVisible(showNationBorders)
	}, [showNationBorders])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		const scene = sceneRef.current
		if (!scene) return
		if (!worldForDisplay?.provinces || !sceneFrame) {
			scene.setRealmBorders(null)
			return
		}
		const world = { ...worldForDisplay, provinces: worldForDisplay.provinces }
		const layers = buildRealmBorderLayers({
			frame: sceneFrame,
			world,
			tiers: titleBorderTiers,
		})
		const administrative = showDistrictBorders
			? buildDistrictBorderLayer({ frame: sceneFrame, world })
			: null
		if (administrative) layers.push(administrative)
		scene.setRealmBorders(
			layers.length > 0 ? { world: worldForDisplay, layers } : null,
		)
	}, [worldForDisplay, sceneFrame, titleBorderTiers, showDistrictBorders])
	const diseaseOverlay = useMemo(
		() =>
			showDisease && worldForDisplay && sceneFrame
				? DISEASE_DISPLAY.overlay({ frame: sceneFrame, world: worldForDisplay })
				: null,
		[showDisease, worldForDisplay, sceneFrame],
	)
	useEffect(() => {
		sceneRef.current?.setDisease(diseaseOverlay)
	}, [sceneRef, diseaseOverlay])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setViewMode(viewMode)
	}, [viewMode])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setSolarSystemActive(solarSystemViewActive)
	}, [solarSystemViewActive])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setMapProjectionLatitude(mapProjectionLatitude)
	}, [mapProjectionLatitude])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setMapCenterLongitude(exportCenterLongitude)
		sceneRef.current?.commitMapCenterLongitude()
	}, [exportCenterLongitude])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		setDraftMapProjectionLatitude(mapProjectionLatitude)
	}, [mapProjectionLatitude])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setCoastlineOverlayVisible(showCoastlines)
	}, [showCoastlines])
	useEffect(() => {
		sceneRef.current?.setContours(contours)
	}, [sceneRef, contours])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setGridVisible(showGrid)
	}, [showGrid])
	useEffect(() => {
		sceneRef.current?.setWeatherBadges(weatherBadges)
	}, [sceneRef, weatherBadges])
	useEffect(() => {
		sceneRef.current?.setPointBadges(pointBadges)
	}, [sceneRef, pointBadges])
	// Real (EU4-import) settlements replace the procedural province settlement
	// dots and trade-route "roads" entirely -- both share the Infrastructure
	// toggle, but only one of the two marker sets is ever shown at once.
	const isEarthImportDisplay = !!worldForDisplay?.isEarthImport
	const markets = showMarkets ? worldForDisplay?.markets : undefined
	const marketLabels = useMemo(
		() =>
			markets && worldForDisplay
				? {
						names: MARKET_DISPLAY.names({
							world: worldForDisplay,
							provinceName: getProvinceName,
						}),
						locations: MARKET_DISPLAY.locations(worldForDisplay),
						provinceCounts: MARKET_DISPLAY.provinceCounts(markets),
					}
				: null,
		[markets, worldForDisplay, getProvinceName],
	)
	const displayLabelMode = useMemo(
		() =>
			showMarkets
				? {
						...labelMode,
						nations: false,
						dynasty: false,
						culture: false,
						heritage: false,
						religion: false,
						settlements:
							!tradeFlows &&
							(labelMode.nations ||
								labelMode.dynasty ||
								labelMode.culture ||
								labelMode.heritage ||
								labelMode.religion ||
								labelMode.settlements),
					}
				: labelMode,
		[labelMode, showMarkets, tradeFlows],
	)
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setSettlementsVisible(
			showInfrastructure && !isEarthImportDisplay,
		)
	}, [showInfrastructure, isEarthImportDisplay])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		const scene = sceneRef.current
		if (!scene) return
		if (
			showInfrastructure &&
			!isEarthImportDisplay &&
			worldForDisplay?.urbanPopulation
		) {
			scene.setSettlements({
				realms: FRONTIER_REALMS.of({
					world: worldForDisplay,
					frame: history.query?.frame ?? null,
				}),
				urbanPop: worldForDisplay.urbanPopulation,
				styles: SETTLEMENT_STYLES.byProvince({
					world: worldForDisplay,
					frame: history.query?.frame ?? null,
					heritageByCulture: history.heritageByCultureId,
				}),
				capitalProvinces: new Set(
					history.query?.renderInputs.seeds ??
						worldForDisplay.nations?.seeds ??
						[],
				),
				routeEndpoints: RECORD_ROUTES.packedEndpoints(worldForDisplay.routes),
				country: CAMPS.country({
					world: worldForDisplay,
					frame: history.query?.frame ?? null,
					heritageByCulture: history.heritageByCultureId,
				}),
			})
		} else {
			scene.setSettlements({
				urbanPop: null,
				realms: null,
				styles: [],
				routeEndpoints: new Set(),
				capitalProvinces: new Set(),
				country: null,
			})
		}
	}, [
		showInfrastructure,
		isEarthImportDisplay,
		worldForDisplay,
		history.query,
		history.heritageByCultureId,
	])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setInfrastructureVisible(
			showInfrastructure && !isEarthImportDisplay,
		)
	}, [showInfrastructure, isEarthImportDisplay])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		const scene = sceneRef.current
		if (!scene) return
		if (
			showInfrastructure &&
			!isEarthImportDisplay &&
			worldForDisplay?.network
		) {
			scene.setInfrastructure(worldForDisplay.network)
		} else {
			scene.setInfrastructure(null)
		}
	}, [showInfrastructure, isEarthImportDisplay, worldForDisplay])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setMigrationRoutes(
			showMigrationRoutes
				? (getMigrationRoutes(worldForDisplay) ?? null)
				: null,
		)
	}, [showMigrationRoutes, worldForDisplay])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setTradeFlows(tradeFlows)
	}, [tradeFlows])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setEu4SettlementsVisible(
			showInfrastructure && isEarthImportDisplay,
		)
	}, [showInfrastructure, isEarthImportDisplay])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		const scene = sceneRef.current
		if (!scene) return
		if (showInfrastructure && isEarthImportDisplay && eu4GhslSettlements) {
			const population = buildGhslSettlementPopulationSlice(
				eu4GhslSettlements,
				DATE.timeMsToDays(history.selectedTimeMs),
			)
			const realSettlement = worldForDisplay?.realSettlement
			const indices = realSettlement
				? realSettlement.names.flatMap((name, provinceIndex) =>
						name ? [provinceIndex] : [],
					)
				: population
					? topSettlementIndices(population, eu4GhslSettlements.provinceIds)
					: []
			// worldForDisplay.nations.seeds is stale procedural-world data; the
			// history frame carries the real, capital-preferring seeds per nation
			// for the current date.
			const capitalProvinceIds = new Set<number>()
			const frameSeeds = history.query?.renderInputs.seeds
			const realIds = worldForDisplay?.provinces?.realIds
			if (frameSeeds && realIds) {
				for (const compactIdx of frameSeeds) {
					if (compactIdx >= 0 && compactIdx < realIds.length) {
						capitalProvinceIds.add(realIds[compactIdx])
					}
				}
			}
			scene.setEu4Settlements(
				realSettlement?.lats ?? eu4GhslSettlements.lats,
				realSettlement?.lons ?? eu4GhslSettlements.lons,
				realSettlement?.population ?? population,
				realSettlement
					? Int32Array.from(worldForDisplay?.provinces.realIds ?? [])
					: eu4GhslSettlements.provinceIds,
				capitalProvinceIds,
				indices,
				worldForDisplay && realSettlement
					? SETTLEMENT_STYLES.byProvince({
							world: worldForDisplay,
							frame: history.query?.frame ?? null,
							heritageByCulture: history.heritageByCultureId,
						})
					: [],
				worldForDisplay
					? CAMPS.country({
							world: worldForDisplay,
							frame: history.query?.frame ?? null,
							heritageByCulture: history.heritageByCultureId,
						})
					: null,
				worldForDisplay && history.query?.frame
					? FRONTIER_REALMS.of({
							world: worldForDisplay,
							frame: history.query.frame,
						})
					: null,
			)
		} else {
			scene.setEu4Settlements(
				null,
				null,
				null,
				null,
				new Set(),
				[],
				[],
				null,
				null,
			)
		}
	}, [
		showInfrastructure,
		isEarthImportDisplay,
		eu4GhslSettlements,
		history.selectedTimeMs,
		history.query,
		history.heritageByCultureId,
		worldForDisplay,
	])

	// --- Labels ---
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setLabelMode(displayLabelMode)
	}, [displayLabelMode])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setNationNames(sampledNationLabelsArray)
	}, [sampledNationLabelsArray])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setDynastyNames(sampledDynastyLabelsArray)
	}, [sampledDynastyLabelsArray])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setSettlementLabels(
			showMarkets
				? marketLabels
				: sampledSettlementLabelsArray
					? {
							names: sampledSettlementLabelsArray,
							locations: null,
							provinceCounts: null,
						}
					: null,
		)
	}, [showMarkets, marketLabels, sampledSettlementLabelsArray])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setCultureNames(sampledCultureLabelsArray)
	}, [sampledCultureLabelsArray])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setHeritageNames(sampledHeritageLabelsArray)
	}, [sampledHeritageLabelsArray])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setReligionNames(sampledReligionLabelsArray)
	}, [sampledReligionLabelsArray])
	// --- Elevation ---
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		sceneRef.current?.setElevationVisible(showElevation)
	}, [showElevation])
}
