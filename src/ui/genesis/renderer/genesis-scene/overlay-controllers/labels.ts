import type { HeritageScript } from "@/model/society/script"
import { SCRIPT } from "@/model/society/script"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { LabelMode } from "@/ui/genesis/controls/OverlayControls"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { HERALDRY_OVERLAY } from "@/ui/genesis/renderer/heraldry-overlay"
import { addMapSlideClones } from "@/ui/genesis/renderer/map-export"
import { EARTH_HISTORY_LABEL_SCALE_CURVE } from "@/ui/genesis/renderer/nation-label-overlay/constants"
import {
	buildGlobeNationLabels,
	buildMapNationLabels,
} from "@/ui/genesis/renderer/nation-label-overlay/nation-labels"
import {
	buildGlobeHeritageLabels,
	buildGlobePartitionLabels,
	buildMapHeritageLabels,
	buildMapPartitionLabels,
} from "@/ui/genesis/renderer/nation-label-overlay/partition-labels"
import {
	createNationLabelPools,
	disposePool,
} from "@/ui/genesis/renderer/nation-label-overlay/pool"
import {
	buildGlobeSettlementLabels,
	buildMapSettlementLabels,
} from "@/ui/genesis/renderer/nation-label-overlay/settlement-labels"
import { SETTLEMENT_LETTERING } from "@/ui/genesis/renderer/nation-label-overlay/settlement-lettering"
import {
	buildGlobeNationScripts,
	buildMapNationScripts,
	createNationScriptPools,
	createPendingNationScriptTextureQueue,
	disposeNationScriptPools,
} from "@/ui/genesis/renderer/nation-script-overlay"
import { SETTLEMENT_SCRIPT } from "@/ui/genesis/renderer/settlement-script-overlay"
import { SIGIL_OVERLAY } from "@/ui/genesis/renderer/sigil-overlay"
import type {
	EarthHistoryNationOverride,
	HistoryLabelPartitions,
	SettlementLabelData,
} from "@/ui/genesis/renderer/types"
import { RELIGION_SIGILS } from "@/ui/genesis/shared/religion-sigils"
import { SETTLEMENT_SITES } from "@/ui/genesis/shared/settlement-sites"
import { HERALDRY_NATION } from "@/ui/heraldry/nation"

export function stringArraysEqual(
	a: readonly (string | null)[] | null,
	b: readonly (string | null)[] | null,
): boolean {
	if (a === b) return true
	if (!a || !b || a.length !== b.length) return false
	for (let i = 0; i < a.length; i++) {
		if (a[i] !== b[i]) return false
	}
	return true
}

function numberArraysEqual(
	a: ArrayLike<number> | null,
	b: ArrayLike<number> | null,
): boolean {
	if (a === b) return true
	if (!a || !b || a.length !== b.length) return false
	for (let i = 0; i < a.length; i++) {
		if (a[i] !== b[i]) return false
	}
	return true
}

export function earthHistoryNationOverridesEqual(
	a: EarthHistoryNationOverride | null,
	b: EarthHistoryNationOverride | null,
): boolean {
	if (a === b) return true
	if (!a || !b) return false
	return (
		numberArraysEqual(a.assignment, b.assignment) &&
		numberArraysEqual(a.seeds, b.seeds) &&
		stringArraysEqual(a.names, b.names) &&
		numberArraysEqual(a.colors, b.colors)
	)
}

function earthHistoryLabelPartitionsEqual(
	a: HistoryLabelPartitions | null,
	b: HistoryLabelPartitions | null,
): boolean {
	if (a === b) return true
	if (!a || !b) return false
	return (
		a.culture.count === b.culture.count &&
		a.religion.count === b.religion.count &&
		numberArraysEqual(a.culture.assignment, b.culture.assignment) &&
		numberArraysEqual(a.religion.assignment, b.religion.assignment) &&
		stringArraysEqual(a.culture.names, b.culture.names) &&
		stringArraysEqual(a.religion.names, b.religion.names) &&
		stringArraysEqual(a.religion.families, b.religion.families)
	)
}

export interface LabelsControllerDeps {
	requestRender: () => void
	updateOverlayVisibility: () => void
}

