import type { WarDamage } from "@/model/history/record/war-damage/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { disposeGroup } from "@/ui/genesis/renderer/disposal"
import { createAnimationLoopController } from "@/ui/genesis/renderer/genesis-scene/animation-loop"
import { createCameraFocusController } from "@/ui/genesis/renderer/genesis-scene/camera-focus-controller"
import { createDisposeController } from "@/ui/genesis/renderer/genesis-scene/dispose"
import { createExportController } from "@/ui/genesis/renderer/genesis-scene/export"
import { createInteractionController } from "@/ui/genesis/renderer/genesis-scene/interaction-controller"
import { createLightingController } from "@/ui/genesis/renderer/genesis-scene/lighting-controller"
import { createOverlayAggregatorController } from "@/ui/genesis/renderer/genesis-scene/overlay-aggregator"
import { createCoastlineController } from "@/ui/genesis/renderer/genesis-scene/overlay-controllers/coastline"
import { createDiseaseController } from "@/ui/genesis/renderer/genesis-scene/overlay-controllers/disease"
import { createInfrastructureController } from "@/ui/genesis/renderer/genesis-scene/overlay-controllers/infrastructure"
import {
	createLabelsController,
	earthHistoryNationOverridesEqual,
} from "@/ui/genesis/renderer/genesis-scene/overlay-controllers/labels"
import { createMeasurementController } from "@/ui/genesis/renderer/genesis-scene/overlay-controllers/measurement"
import { createMigrationRoutesController } from "@/ui/genesis/renderer/genesis-scene/overlay-controllers/migration-routes"
import { createNationBordersController } from "@/ui/genesis/renderer/genesis-scene/overlay-controllers/nation-borders"
import { createPathfindingController } from "@/ui/genesis/renderer/genesis-scene/overlay-controllers/pathfinding"
import { createRealmBordersController } from "@/ui/genesis/renderer/genesis-scene/overlay-controllers/realm-borders"
import { createRiversWindController } from "@/ui/genesis/renderer/genesis-scene/overlay-controllers/rivers-wind"
import { createSettlementsController } from "@/ui/genesis/renderer/genesis-scene/overlay-controllers/settlements"
import { createSiteSymbolsController } from "@/ui/genesis/renderer/genesis-scene/overlay-controllers/site-symbols"
import { createSolarTerminatorController } from "@/ui/genesis/renderer/genesis-scene/overlay-controllers/solar-terminator"
import { createTerrainIconsController } from "@/ui/genesis/renderer/genesis-scene/overlay-controllers/terrain-icons"
import { createWaterSymbolsController } from "@/ui/genesis/renderer/genesis-scene/overlay-controllers/water-symbols"
import { createOverlayVisibilityController } from "@/ui/genesis/renderer/genesis-scene/overlay-visibility-controller"
import { buildGenesisSceneSetup } from "@/ui/genesis/renderer/genesis-scene/scene-setup"
import { createSolarSystemController } from "@/ui/genesis/renderer/genesis-scene/solar-system-controller"
import { createTerrainController } from "@/ui/genesis/renderer/genesis-scene/terrain-controller"
import type { MapExportDependencies } from "@/ui/genesis/renderer/genesis-scene/types"
import { createViewStateController } from "@/ui/genesis/renderer/genesis-scene/view-state-controller"
import { createNationLabelPools } from "@/ui/genesis/renderer/nation-label-overlay/pool"
import { disposeScriptTextureCache } from "@/ui/genesis/renderer/nation-script-overlay"
import { sizeNebulaBackground } from "@/ui/genesis/renderer/nebula-background"
import type { ArmyOverlayData, GenesisScene } from "@/ui/genesis/renderer/types"
import type { MapBadge } from "@/ui/genesis/shared/map-badges/types"
import type { TradeFlowLayer } from "@/ui/genesis/shared/trade-flows/types"

const CONTROL_SETTLE_FRAMES = 2

