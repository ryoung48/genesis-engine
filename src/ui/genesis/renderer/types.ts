import type * as THREE from "three"
import type { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js"
import type { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js"
import type { Text } from "troika-three-text"
import type { MoonBody } from "@/model/celestial/moons/types"
import type { WindArrowData } from "@/model/climate/weather/wind/types"
import type { RiverVertex } from "@/model/geography/terrain/rivers/types"
import type {
	Eu4ProvinceBorderGeometry,
	Eu4ProvinceFillGeometry,
} from "@/model/history/earth/data-source/types"
import type { CampaignFrame } from "@/model/history/record/campaign/types"
import type { WarDamage } from "@/model/history/record/war-damage/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { SerializedRouteKind } from "@/model/society/infrastructure/transport/types"
import type { MigrationRoutes } from "@/model/society/migration/types"
import type {
	SerializedGenesisWorld,
	SerializedNetwork,
} from "@/model/worker-protocol/types"
import type { LabelMode } from "@/ui/genesis/controls/OverlayControls"
import type {
	ColorForRawId,
	ElevationKmForLonLat,
} from "@/ui/genesis/political/eu4-nation-fill-overlay"
import type { CloudDisplay } from "@/ui/genesis/renderer/clouds/types"
import type { ContourDisplay } from "@/ui/genesis/renderer/contours/types"
import type { PreparedGeometry } from "@/ui/genesis/renderer/geometry-preparation/types"
import type {
	OpenStrand,
	RiverGround,
} from "@/ui/genesis/renderer/river-mouths/types"
import type { Country } from "@/ui/genesis/renderer/settlement-sprawl/camps/types"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import type { DiseaseOverlay } from "@/ui/genesis/shared/disease-display/types"
import type { FrontierRealms } from "@/ui/genesis/shared/frontier-realms/types"
import type { MapBadge } from "@/ui/genesis/shared/map-badges/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"
import type { TerrainIconSource } from "@/ui/genesis/shared/terrain-icons/types"
import type { TradeFlowLayer } from "@/ui/genesis/shared/trade-flows/types"
import type {
	OrbitAddress,
	SolarSystemOverlayParams,
} from "@/ui/genesis/solar-system/overlay"

export type { WindArrowData }

export interface DotSymbolData {
	r_xyz: Float32Array
	key: Uint8Array
	side: Int8Array
}

export interface SiteSymbolSet {
	data: DotSymbolData
	colors: readonly number[]
	radiusScales: readonly number[]
}

export type GenesisViewMode = "globe" | "map"

export interface MapCloudMeshInput {
	mapMeshGeometry: THREE.BufferGeometry
	material: THREE.Material
}

export interface BuildGlobeWindArrowsInput {
	data: WindArrowData
	viewMode: GenesisViewMode
	elevationVisible: boolean
}

export interface BuildMapWindArrowsInput {
	data: WindArrowData
	viewMode: GenesisViewMode
	projectionLatitudeDeg: number
}

export interface BuildGlobeDotsInput {
	data: DotSymbolData
	colors: readonly number[]
	radiusScales: readonly number[]
	radiusRad: number
	globeRadius: number
	viewMode: GenesisViewMode
}

export interface BuildMapDotsInput {
	data: DotSymbolData
	colors: readonly number[]
	radiusScales: readonly number[]
	radiusRad: number
	mapDepth: number
	viewMode: GenesisViewMode
	projectionLatitudeDeg: number
}

export interface BuildMigrationRoutesInput {
	routes: MigrationRoutes
	seeds: Int32Array
	r_xyz: Float32Array
	elevation: Float32Array | null
	canvasSize: [number, number]
	centerLongitudeDeg: number
	projectionLatitudeDeg: number
	viewMode: GenesisViewMode
	parchment: boolean
}

export interface MigrationRoutePalette {
	early: string
	late: string
	label: string
	labelHalo: string
	labelFont: string
}

export interface MigrationLabelInput {
	text: string
	aspect: number
	palette: MigrationRoutePalette
}

export interface TrunkCurveInput {
	controls: THREE.Vector3[]
	halfWidths: number[]
	shades: number[]
	spherical: boolean
}

export interface TrunkCurve {
	points: THREE.Vector3[]
	halfWidths: number[]
	shades: number[]
}

export interface ArrowBuffers {
	positions: number[]
	colors: number[]
	indices: number[]
}

export interface TrunkArrowInput {
	curve: TrunkCurve
	spherical: boolean
	scale: number
	buffers: ArrowBuffers
	palette: MigrationRoutePalette
}

export interface ArrowMeshInput {
	buffers: ArrowBuffers
	depthTest: boolean
}

export interface TrunkAnchor {
	globe: THREE.Vector3
	map: THREE.Vector3
	halfWidth: number
}

export interface ArmyOverlayData extends CampaignFrame {
	colors: Map<number, readonly [number, number, number]>
}

export interface MigrationRoutesOverlay {
	globe: THREE.Group
	map: THREE.Group
}

export interface FocusOnProvinceOptions {
	// [JUSTIFICATION] Callers can use the standard focus animation duration.
	durationMs?: number
	// [JUSTIFICATION] Callers can use the standard focus distance.
	distanceScale?: number
	// [JUSTIFICATION] Province focus is the default when no nation pulse is requested.
	pulseTarget?: "nation" | "province"
	// [JUSTIFICATION] Active rebels need a controller-based outline while the map keeps owner-based borders.
	pulseAssignment?: Int32Array
}

export interface BorderPulseParams {
	province: number
	target: "nation" | "province"
	assignment: Int32Array | null
}

export type CloudBandStyle =
	| "cloudy"
	| "banded"
	| "venusian"
	| "brown-dwarf-l"
	| "brown-dwarf-t"
	| "brown-dwarf-y"

export type BrownDwarfClass = "L" | "T" | "Y"

export type BrownDwarfGlowInput = {
	spectralClass: BrownDwarfClass
	subtype: number
	// [JUSTIFICATION] Experiment swatches can override the class color.
	color?: string
}

export type BrownDwarfGlow = {
	color: string
	haloTint: THREE.Color
	haloOpacity: number
	lightIntensity: number
}

export type NeutronJetsInput = {
	color: THREE.Color
	starRadius: number
	beamLength: number
}

export type NeutronJets = {
	group: THREE.Group
	dispose(): void
}

export type StarGlowMaterialInput = {
	tint: THREE.Color
	strength: number
}

export type CloudBandPalette = {
	top: THREE.Color
	bot: THREE.Color
	mid1: THREE.Color
	mid2: THREE.Color
	mid3: THREE.Color
	bandWarm: THREE.Color
	bandCream: THREE.Color
	bandDark: THREE.Color
}

export type CloudBandPaletteInput = {
	hex: number
}

export type CloudBandMaterialInput = {
	seed: number
	palette: CloudBandPalette
	style: CloudBandStyle
}

export interface GenesisHoverInfo {
	region: number
	longitude: number
	latitude: number
	clientX: number
	clientY: number
}

export interface RiverData {
	lines: RiverVertex[][]
	maxFlow: number
	minFlow: number
	byRegime: boolean
}

export interface RiverStyle {
	color: number | string
	dash: { dashSize: number; gapSize: number } | null
}

interface RiverPlaceParams {
	point: Vec3
	elevation: number
}

export interface StrandsParams {
	rivers: RiverData
	world: RiverGround
}

interface BuildRiversParams {
	rivers: RiverData
	world: GroundHeightsParams["world"] & RiverGround
	canvas: HTMLCanvasElement
	/** One colour for every river, or null for water */
	ink: string | null
}

export interface GroundHeightsParams {
	strand: OpenStrand
	world: Pick<SerializedGenesisWorld, "mesh" | "elevation">
}

export interface RiverMeshParams extends BuildRiversParams {
	/** Height of the ground under each point of a strand */
	heightsOf: (strand: OpenStrand) => number[]
	place: (params: RiverPlaceParams) => Vec3
}

export interface BuildGlobeRiversParams extends BuildRiversParams {
	elevationVisible: boolean
}

export interface BuildMapRiversParams extends BuildRiversParams {
	centerLongitudeDeg: number
	projectionLatitudeDeg: number
}

/** One international organization's current territory while its wiki page
 * is open -- only drives the map-name label now (a single org-name label in
 * place of member nations' own labels, sized by total member province
 * count via nation-label-overlay.ts's buildGlobe/MapPartitionLabels).
 * Territory *coloring* is handled entirely at region level in GenesisView's
 * regionColors (see withOrgHighlight there) rather than a separate mesh
 * overlay -- the real EU4 province-polygon triangulation
 * (eu4-province-borders-fills.json) only covers ~85% of provinces, so a
 * mesh built from it always left gaps showing whatever was underneath;
 * region-level painting has no such coverage gap. */
export interface OrgHighlightSpec {
	orgId: string
	name: string
	/** Compact province indexes (world.provinces space) for the org's full
	 * territory -- keys the partition label. */
	memberProvinceCompactIndexes: Set<number>
}

export interface RealmBorderLayer {
	regionRealm: Int32Array
	color: readonly [number, number, number]
	linewidth: number
	dashed: boolean
	// [JUSTIFICATION] Tier layers draw every realm change, including against unowned land; only district layers restrict drawing to boundaries within one group.
	regionGroup: Int32Array | null
	markerRegions: Int32Array
	markerColor: readonly [number, number, number]
	globeMarkerSize: number
	mapMarkerRadius: number
}

export interface CreateBorderLinesParams {
	positions: number[]
	layer: RealmBorderLayer
	canvas: HTMLCanvasElement
	dashSize: number
}

export interface RealmBordersSpec {
	world: SerializedGenesisWorld
	layers: RealmBorderLayer[]
}

export interface MapMeasurementLabelParams {
	anchors: [number, number, number][]
	project: GenesisScene["projectToScreen"]
	width: number
	height: number
}

export interface GenesisScene {
	showTerrainPreview(geometry: PreparedGeometry): void
	dispose(): void
	resize(): void
	updateWorld(world: SerializedGenesisWorld | null): void
	exportMapPng(options: {
		width: number
		centerLongitudeDeg?: number
		onProgress?: (percent: number, label: string) => void
	}): Promise<Blob>
	setColorMode(mode: ColorMode): void
	setRegionColors(colors: Float32Array | null): void
	setDisplayColors(mode: ColorMode, colors: Float32Array | null): void
	setNationFillColorForRawId(
		fn: ((rawId: number) => [number, number, number] | null) | null,
	): void
	setNationOccupationStripeColorForRawId(
		fn: ((rawId: number) => [number, number, number] | null) | null,
	): void
	setOccupationOverlay(overlay: Float32Array | null): void
	setHoveredRegion(region: number | null): void
	setNationBordersVisible(visible: boolean): void
	setEarthHistoryNationOverride(
		override: EarthHistoryNationOverride | null,
	): void
	/** Pass null to clear the highlight (e.g. no org wiki page open). */
	setOrganizationHighlight(spec: OrgHighlightSpec | null): void
	setViewMode(mode: GenesisViewMode): void
	setGridVisible(visible: boolean): void
	setWeatherBadges(badges: MapBadge[] | null): void
	setPointBadges(badges: MapBadge[] | null): void
	setMapCenterLongitude(longitudeDeg: number): void
	setMapProjectionLatitude(latitudeDeg: number): void
	commitMapCenterLongitude(): void
	setHoverHandler(
		handler: ((info: GenesisHoverInfo | null) => void) | null,
	): void
	setClickHandler(handler: ((info: GenesisHoverInfo) => void) | null): void
	setMeasureLine(
		startXYZ: [number, number, number] | null,
		endXYZ: [number, number, number] | null,
	): void
	setPathfindingOverlay(
		pathRegions: number[] | null,
		startXYZ: [number, number, number] | null,
		endXYZ: [number, number, number] | null,
	): void
	projectToScreen(
		xyz: [number, number, number],
		lonOffsetRad?: number,
	): [number, number] | null
	setRivers(data: RiverData | null): void
	setRiversVisible(visible: boolean): void
	setRealmBorders(spec: RealmBordersSpec | null): void
	setDisease(overlay: DiseaseOverlay | null): void
	setSunPosition(
		month: number,
		obliquityDeg: number,
		timeOfDay: number,
		hoursPerDay: number,
	): void
	setSunDirection(x: number, y: number, z: number, hoursPerDay: number): void
	setSolarTerminatorUseMeridiem(enabled: boolean): void
	setSolarTerminatorVisible(visible: boolean): void
	setAtmospherePressure(pressureBar: number): void
	setClouds(display: CloudDisplay): void
	setContours(contours: ContourDisplay): void
	setParchmentVisible(visible: boolean): void
	setCoastlineOverlayVisible(visible: boolean): void
	setFullAmbient(enabled: boolean): void
	focusOnProvince(provinceId: number, opts?: FocusOnProvinceOptions): void
	setSettlements(params: SetSettlementsParams): void
	setSettlementsVisible(visible: boolean): void
	setEu4Settlements(
		lats: Float32Array | null,
		lons: Float32Array | null,
		population: Float32Array | null,
		provinceIds: Int32Array | null,
		capitalProvinceIds: ReadonlySet<number>,
		indices: number[],
		styles: readonly SettlementStyle[],
		country: Country | null,
		realms: FrontierRealms | null,
	): void
	setEu4SettlementsVisible(visible: boolean): void
	setInfrastructure(edges: SerializedNetwork | null): void
	setInfrastructureVisible(visible: boolean): void
	setMigrationRoutes(routes: MigrationRoutes | null): void
	setArmies(data: ArmyOverlayData | null): void
	setWarDamage(damage: ReadonlyMap<number, WarDamage>): void
	setTradeFlows(layer: TradeFlowLayer | null): void
	setLabelMode(mode: LabelMode): void
	setNationNames(names: string[] | null): void
	setDynastyNames(names: string[] | null): void
	setCultureNames(names: string[] | null): void
	setHeritageNames(names: string[] | null): void
	setReligionNames(names: string[] | null): void
	setEarthHistoryLabelPartitions(
		partitions: HistoryLabelPartitions | null,
	): void
	setSettlementLabels(labels: SettlementLabelData | null): void
	setElevationVisible(visible: boolean): void
	setWindArrows(data: WindArrowData | null): void
	setWaterSymbols(data: DotSymbolData | null): void
	setSiteSymbols(set: SiteSymbolSet | null): void
	setTerrainIcons(params: SetTerrainIconsParams): void
	setMoonOrbitOverlay(
		moons: MoonBody[] | null,
		planetRadiusKm: number,
		day: number,
		showGrid: boolean,
		gridSpacing: number,
		showEllipticalOrbits: boolean,
	): void
	updateMoonOrbitOverlay(
		moons: MoonBody[] | null,
		planetRadiusKm: number,
		showGrid: boolean,
		gridSpacing: number,
		showEllipticalOrbits: boolean,
	): void
	updateMoonOrbitDay(day: number): void
	/** Unit vector pointing from origin toward the camera (globe mode only, null in map mode). */
	getGlobeCameraDir(): [number, number, number] | null
	/** Enter or exit the solar-system view (hides the globe/map, shows the star system). */
	setSolarSystemActive(active: boolean): void
	setSolarSystemOverlay(params: SolarSystemOverlayParams | null): void
	updateSolarSystemOverlay(params: SolarSystemOverlayParams | null): void
	/** Tints the solar-system nebula backdrop toward the given system's own
	 * seed-derived hue -- call alongside setSolarSystemOverlay. */
	setNebulaBackgroundSeed(seed: number): void
	updateSolarSystemDay(day: number): void
	/** Spins every body/moon mesh around its own axis for the solar-system
	 * view's rotation clock - independent of updateSolarSystemDay. */
	setSolarSystemSpinHours(hours: number): void
	/** Enters the solar-system view if needed, then animates the camera to
	 * frame the addressed node (a star, one of its bodies, or a body's
	 * moon). */
	focusOnSystemBody(address: OrbitAddress, opts?: { durationMs?: number }): void
	clearSolarSystemFocus(): void
	/** Notifies the caller whenever the solar-system focus target changes for
	 * any reason (GPS button, double-click, ...), so React state (e.g. the
	 * clock knobs' reference body) can stay in sync even when the change
	 * originated from a renderer-internal event like a canvas double-click. */
	setSolarSystemFocusChangeHandler(
		handler: ((address: OrbitAddress) => void) | null,
	): void
}

export interface HistoryLabelPartitions {
	culture: { assignment: Int32Array; count: number; names: string[] }
	religion: {
		assignment: Int32Array
		count: number
		names: string[]
		families: (string | null)[]
	}
}

export interface BuildStripeMeshParams {
	positions: Float32Array
	colors: Float32Array
	mask: Float32Array
	stripeVertexShader: string
	stripeFragmentShader: string
	visible: boolean
}

export interface RotateForProjectionParams {
	x: number
	y: number
	z: number
	centerLongitude: number
	centerLatitude: number
}

export interface SplitMapPointsParams {
	points: THREE.Vector3[]
	halfWidth: number
	repeatWidth: number
}

export interface CreateLineSegmentsParams {
	positions: number[]
	color: number
	opacity: number
	visible: boolean
	opts?: { lineWidth?: number; resolution?: readonly [number, number] }
}

export interface BuildGlobeRealSettlementsParams {
	lats: Float32Array
	lons: Float32Array
	populations: Float32Array
	provinceIds: Int32Array
	capitalProvinceIds: ReadonlySet<number>
	indices: number[]
}

export interface BuildMapRealSettlementsParams {
	lats: Float32Array
	lons: Float32Array
	populations: Float32Array
	provinceIds: Int32Array
	capitalProvinceIds: ReadonlySet<number>
	indices: number[]
	centerLongitudeDeg: number
	projectionLatitudeDeg: number
}

export interface CollectEu4NationBorderMapPositionsParams {
	geometry: Eu4ProvinceBorderGeometry
	realIdToNation: Map<number, number>
	nation: number
	centerLongitudeDeg: number
	projectionLatitudeDeg: number
	z: number
}

export interface CollectEu4ProvinceBorderMapPositionsParams {
	geometry: Eu4ProvinceBorderGeometry
	provinceRealId: number
	centerLongitudeDeg: number
	projectionLatitudeDeg: number
	z: number
}

export interface BuildEu4SelectedProvinceBorderGlobeParams {
	geometry: Eu4ProvinceBorderGeometry
	provinceRealId: number
	viewMode: GenesisViewMode
	radius: number
	resolution: readonly [number, number]
	opts: { color: number; opacity: number; lineWidth: number }
}

export interface BuildEu4SelectedProvinceBorderMapParams {
	geometry: Eu4ProvinceBorderGeometry
	provinceRealId: number
	centerLongitudeDeg: number
	projectionLatitudeDeg: number
	viewMode: GenesisViewMode
	z: number
	resolution: readonly [number, number]
	opts: { color: number; opacity: number; lineWidth: number }
}

export interface BuildEu4NationFillGlobeParams {
	geometry: Eu4ProvinceFillGeometry
	colorForRawId: ColorForRawId
	viewMode: GenesisViewMode
	visible: boolean
	radius: number
	elevationKmForLonLat?: ElevationKmForLonLat
}

export interface BuildEu4NationFillMapParams {
	geometry: Eu4ProvinceFillGeometry
	colorForRawId: ColorForRawId
	centerLongitudeDeg: number
	projectionLatitudeDeg: number
	viewMode: GenesisViewMode
	visible: boolean
	z: number
	elevationKmForLonLat?: ElevationKmForLonLat
}

export interface BuildEu4OccupationStripesGlobeParams {
	geometry: Eu4ProvinceFillGeometry
	colorForRawId: ColorForRawId
	viewMode: GenesisViewMode
	visible: boolean
	radius: number
}

export interface BuildEu4OccupationStripesMapParams {
	geometry: Eu4ProvinceFillGeometry
	colorForRawId: ColorForRawId
	centerLongitudeDeg: number
	projectionLatitudeDeg: number
	viewMode: GenesisViewMode
	visible: boolean
	z: number
}

export interface CollectNationBorderMapPositionsParams {
	world: SerializedGenesisWorld
	nation: number
	centerLongitudeDeg: number
	projectionLatitudeDeg: number
	zBoost: number
}

export interface CollectProvinceBorderMapPositionsParams {
	world: SerializedGenesisWorld
	province: number
	centerLongitudeDeg: number
	projectionLatitudeDeg: number
	zBoost: number
}

export interface BuildSelectedProvinceBorderGlobeParams {
	world: SerializedGenesisWorld
	province: number
	viewMode: GenesisViewMode
	elevationVisible: boolean
	opts?: {
		color?: number
		radiusBoost?: number
		opacity?: number
		lineWidth?: number
		resolution?: readonly [number, number]
	}
}

export interface BuildSelectedProvinceBorderMapParams {
	world: SerializedGenesisWorld
	province: number
	centerLongitudeDeg: number
	projectionLatitudeDeg: number
	viewMode: GenesisViewMode
	opts?: {
		color?: number
		opacity?: number
		zBoost?: number
		lineWidth?: number
		resolution?: readonly [number, number]
	}
}

export interface BuildGlobeSettlementsParams {
	capitalProvinces: ReadonlySet<number>
	world: SerializedGenesisWorld
	locations: Int32Array
	urbanPop: Float32Array
	elevationVisible: boolean
	routeEndpoints: ReadonlySet<number>
}
export interface SettlementExistsParams {
	pop: number
	leaderLevel: number
	province: number
	routeEndpoints: ReadonlySet<number>
}
export interface SetTerrainIconsParams {
	source: TerrainIconSource | null
	visible: boolean
}
export interface SetSettlementsParams {
	country: Country | null
	/** Architecture by province. */
	styles: readonly SettlementStyle[]
	capitalProvinces: ReadonlySet<number>
	urbanPop: Float32Array | null
	routeEndpoints: ReadonlySet<number>
	/** Null where no one holds the land yet. */
	realms: FrontierRealms | null
}

export interface SettlementLabelData {
	names: string[]
	locations: Int32Array | null
	provinceCounts: Uint32Array | null
}
export interface BuildMapSettlementsParams {
	capitalProvinces: ReadonlySet<number>
	routeEndpoints: ReadonlySet<number>
	world: SerializedGenesisWorld
	locations: Int32Array
	urbanPop: Float32Array
	centerLongitudeDeg: number
	projectionLatitudeDeg: number
}

export interface EarthHistoryNationOverride {
	assignment: Int32Array
	seeds: Int32Array
	names: string[]
	colors: Float32Array
}

export interface TradeRoutePositionRequest {
	network: SerializedNetwork
	r_xyz: Float32Array
	elevation: Float32Array
	elevationVisible: boolean
	centerLongitudeDeg: number
	projectionLatitudeDeg: number
}
export type TradeRoutePositionSet = Record<SerializedRouteKind, Float32Array>
export interface TradeRouteDetailBuildParams {
	group: THREE.Group
	positions: Float32Array
	material: LineMaterial
	dashSource: LineSegmentsGeometry | null
}
export interface SettlementViewport {
	camera: THREE.PerspectiveCamera | THREE.OrthographicCamera
	frustum: THREE.Frustum
	width: number
	height: number
}
export interface SettlementMarkerCullingParams {
	group: THREE.Group | null
	viewport: SettlementViewport
	visibility: Map<string, boolean>
	rises: Map<string, LabelShift>
}
/** How far a name stands from its usual place beside a dot, across and up the view. */
export interface LabelShift {
	across: number
	up: number
}
export interface LetterParams {
	group: THREE.Group | null
	parchment: boolean
}
export interface SyncRouteLinesParams {
	materials: readonly LineMaterial[]
	camera: THREE.PerspectiveCamera | THREE.OrthographicCamera
	/** Height of the view, in pixels. */
	height: number
	/** Whether towns spread into houses, which come with roads of their own. */
	townsSpread: boolean
}
export interface RaiseLabelParams {
	label: THREE.Object3D
	shift: LabelShift
}
export interface SettlementLabelCullingParams {
	group: THREE.Group | null
	camera: THREE.PerspectiveCamera | THREE.OrthographicCamera
	/** World size of one pixel of the view. */
	pixel: number
	visibility: ReadonlyMap<string, boolean>
	rises: ReadonlyMap<string, LabelShift>
}
export interface FarParams {
	/** In world space. */
	position: THREE.Vector3
	camera: THREE.Camera
}
export interface SettlementLabelViewportParams {
	group: THREE.Group | null
	frustum: THREE.Frustum
}
export interface SettlementOverlayFrameParams {
	camera: SettlementViewport["camera"]
	markers: (THREE.Group | null)[]
	labels: THREE.Group | null
}
export interface TradeRouteCorridorEdge {
	neighbor: number
	kind: SerializedRouteKind
	key: string
}
export interface TradeRouteCorridorStart {
	region: number
	edge: TradeRouteCorridorEdge
}
export interface TradeRoutePositions {
	globe: TradeRoutePositionSet
	map: TradeRoutePositionSet
}
export interface TradeRouteWorkerRequest {
	requestId: number
	request: TradeRoutePositionRequest
}
export interface TradeRouteWorkerResponse {
	requestId: number
	positions: TradeRoutePositions
}

export interface SetNameLabelOpacityInput {
	label: Text
	leader: THREE.Line
	opacity: number
}

export interface ApplyLakeShoresParams {
	meshObject: THREE.Mesh | null
	faceToRegion: Int32Array
	world: SerializedGenesisWorld
	occupationOverlay: Float32Array | null
}

export interface CameraPixelParams {
	camera: THREE.Camera
	height: number
}
export interface WorldPerPixelParams {
	renderer: THREE.WebGLRenderer
	camera: THREE.Camera
}

export interface FaceDirectionsParams {
	geometry: THREE.BufferGeometry
	face: number
}