export function createLabelsController(
	ctx: GenesisContext,
	deps: LabelsControllerDeps,
) {
	// create-genesis-scene.ts also owns a permanently-null-const org-name
	// label overlay (globeOrgLabel/mapOrgLabel, orgLabelPools) that
	// rebuildNationLabels used to `.clear()` here -- always a no-op since
	// that const is never reassigned anywhere in the file (pre-existing,
	// out of scope for this split). Dropped from the relocated function
	// rather than duplicating dead state into this controller too;
	// create-genesis-scene.ts's updateOverlayVisibility/dispose still read
	// their own copy, unaffected.
	const nationLabelPools = createNationLabelPools(deps.requestRender)
	const heraldryOverlay = HERALDRY_OVERLAY.create({
		requestRender: deps.requestRender,
	})
	const sigilOverlay = SIGIL_OVERLAY.create()
	const nationScriptPools = createNationScriptPools()
	const settlementLabelPools = createNationLabelPools(deps.requestRender)
	const cultureLabelPools = createNationLabelPools(deps.requestRender)
	const heritageLabelPools = createNationLabelPools(deps.requestRender)
	const religionLabelPools = createNationLabelPools(deps.requestRender)
	const labelCullingEnabled = true

	function getHeritageScripts(
		world: SerializedGenesisWorld,
	): Map<number, HeritageScript> {
		if (ctx.heritageScripts) return ctx.heritageScripts
		const scripts = new Map<number, HeritageScript>()
		if (world.heritages?.languageSeeds) {
			for (
				let heritageIdx = 0;
				heritageIdx < world.heritages.count;
				heritageIdx++
			) {
				scripts.set(
					heritageIdx,
					SCRIPT.spawn({
						languageSeed: world.heritages.languageSeeds[heritageIdx],
					}),
				)
			}
		}
		ctx.heritageScripts = scripts
		return scripts
	}

	function rebuildNationLabels() {
		if (ctx.currentOrgHighlight) {
			// Org map mode shows no labels at all -- neither the underlying
			// nation names/scripts nor the org's own name label -- keeping the
			// recolored territory clean.
			if (ctx.globeNationScripts) ctx.globeGroup.remove(ctx.globeNationScripts)
			if (ctx.mapNationScripts) ctx.scene.remove(ctx.mapNationScripts)
			ctx.pendingNationScriptTextureQueue = null
			ctx.globeNationScripts = null
			ctx.mapNationScripts = null
			ctx.globeNationLabels?.clear()
			ctx.mapNationLabels?.clear()
			deps.requestRender()
			return
		}
		if (ctx.globeNationScripts) ctx.globeGroup.remove(ctx.globeNationScripts)
		if (ctx.mapNationScripts) ctx.scene.remove(ctx.mapNationScripts)
		ctx.pendingNationScriptTextureQueue = null
		ctx.globeNationScripts = null
		ctx.mapNationScripts = null
		// Earth-imported worlds skip procedural nation/government generation
		// entirely (see derive-province-society.ts), so ctx.currentWorld.nations
		// is genuinely undefined there -- only bail when there's neither a
		// real procedural nations object NOR an earth-history override to
		// build a shadow one from.
		if (
			!ctx.currentWorld ||
			(!ctx.currentWorld.nations && !ctx.earthHistoryNationOverride)
		) {
			ctx.globeNationLabels?.clear()
			ctx.mapNationLabels?.clear()
			deps.requestRender()
			return
		}
		const showNationLabels = ctx.labelMode.nations || ctx.labelMode.dynasty
		if (!showNationLabels && !ctx.labelMode.heraldry) {
			ctx.globeNationLabels?.clear()
			ctx.mapNationLabels?.clear()
			deps.requestRender()
			return
		}
		// Earth-imported worlds always show real nation names when scrubbing
		// earth-history, regardless of the dynasty label toggle -- dynasty
		// data isn't part of this engine's scope (see foldedStateToNationInfo,
		// which does track rulers, just not dynastic succession trees).
		const placedWorld = SETTLEMENT_SITES.place(ctx.currentWorld)
		const worldForLabels = ctx.earthHistoryNationOverride
			? {
					...placedWorld,
					nations: {
						...placedWorld.nations,
						assignment: ctx.earthHistoryNationOverride.assignment,
						seeds: ctx.earthHistoryNationOverride.seeds,
						// nationProvinceCount (nation-label-overlay.ts) uses
						// nations.size[id] directly -- without a positive-length
						// check -- as label font-scale input, only falling back to
						// scanning `assignment` when size[id] isn't a positive
						// number. Leaving the stale procedural size array in place
						// (like sovereign for borders, see rebuildNationBorders)
						// would size labels by the wrong nation's province count.
						// An empty array makes size[id] undefined for every id,
						// forcing the correct assignment-scan fallback.
						size: new Int32Array(0),
					},
				}
			: placedWorld
		const labelNames = ctx.earthHistoryNationOverride
			? ctx.earthHistoryNationOverride.names
			: ctx.labelMode.dynasty
				? ctx.dynastyNames
				: ctx.nationNames
		if (!labelNames) {
			ctx.globeNationLabels?.clear()
			ctx.mapNationLabels?.clear()
			deps.requestRender()
			return
		}
		// Real historical province-count distributions are far more skewed
		// than the procedural generator's (e.g. Ming's 113 provinces vs. a
		// 1-province German principality, same era) -- the default label
		// scale curve compressed large real empires together almost
		// indistinguishably, so Earth-imported worlds use a wider curve. See
		// EARTH_HISTORY_LABEL_SCALE_CURVE's doc comment.
		const labelScaleCurve = ctx.earthHistoryNationOverride
			? EARTH_HISTORY_LABEL_SCALE_CURVE
			: undefined
		ctx.globeNationLabels = buildGlobeNationLabels(
			worldForLabels,
			labelNames,
			ctx.camera,
			nationLabelPools.globe,
			labelCullingEnabled,
			ctx.elevationVisible,
			labelScaleCurve,
			ctx.globeNationLabels ?? undefined,
		)
		ctx.mapNationLabels = buildMapNationLabels(
			worldForLabels,
			labelNames,
			ctx.currentMapCenterLongitudeDeg,
			ctx.currentMapProjectionLatitudeDeg,
			nationLabelPools.map,
			labelCullingEnabled,
			labelScaleCurve,
			ctx.mapNationLabels ?? undefined,
		)
		if (ctx.globeNationLabels.parent !== ctx.globeGroup)
			ctx.globeGroup.add(ctx.globeNationLabels)
		if (ctx.mapNationLabels) {
			if (!labelCullingEnabled) addMapSlideClones(ctx.mapNationLabels)
			if (ctx.mapMesh) ctx.mapNationLabels.position.copy(ctx.mapMesh.position)
			if (ctx.mapNationLabels.parent !== ctx.scene)
				ctx.scene.add(ctx.mapNationLabels)
		}
		if (
			!ctx.currentWorld.isEarthImport &&
			showNationLabels &&
			ctx.labelMode.script &&
			ctx.currentWorld.heritages &&
			ctx.currentWorld.cultures &&
			labelNames
		) {
			ctx.pendingNationScriptTextureQueue =
				createPendingNationScriptTextureQueue()
			const scripts = getHeritageScripts(ctx.currentWorld)
			ctx.globeNationScripts = buildGlobeNationScripts(
				worldForLabels,
				labelNames,
				scripts,
				ctx.nationScriptTextureCache,
				ctx.pendingNationScriptTextureQueue,
				nationScriptPools.globe,
				labelCullingEnabled,
				ctx.elevationVisible,
			)
			ctx.mapNationScripts = buildMapNationScripts(
				worldForLabels,
				labelNames,
				scripts,
				ctx.nationScriptTextureCache,
				ctx.pendingNationScriptTextureQueue,
				ctx.currentMapCenterLongitudeDeg,
				ctx.currentMapProjectionLatitudeDeg,
				nationScriptPools.map,
				labelCullingEnabled,
			)
			if (ctx.globeNationScripts) ctx.globeGroup.add(ctx.globeNationScripts)
			if (ctx.mapNationScripts) {
				if (ctx.mapMesh)
					ctx.mapNationScripts.position.copy(ctx.mapMesh.position)
				ctx.scene.add(ctx.mapNationScripts)
			}
		}
		heraldryOverlay.update({
			groups: [ctx.globeNationLabels, ctx.mapNationLabels],
			names:
				ctx.earthHistoryNationOverride?.names ?? ctx.nationNames ?? labelNames,
			colors:
				ctx.earthHistoryNationOverride?.colors ??
				ctx.currentWorld?.nations?.colors ??
				null,
			shape: HERALDRY_NATION.shapeForTechLevel(
				ctx.currentWorld?.params.targetTechLevel,
			),
			showHeraldry: ctx.labelMode.heraldry,
			showNames: showNationLabels,
			showScript: ctx.globeNationScripts !== null,
			parchment: ctx.parchmentVisible,
		})
		deps.updateOverlayVisibility()
	}

	function rebuildSettlementLabels() {
		const currentWorld = ctx.currentWorld
		const labels = ctx.settlementLabels
		const locations = labels?.locations ?? currentWorld?.settlementRegions
		if (!currentWorld || !locations || !ctx.labelMode.settlements || !labels) {
			ctx.globeSettlementLabels?.clear()
			ctx.mapSettlementLabels?.clear()
			deps.requestRender()
			return
		}
		const world = {
			...SETTLEMENT_SITES.place(currentWorld),
			settlementRegions: locations,
		}
		ctx.globeSettlementLabels = buildGlobeSettlementLabels(
			world,
			labels,
			ctx.camera,
			settlementLabelPools.globe,
			labelCullingEnabled,
			ctx.elevationVisible,
			ctx.globeSettlementLabels ?? undefined,
		)
		ctx.mapSettlementLabels = buildMapSettlementLabels(
			world,
			labels,
			ctx.currentMapCenterLongitudeDeg,
			ctx.currentMapProjectionLatitudeDeg,
			settlementLabelPools.map,
			labelCullingEnabled,
			ctx.mapSettlementLabels ?? undefined,
		)
		for (const group of [ctx.globeSettlementLabels, ctx.mapSettlementLabels])
			SETTLEMENT_LETTERING.apply({ group, parchment: ctx.parchmentVisible })
		if (ctx.globeSettlementLabels.parent !== ctx.globeGroup) {
			ctx.globeGroup.add(ctx.globeSettlementLabels)
		}
		if (ctx.mapSettlementLabels) {
			if (!labelCullingEnabled) addMapSlideClones(ctx.mapSettlementLabels)
			if (ctx.mapMesh)
				ctx.mapSettlementLabels.position.copy(ctx.mapMesh.position)
			if (ctx.mapSettlementLabels.parent !== ctx.scene)
				ctx.scene.add(ctx.mapSettlementLabels)
		}
		const settlementScriptsEnabled =
			ctx.labelMode.script &&
			!world.isEarthImport &&
			!!world.heritages &&
			!!world.cultures
		ctx.pendingSettlementScriptTextureQueue = null
		SETTLEMENT_SCRIPT.update({
			groups: [ctx.globeSettlementLabels, ctx.mapSettlementLabels],
			world,
			names: labels.names,
			scripts: settlementScriptsEnabled
				? getHeritageScripts(world)
				: new Map<number, HeritageScript>(),
			enabled: settlementScriptsEnabled,
		})
		deps.updateOverlayVisibility()
	}

	function rebuildCultureLabels() {
		if (!ctx.currentWorld || !ctx.labelMode.culture) {
			ctx.globeCultureLabels?.clear()
			ctx.mapCultureLabels?.clear()
			deps.requestRender()
			return
		}

		const earthCulture = ctx.earthHistoryLabelPartitions?.culture
		if (!earthCulture && (!ctx.currentWorld.cultures || !ctx.cultureNames)) {
			ctx.globeCultureLabels?.clear()
			ctx.mapCultureLabels?.clear()
			deps.requestRender()
			return
		}

		const names = earthCulture
			? earthCulture.names
			: (ctx.cultureNames as string[])
		const partitionCount = earthCulture
			? earthCulture.count
			: ctx.currentWorld.cultures!.count
		const getPartition = earthCulture
			? (p: number) => earthCulture.assignment[p] ?? -1
			: (p: number) => ctx.currentWorld!.cultures!.assignment[p] ?? -1
		const scaleCurve = earthCulture
			? EARTH_HISTORY_LABEL_SCALE_CURVE
			: undefined

		ctx.globeCultureLabels = buildGlobePartitionLabels(
			ctx.currentWorld,
			names,
			partitionCount,
			getPartition,
			ctx.camera,
			cultureLabelPools.globe,
			labelCullingEnabled,
			ctx.elevationVisible,
			scaleCurve,
			ctx.globeCultureLabels ?? undefined,
		)
		ctx.mapCultureLabels = buildMapPartitionLabels(
			ctx.currentWorld,
			names,
			partitionCount,
			getPartition,
			ctx.currentMapCenterLongitudeDeg,
			ctx.currentMapProjectionLatitudeDeg,
			cultureLabelPools.map,
			labelCullingEnabled,
			scaleCurve,
			ctx.mapCultureLabels ?? undefined,
		)
		if (ctx.globeCultureLabels.parent !== ctx.globeGroup)
			ctx.globeGroup.add(ctx.globeCultureLabels)
		if (ctx.mapCultureLabels) {
			if (ctx.mapMesh) ctx.mapCultureLabels.position.copy(ctx.mapMesh.position)
			if (ctx.mapCultureLabels.parent !== ctx.scene)
				ctx.scene.add(ctx.mapCultureLabels)
		}
		deps.updateOverlayVisibility()
	}

	function rebuildReligionLabels() {
		const earthReligion = ctx.earthHistoryLabelPartitions?.religion
		if (
			!ctx.currentWorld ||
			!ctx.labelMode.religion ||
			(!earthReligion && (!ctx.currentWorld.religions || !ctx.religionNames))
		) {
			sigilOverlay.update({
				groups: [],
				names: [],
				families: [],
				visible: false,
			})
			ctx.globeReligionLabels?.clear()
			ctx.mapReligionLabels?.clear()
			deps.requestRender()
			return
		}
		const names = earthReligion
			? earthReligion.names
			: (ctx.religionNames as string[])
		const partitionCount = earthReligion
			? earthReligion.count
			: ctx.currentWorld.religions!.count
		const getPartition = earthReligion
			? (p: number) => earthReligion.assignment[p] ?? -1
			: (p: number) => ctx.currentWorld!.religions!.assignment[p] ?? -1
		const scaleCurve = earthReligion
			? EARTH_HISTORY_LABEL_SCALE_CURVE
			: undefined

		ctx.globeReligionLabels = buildGlobePartitionLabels(
			ctx.currentWorld,
			names,
			partitionCount,
			getPartition,
			ctx.camera,
			religionLabelPools.globe,
			labelCullingEnabled,
			ctx.elevationVisible,
			scaleCurve,
			ctx.globeReligionLabels ?? undefined,
		)
		ctx.mapReligionLabels = buildMapPartitionLabels(
			ctx.currentWorld,
			names,
			partitionCount,
			getPartition,
			ctx.currentMapCenterLongitudeDeg,
			ctx.currentMapProjectionLatitudeDeg,
			religionLabelPools.map,
			labelCullingEnabled,
			scaleCurve,
			ctx.mapReligionLabels ?? undefined,
		)
		sigilOverlay.update({
			groups: [ctx.globeReligionLabels, ctx.mapReligionLabels],
			names,
			visible: ctx.labelMode.sigils,
			families: earthReligion
				? earthReligion.families
				: names.map((name, id) =>
						RELIGION_SIGILS.family({
							world: ctx.currentWorld,
							religionId: id,
							religionKey: name,
							earthFamilies: null,
						}),
					),
		})
		if (ctx.globeReligionLabels.parent !== ctx.globeGroup) {
			ctx.globeGroup.add(ctx.globeReligionLabels)
		}
		if (ctx.mapReligionLabels) {
			if (ctx.mapMesh) ctx.mapReligionLabels.position.copy(ctx.mapMesh.position)
			if (ctx.mapReligionLabels.parent !== ctx.scene)
				ctx.scene.add(ctx.mapReligionLabels)
		}
		deps.updateOverlayVisibility()
	}

	function rebuildHeritageLabels() {
		if (
			!ctx.currentWorld?.heritages ||
			!ctx.labelMode.heritage ||
			!ctx.heritageNames
		) {
			ctx.globeHeritageLabels?.clear()
			ctx.mapHeritageLabels?.clear()
			deps.requestRender()
			return
		}
		ctx.globeHeritageLabels = buildGlobeHeritageLabels(
			ctx.currentWorld,
			ctx.heritageNames,
			ctx.camera,
			heritageLabelPools.globe,
			labelCullingEnabled,
			ctx.elevationVisible,
			ctx.globeHeritageLabels ?? undefined,
		)
		ctx.mapHeritageLabels = buildMapHeritageLabels(
			ctx.currentWorld,
			ctx.heritageNames,
			ctx.currentMapCenterLongitudeDeg,
			ctx.currentMapProjectionLatitudeDeg,
			heritageLabelPools.map,
			labelCullingEnabled,
			ctx.mapHeritageLabels ?? undefined,
		)
		if (ctx.globeHeritageLabels.parent !== ctx.globeGroup) {
			ctx.globeGroup.add(ctx.globeHeritageLabels)
		}
		if (ctx.mapHeritageLabels) {
			if (ctx.mapMesh) ctx.mapHeritageLabels.position.copy(ctx.mapMesh.position)
			if (ctx.mapHeritageLabels.parent !== ctx.scene)
				ctx.scene.add(ctx.mapHeritageLabels)
		}
		deps.updateOverlayVisibility()
	}

	function rebuildAll() {
		rebuildNationLabels()
		rebuildSettlementLabels()
		rebuildCultureLabels()
		rebuildHeritageLabels()
		rebuildReligionLabels()
	}

	function setLabelMode(mode: LabelMode) {
		if (ctx.labelMode === mode) return
		ctx.labelMode = mode
		rebuildAll()
	}

	function setNationNames(names: string[] | null) {
		if (stringArraysEqual(ctx.nationNames, names)) return
		ctx.nationNames = names
		rebuildNationLabels()
	}

	function setDynastyNames(names: string[] | null) {
		if (stringArraysEqual(ctx.dynastyNames, names)) return
		ctx.dynastyNames = names
		rebuildNationLabels()
	}

	function setCultureNames(names: string[] | null) {
		if (stringArraysEqual(ctx.cultureNames, names)) return
		ctx.cultureNames = names
		rebuildCultureLabels()
	}

	function setHeritageNames(names: string[] | null) {
		if (stringArraysEqual(ctx.heritageNames, names)) return
		ctx.heritageNames = names
		rebuildHeritageLabels()
	}

	function setReligionNames(names: string[] | null) {
		if (stringArraysEqual(ctx.religionNames, names)) return
		ctx.religionNames = names
		rebuildReligionLabels()
	}

	function setSettlementLabels(labels: SettlementLabelData | null) {
		const previous = ctx.settlementLabels
		if (
			stringArraysEqual(previous?.names ?? null, labels?.names ?? null) &&
			numberArraysEqual(
				previous?.locations ?? null,
				labels?.locations ?? null,
			) &&
			numberArraysEqual(
				previous?.provinceCounts ?? null,
				labels?.provinceCounts ?? null,
			)
		)
			return
		ctx.settlementLabels = labels
		rebuildSettlementLabels()
	}

	function setEarthHistoryLabelPartitions(
		partitions: HistoryLabelPartitions | null,
	) {
		if (
			earthHistoryLabelPartitionsEqual(
				ctx.earthHistoryLabelPartitions,
				partitions,
			)
		)
			return
		ctx.earthHistoryLabelPartitions = partitions
		rebuildCultureLabels()
		rebuildReligionLabels()
	}

	function disposePools() {
		heraldryOverlay.dispose()
		sigilOverlay.dispose()
		SETTLEMENT_SCRIPT.dispose([
			settlementLabelPools.globe,
			settlementLabelPools.map,
		])
		disposePool(nationLabelPools.globe)
		disposePool(nationLabelPools.map)
		disposeNationScriptPools(nationScriptPools)
		disposePool(settlementLabelPools.globe)
		disposePool(settlementLabelPools.map)
		disposePool(cultureLabelPools.globe)
		disposePool(cultureLabelPools.map)
		disposePool(heritageLabelPools.globe)
		disposePool(heritageLabelPools.map)
		disposePool(religionLabelPools.globe)
		disposePool(religionLabelPools.map)
	}

	return {
		getHeritageScripts,
		rebuildNationLabels,
		rebuildSettlementLabels,
		rebuildAll,
		setLabelMode,
		setNationNames,
		setDynastyNames,
		setCultureNames,
		setHeritageNames,
		setReligionNames,
		setSettlementLabels,
		setEarthHistoryLabelPartitions,
		finishHeraldry: heraldryOverlay.finish,
		disposePools,
	}
}