export function createGenesisScene(
	canvas: HTMLCanvasElement,
	initialWorld?: SerializedGenesisWorld,
	dependencies: MapExportDependencies = {},
): GenesisScene {
	const context = buildGenesisSceneSetup(canvas)
	const {
		renderer,
		scene,
		camera,
		mapCamera,
		controls,
		mapControls,
		globeGroup,
	} = context

	const solarTerminatorController = createSolarTerminatorController(context, {
		requestRender: () => requestRender(),
	})
	const {
		rebuildSolarTerminator,
		updateSolarTerminatorLabels,
		setSolarTerminatorVisible,
		setSolarTerminatorUseMeridiem,
	} = solarTerminatorController

	const {
		rebuildTerrain,
		updateWorld,
		applyWaterMaterialForMode,
		setColorMode,
		setRegionColors,
		setDisplayColors,
		setOccupationOverlay,
		setContours,
		setParchmentVisible,
		setCoastWavesVisible,
		showTerrainPreview,
	} = createTerrainController(context, {
		rebuildOverlays: () => rebuildOverlays(),
		updateOverlayVisibility: () => updateOverlayVisibility(),
		setViewMode: (mode) => setViewMode(mode),
		syncLighting: () => syncLighting(),
		rebuildNationBorders: () => rebuildNationBorders(),
		rebuildSelectedProvinceBorder: () => rebuildSelectedProvinceBorder(),
		rebuildSettlementLabels: () => rebuildSettlementLabels(),
		emitHover: (info) => emitHover(info),
		requestRender: () => requestRender(),
		resetMapSolarTerminator: () => {
			disposeGroup(scene, context.mapSolarTerminator)
			context.mapSolarTerminator = null
		},
		resetWorldChangeScriptState: () => {
			context.heritageScripts = null
			disposeScriptTextureCache(context.nationScriptTextureCache)
			context.pendingNationScriptTextureQueue = null
			context.pendingSettlementScriptTextureQueue = null
		},
		resetHoveredRegion: () => {
			context.hoveredRegion = -1
		},
	})

	// Coastline overlay, on both the globe and the flat map. For a real
	// "Load Earth" world this is the exact Natural Earth vector data
	// (fetched once, cached, independent of any generated world). For a
	// procedurally generated world there's no real coastline to load, so
	// one is derived from the mesh's own land/ocean boundary and
	// Catmull-Rom-smoothed (see deriveCoastlineFromWorld) — computed lazily
	// (only when the overlay is actually toggled on) and cached per world
	// instance so toggling or map-longitude changes don't recompute it.
	const coastlineController = createCoastlineController(context, {
		requestRender: () => requestRender(),
		updateOverlayVisibility: () => updateOverlayVisibility(),
	})
	const setCoastlineOverlayVisible = coastlineController.setVisible

	const riversWindController = createRiversWindController(context, {
		rebuildOverlays: () => rebuildOverlays(),
	})
	const { setWindArrows, setRivers, setRiversVisible } = riversWindController

	const waterSymbolsController = createWaterSymbolsController(context, {
		rebuildOverlays: () => rebuildOverlays(),
	})
	const { setWaterSymbols } = waterSymbolsController

	const siteSymbolsController = createSiteSymbolsController(context, {
		rebuildOverlays: () => rebuildOverlays(),
	})
	const { setSiteSymbols } = siteSymbolsController

	const terrainIconsController = createTerrainIconsController(context, {
		setCoastWavesVisible: (visible) => setCoastWavesVisible(visible),
		updateOverlayVisibility: () => updateOverlayVisibility(),
		requestRender: () => requestRender(),
	})
	const { setTerrainIcons } = terrainIconsController

	const orgLabelPools = createNationLabelPools(() => requestRender())

	const animationLoopController = createAnimationLoopController(context, {
		stepFocusTween: () => stepFocusTween(),
		stepPulse: () => stepPulse(),
		stepSolarSystemFocusTween: () => stepSolarSystemFocusTween(),
		renderSolarSystemView: () => renderSolarSystemView(),
		updateSolarTerminatorLabels: (radius) =>
			updateSolarTerminatorLabels(radius),
	})
	const { requestRender, syncAnimationState } = animationLoopController

	function updateMapCameraFrustum() {
		const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight)
		const mapAspect = 2
		let halfW: number
		let halfH: number
		if (aspect > mapAspect) {
			halfH = 1.15
			halfW = halfH * aspect
		} else {
			halfW = 2.3
			halfH = halfW / aspect
		}
		mapCamera.left = -halfW
		mapCamera.right = halfW
		mapCamera.top = halfH
		mapCamera.bottom = -halfH
		mapCamera.updateProjectionMatrix()
	}

	const realmBordersController = createRealmBordersController(context, {
		requestRender: () => requestRender(),
		updateOverlayVisibility: () => updateOverlayVisibility(),
	})
	const setRealmBorders = realmBordersController.setRealmBorders

	const diseaseController = createDiseaseController(context, {
		updateOverlayVisibility: () => updateOverlayVisibility(),
		requestRender: () => requestRender(),
	})
	const { setDisease } = diseaseController

	const settlementsController = createSettlementsController(context, {
		requestRender: () => requestRender(),
		updateOverlayVisibility: () => updateOverlayVisibility(),
		rebuildMerchantShips: () => infrastructureController.rebuildShips(),
	})
	const {
		rebuildSettlementOverlay,
		rebuildEu4SettlementOverlay,
		setSettlements,
		setSettlementsVisible,
		setEu4Settlements,
		setEu4SettlementsVisible,
	} = settlementsController

	const labelsController = createLabelsController(context, {
		requestRender: () => requestRender(),
		updateOverlayVisibility: () => updateOverlayVisibility(),
	})
	const {
		rebuildNationLabels,
		rebuildSettlementLabels,
		setLabelMode,
		setNationNames,
		setDynastyNames,
		setCultureNames,
		setHeritageNames,
		setReligionNames,
		setSettlementLabels,
		setEarthHistoryLabelPartitions,
	} = labelsController

	const nationBordersController = createNationBordersController(context, {
		requestRender: () => requestRender(),
		updateOverlayVisibility: () => updateOverlayVisibility(),
	})
	const {
		getWorldForBorders,
		rebuildNationBorders,
		rebuildSelectedProvinceBorder,
		setNationFillColorForRawId,
		setNationOccupationStripeColorForRawId,
		setNationBordersVisible,
		setSelectedProvince,
	} = nationBordersController

	const cameraFocusController = createCameraFocusController(context, {
		requestRender: () => requestRender(),
		syncAnimationState: () => syncAnimationState(),
		setSelectedProvince: (provinceId) => setSelectedProvince(provinceId),
		getWorldForBorders: () => getWorldForBorders(),
		rebuildTerrain: () => rebuildTerrain(),
		rebuildOverlays: () => rebuildOverlays(),
	})
	const {
		focusOnProvince,
		stepPulse,
		stepFocusTween,
		setMapCenterLongitude,
		setMapProjectionLatitude,
		commitMapCenterLongitude,
	} = cameraFocusController

	const solarSystemController = createSolarSystemController(context, {
		requestRender: () => requestRender(),
		syncAnimationState: () => syncAnimationState(),
		updateOverlayVisibility: () => updateOverlayVisibility(),
	})
	const {
		renderSolarSystemView,
		stepSolarSystemFocusTween,
		focusOnSystemBody,
		setMoonOrbitOverlay,
		updateMoonOrbitOverlay,
		updateMoonOrbitDay,
		setSolarSystemActive,
		setSolarSystemOverlay,
		updateSolarSystemOverlay,
		updateSolarSystemDay,
		setSolarSystemSpinHours,
		setSolarSystemFocusChangeHandler,
		clearSolarSystemFocus,
		setNebulaBackgroundSeed,
	} = solarSystemController

	const interactionController = createInteractionController(context, {
		setSelectedProvince: (provinceId) => setSelectedProvince(provinceId),
		focusOnSystemBody: (address, opts) => focusOnSystemBody(address, opts),
	})
	const {
		setHoveredRegion,
		emitHover,
		clearHover,
		updateHover,
		handlePointerDown,
		handleClick,
		handleSolarSystemDoubleClick,
		setHoverHandler,
		setClickHandler,
	} = interactionController

	const exportController = createExportController(context, {
		requestRender: () => requestRender(),
		setMapCenterLongitude: (longitudeDeg) =>
			setMapCenterLongitude(longitudeDeg),
		buildMapTerrainIcons: () => terrainIconsController.buildMap(),
		finishHeraldry: () => labelsController.finishHeraldry(),
		mapExportDependencies: dependencies,
	})
	const { exportMapPng } = exportController

	const infrastructureController = createInfrastructureController(context, {
		requestRender: () => requestRender(),
		updateOverlayVisibility: () => updateOverlayVisibility(),
	})
	const rebuildTradeRouteOverlay = infrastructureController.rebuild
	const setInfrastructure = infrastructureController.setInfrastructure
	const setInfrastructureVisible =
		infrastructureController.setInfrastructureVisible

	const migrationRoutesController = createMigrationRoutesController(context, {
		requestRender: () => requestRender(),
		updateOverlayVisibility: () => updateOverlayVisibility(),
	})
	const { setMigrationRoutes } = migrationRoutesController

	function setArmies(data: ArmyOverlayData | null) {
		context.armiesData = data
		settlementsController.pitchArmyCamps()
		requestRender()
	}

	function setWarDamage(damage: ReadonlyMap<number, WarDamage>) {
		context.warDamage = damage
		settlementsController.scarTowns()
	}

	function setTradeFlows(layer: TradeFlowLayer | null) {
		context.tradeFlowLayer = layer
		requestRender()
	}

	const overlayVisibilityController = createOverlayVisibilityController(
		context,
		{ requestRender: () => requestRender() },
	)
	const { updateOverlayVisibility } = overlayVisibilityController

	const overlayAggregatorController = createOverlayAggregatorController(
		context,
		{
			syncAnimationState: () => syncAnimationState(),
			rebuildCoastline: () => coastlineController.rebuild(),
			rebuildSolarTerminator: () => rebuildSolarTerminator(),
			rebuildWindArrows: () => riversWindController.rebuildWindArrows(),
			rebuildWaterSymbols: () => waterSymbolsController.rebuild(),
			rebuildSiteSymbols: () => siteSymbolsController.rebuild(),
			rebuildTerrainIcons: () => terrainIconsController.rebuild(),
			rebuildRivers: () => riversWindController.rebuildRivers(),
			applyWaterMaterialForMode: (mode) => applyWaterMaterialForMode(mode),
			rebuildNationBorders: () => rebuildNationBorders(),
			rebuildSelectedProvinceBorder: () => rebuildSelectedProvinceBorder(),
			rebuildRealmBorders: () => realmBordersController.rebuild(),
			rebuildDisease: () => diseaseController.rebuild(),
			rebuildSettlementOverlay: () => rebuildSettlementOverlay(),
			rebuildEu4SettlementOverlay: () => rebuildEu4SettlementOverlay(),
			rebuildTradeRouteOverlay: () => rebuildTradeRouteOverlay(),
			rebuildMigrationRoutes: () => migrationRoutesController.rebuild(),
			rebuildLabels: () => labelsController.rebuildAll(),
			updateOverlayVisibility: () => updateOverlayVisibility(),
		},
	)
	const { rebuildOverlays } = overlayAggregatorController

	const viewStateController = createViewStateController(context, {
		updateOverlayVisibility: () => updateOverlayVisibility(),
		syncAnimationState: () => syncAnimationState(),
		rebuildOverlays: () => rebuildOverlays(),
		rebuildTerrainIcons: () => terrainIconsController.rebuild(),
		rebuildNationBorders: () => rebuildNationBorders(),
		rebuildNationLabels: () => rebuildNationLabels(),
		rebuildTerrain: () => rebuildTerrain(),
		rebuildSolarTerminator: () => rebuildSolarTerminator(),
		earthHistoryNationOverridesEqual,
	})
	const {
		setEarthHistoryNationOverride,
		setOrganizationHighlight,
		setViewMode,
		setGridVisible,
		setElevationVisible,
		projectToScreen,
	} = viewStateController
	function setWeatherBadges(badges: MapBadge[] | null) {
		context.weatherBadges = badges
		requestRender()
	}
	function setPointBadges(badges: MapBadge[] | null) {
		context.pointBadges = badges
		requestRender()
	}

	if (initialWorld) {
		updateWorld(initialWorld)
	} else {
		requestRender()
	}

	function resize() {
		const w = canvas.clientWidth
		const h = canvas.clientHeight
		camera.aspect = w / h
		camera.updateProjectionMatrix()
		updateMapCameraFrustum()
		renderer.setSize(w, h, false)
		for (const mat of context.coastlineMaterials) mat.resolution.set(w, h)
		for (const rivers of [context.globeRivers, context.mapRivers])
			if (rivers) rivers.material.uniforms.viewportHeight.value = h
		for (const mat of context.pulseMaterials) mat.resolution.set(w, h)
		for (const mat of context.infrastructureMaterials) mat.resolution.set(w, h)
		for (const mat of context.nationBorderMaterials) mat.resolution.set(w, h)
		sizeNebulaBackground({ mesh: context.nebulaBackground, renderer })
		if (context.selectedProvince >= 0) rebuildSelectedProvinceBorder()
		requestRender()
	}

	updateMapCameraFrustum()

	canvas.addEventListener("pointermove", updateHover)
	canvas.addEventListener("pointerleave", clearHover)
	canvas.addEventListener("pointerdown", handlePointerDown)
	canvas.addEventListener("pointerup", handleClick)
	canvas.addEventListener("dblclick", handleSolarSystemDoubleClick)
	controls.addEventListener("start", () => {
		context.globeControlsInteracting = true
		context.globeControlActivityFrames = CONTROL_SETTLE_FRAMES
		requestRender()
	})
	controls.addEventListener("change", () => {
		context.globeControlActivityFrames = CONTROL_SETTLE_FRAMES
		requestRender()
	})
	controls.addEventListener("end", () => {
		context.globeControlsInteracting = false
		context.globeControlActivityFrames = CONTROL_SETTLE_FRAMES
		requestRender()
	})
	mapControls.addEventListener("start", () => {
		context.mapControlsInteracting = true
		context.mapControlActivityFrames = CONTROL_SETTLE_FRAMES
		requestRender()
	})
	mapControls.addEventListener("change", () => {
		context.mapControlActivityFrames = CONTROL_SETTLE_FRAMES
		requestRender()
	})
	mapControls.addEventListener("end", () => {
		context.mapControlsInteracting = false
		context.mapControlActivityFrames = CONTROL_SETTLE_FRAMES
		requestRender()
	})

	const { dispose } = createDisposeController(context, {
		disposeAnimationLoop: () => animationLoopController.dispose(),
		removeEventListeners: () => {
			canvas.removeEventListener("pointermove", updateHover)
			canvas.removeEventListener("pointerleave", clearHover)
			canvas.removeEventListener("pointerdown", handlePointerDown)
			canvas.removeEventListener("pointerup", handleClick)
			canvas.removeEventListener("dblclick", handleSolarSystemDoubleClick)
		},
		disposeLabelPools: () => labelsController.disposePools(),
		disposeTerrainIcons: () => terrainIconsController.dispose(),
		disposeDisease: () => diseaseController.dispose(),
		orgLabelPools,
	})

	const { setMeasureLine } = createMeasurementController(context, {
		requestRender: () => requestRender(),
	})
	const { setPathfindingOverlay } = createPathfindingController(context, {
		requestRender: () => requestRender(),
	})

	// Sun is fixed at +X. The globe spins (Z) for time-of-day and tilts (Y)
	// for obliquity. orbitGroup gets the obliquity tilt only so orbit rings
	// stay in the ecliptic plane regardless of the planet's rotation. See
	// lighting-controller.ts.
	const lightingController = createLightingController(context, {
		requestRender: () => requestRender(),
		rebuildSolarTerminator: () => rebuildSolarTerminator(),
	})
	const {
		setAtmospherePressure,
		setSunPosition,
		setSunDirection,
		syncLighting,
		setFullAmbient,
	} = lightingController

	return {
		dispose: () => {
			animationLoopController.dispose()
			void solarSystemController.finishCompilation().then(dispose)
		},
		resize,
		updateWorld,
		showTerrainPreview,
		exportMapPng,
		setColorMode,
		setRegionColors,
		setDisplayColors,
		setNationFillColorForRawId,
		setNationOccupationStripeColorForRawId,
		setOccupationOverlay,
		setContours,
		setParchmentVisible,
		setHoveredRegion,
		setNationBordersVisible,
		setEarthHistoryNationOverride,
		setOrganizationHighlight,
		setViewMode,
		setGridVisible,
		setWeatherBadges,
		setPointBadges,
		setMapCenterLongitude,
		setMapProjectionLatitude,
		commitMapCenterLongitude,
		setHoverHandler,
		setClickHandler,
		setMeasureLine,
		setPathfindingOverlay,
		projectToScreen,
		getGlobeCameraDir(): [number, number, number] | null {
			if (context.currentViewMode !== "globe") return null
			const p = camera.position
			if (p.x === 0 && p.y === 0 && p.z === 0) return null
			// Transform camera world position into globe-body space so the
			// dot-product visibility test matches particle positions (body space).
			globeGroup.updateWorldMatrix(true, false)
			const bodyPos = p
				.clone()
				.applyMatrix4(globeGroup.matrixWorld.clone().invert())
			return [bodyPos.x, bodyPos.y, bodyPos.z]
		},
		setWindArrows,
		setWaterSymbols,
		setSiteSymbols,
		setTerrainIcons,
		setRivers,
		setRiversVisible,
		setRealmBorders,
		setDisease,
		setSettlements,
		setSettlementsVisible,
		setEu4Settlements,
		setEu4SettlementsVisible,
		setInfrastructure,
		setInfrastructureVisible,
		setMigrationRoutes,
		setArmies,
		setWarDamage,
		setTradeFlows,
		setLabelMode,
		setNationNames,
		setDynastyNames,
		setCultureNames,
		setHeritageNames,
		setReligionNames,
		setEarthHistoryLabelPartitions,
		setSettlementLabels,
		setElevationVisible,
		setSunPosition,
		setSunDirection,
		setSolarTerminatorUseMeridiem,
		setSolarTerminatorVisible,
		setAtmospherePressure,
		setClouds(display) {
			context.clouds.setDisplay(display)
			updateOverlayVisibility()
		},
		setCoastlineOverlayVisible,
		setFullAmbient,
		focusOnProvince,
		setMoonOrbitOverlay,
		updateMoonOrbitOverlay,
		updateMoonOrbitDay,
		setSolarSystemActive,
		setSolarSystemOverlay,
		updateSolarSystemOverlay,
		updateSolarSystemDay,
		setSolarSystemSpinHours,
		focusOnSystemBody,
		setSolarSystemFocusChangeHandler,
		clearSolarSystemFocus,
		setNebulaBackgroundSeed,
	}
}
