import type React from "react"
import type { StationKind } from "@/model/celestial/galaxy/stations/types"
import type { MoonBody, MoonOrbitRange } from "@/model/celestial/moons/types"
import { ORBIT_BODY } from "@/model/celestial/orbit-body"
import type {
	AtmosphereProfile,
	SeismologyProfile,
	TectonicType,
	TideLock,
} from "@/model/celestial/orbit-body/types"
import type { BiosphereProfile } from "@/model/celestial/planet/biosphere/types"
import { TEMPERATURE } from "@/model/celestial/planet/environment/temperature"
import type {
	FinalizeTemperatureInput,
	TemperatureFinalizeResult,
} from "@/model/celestial/planet/environment/temperature/types"
import type {
	OrbitingStation,
	SystemBody,
} from "@/model/celestial/system/types"
import type { SurfaceTidesBreakdown } from "@/model/climate/ocean/tides/tidal-schedule/types"
import type { StatEntry } from "@/ui/components/composites/EditableStatValue"
import { TraceTooltipContent } from "@/ui/components/composites/TraceTooltipContent"
import { Slider } from "@/ui/components/primitives/Slider"
import { Tooltip } from "@/ui/components/primitives/Tooltip"
import type { SliderDef } from "@/ui/genesis/generation/sliders"
import { techLevelColor } from "@/ui/genesis/shared/colors/tech-level"
import type { UnitSystem } from "@/ui/genesis/shared/ui-format"
import {
	formatCompactNumber,
	formatDistance,
	formatTemperatureDelta,
	rgbToCss,
} from "@/ui/genesis/shared/ui-format"
import {
	classificationSwatchColor,
	orbitZoneSwatchColor,
} from "@/ui/genesis/solar-system/overlay/constants"
import { PlanetDetails } from "@/ui/wiki/climate-preview/PlanetDetails"
import {
	atmosphereSwatchColor,
	axialTiltSwatchColor,
	biosphereSwatchColor,
	compositionSwatchColor,
	eccentricitySwatchColor,
	habitabilitySwatchColor,
	hydrosphereSwatchColor,
	moonOrbitRangeSwatchColor,
	rotationSwatchColor,
	sizeSwatchColor,
} from "@/ui/wiki/stats/galaxy/galaxy-body-distributions"
import {
	updateBodyDiameter,
	updateBodyOrbitalDistance,
	updateMoonDiameter,
	updateMoonSemiMajorAxis,
} from "@/ui/wiki/stats/orbit/body-mutations"
import {
	buildPressureAtmosphereProfile,
	describeTemperatureK,
	formatAtmosphereHazard,
	formatAtmosphereLabelParts,
	formatAtmosphereSuffix,
	formatAvgTempValue,
	formatBiosphereLabelParts,
	formatClassificationLabel,
	formatDays,
	formatHabitabilityValue,
	formatHours,
	formatHydrosphereValuePrefix,
	formatHydrosphereValueSuffix,
	formatPressureBar,
	habitabilityCategoryLabel,
	temperatureSwatchColor,
} from "@/ui/wiki/stats/orbit/formatters"
import { buildSeismologyStats } from "@/ui/wiki/stats/orbit/seismology-stats"
import {
	massColor,
	orbitalPeriodColor,
} from "@/ui/wiki/stats/orbit/stat-colors"
import { TechLevelJump } from "@/ui/wiki/stats/orbit/TechLevelJump"
import {
	buildDayLengthStats,
	buildDirectionalAngleEditorConfig,
	buildSubstellarLonStat,
} from "@/ui/wiki/stats/orbit/tide-lock-stats"

interface OrbitalShapeEditorParams {
	eccentricity: number
	perihelionDeg: number
	onSetEccentricity: (value: number) => void
	onSetPerihelion: (value: number) => void
}

function buildOrbitalShapeEditor(
	params: OrbitalShapeEditorParams,
): NonNullable<StatEntry["editor"]> {
	return {
		label: "Eccentricity",
		value: params.eccentricity,
		min: 0,
		max: 0.9,
		step: 0.001,
		display: params.eccentricity.toFixed(4),
		set: params.onSetEccentricity,
		content: (
			<div className="flex w-44 flex-col gap-3 px-1 pt-0.5 pb-2">
				<Slider
					label="Eccentricity"
					value={params.eccentricity.toFixed(4)}
					min={0}
					max={0.9}
					step={0.001}
					inputValue={params.eccentricity}
					onChange={params.onSetEccentricity}
				/>
				<Slider
					label="Perihelion"
					value={`${params.perihelionDeg.toFixed(1)}°`}
					min={0}
					max={360}
					step={1}
					inputValue={params.perihelionDeg}
					onChange={params.onSetPerihelion}
				/>
			</div>
		),
	}
}

// Ported from galaxy-gen's OrbitTooltips.tsx TemperatureTooltip -- the mean-
// temperature permutation breakdown (TEMPERATURE.trace's on-demand, not
// eagerly computed, so this only runs when a detail panel actually renders
// it -- see that function's own doc for why). Returns undefined whenever any
// input needed to run the trace isn't known yet (e.g. albedo/greenhouse not
// yet rolled, or luminosity/AU not threaded through for this card).
function buildTemperatureTraceTooltips(params: {
	luminositySol?: number
	orbitalDistanceAU?: number
	eccentricity: number
	albedo?: number
	greenhouseFactor?: number
	hydrosphereCode?: number
	pressureBar?: number
	axialTiltDeg: number
	orbitalPeriodDays: number
	siderealDayHours: number
	tideLock?: TideLock | null
	seismologyTotal?: number
	group?: string
}):
	| {
			mean: React.ReactNode
			delta: React.ReactNode
			/** Live analytic estimate from the same current inputs -- lets callers
			 * show headline numbers that stay in sync with tuned sliders instead of
			 * the generation-time stored estimate. */
			estimate: TemperatureFinalizeResult
	  }
	| undefined {
	if (
		params.luminositySol === undefined ||
		params.orbitalDistanceAU === undefined
	)
		return undefined
	if (params.albedo === undefined || params.greenhouseFactor === undefined)
		return undefined
	const { mean, delta } = TEMPERATURE.trace({
		luminositySol: params.luminositySol,
		orbitalDistanceAU: params.orbitalDistanceAU,
		eccentricity: params.eccentricity,
		albedo: params.albedo,
		greenhouseFactor: params.greenhouseFactor,
		hydrosphereCode: params.hydrosphereCode ?? 0,
		pressureBar: params.pressureBar ?? 0,
		axialTiltDeg: params.axialTiltDeg,
		orbitalPeriodDays: params.orbitalPeriodDays,
		siderealDayHours: params.siderealDayHours,
		tideLock: params.tideLock,
		seismologyTotal: params.seismologyTotal ?? 0,
		group: (params.group ?? "terrestrial") as FinalizeTemperatureInput["group"],
	})
	const finalMeanC =
		mean.baseline + mean.trace.reduce((sum, entry) => sum + entry.value, 0)
	const finalDeltaC =
		delta.baseline + delta.trace.reduce((sum, entry) => sum + entry.value, 0)
	const estimate = TEMPERATURE.finalize({
		luminositySol: params.luminositySol,
		orbitalDistanceAU: params.orbitalDistanceAU,
		eccentricity: params.eccentricity,
		albedo: params.albedo,
		greenhouseFactor: params.greenhouseFactor,
		hydrosphereCode: params.hydrosphereCode ?? 0,
		pressureBar: params.pressureBar ?? 0,
		axialTiltDeg: params.axialTiltDeg,
		orbitalPeriodDays: params.orbitalPeriodDays,
		siderealDayHours: params.siderealDayHours,
		tideLock: params.tideLock,
		seismologyTotal: params.seismologyTotal ?? 0,
		group: (params.group ?? "terrestrial") as FinalizeTemperatureInput["group"],
	})
	const highC = estimate.high - 273.15
	const lowC = estimate.low - 273.15
	return {
		estimate,
		mean: (
			<TraceTooltipContent
				title="Temperature Estimate"
				trace={[
					{
						value: mean.baseline,
						description: `baseline (${(mean.baseline + 273.15).toFixed(0)}K reference)`,
					},
					...mean.trace,
				]}
				formatValue={(value) => `${value > 0 ? "+" : ""}${value.toFixed(1)}°C`}
				finalLabel="Estimated Mean"
				finalValue={finalMeanC}
				colorScheme="temperature"
			/>
		),
		delta: (
			<TraceTooltipContent
				title="Temperature Δ Factors"
				trace={delta.trace}
				formatValue={(value) => `${value > 0 ? "+" : ""}${value.toFixed(1)}°C`}
				finalLabel="Final Δ"
				finalValue={finalDeltaC}
				footerEntries={[
					{
						colorValue: highC,
						description: "Estimated High",
						valueLabel: `${highC.toFixed(1)}°C`,
					},
					{
						colorValue: lowC,
						description: "Estimated Low",
						valueLabel: `${lowC.toFixed(1)}°C`,
					},
				]}
				colorScheme="temperature"
			/>
		),
	}
}

function buildGroupClassStat(
	group: string | undefined,
	classification: string | undefined,
): StatEntry[] {
	if (!group) return []
	const groupLabel = formatClassificationLabel(group)
	const classLabel = classification
		? formatClassificationLabel(classification)
		: undefined
	return [
		{
			label: "Class",
			value: classLabel ?? groupLabel,
			swatchColor:
				classificationSwatchColor(classification ?? group) ?? "#94a3b8",
		},
	]
}

function buildAtmosphereStat(
	atmosphere: AtmosphereProfile | null | undefined,
): StatEntry {
	const parts = formatAtmosphereLabelParts(atmosphere)
	const hazard = formatAtmosphereHazard(atmosphere)
	return {
		label: "Atmosphere",
		value: parts.base,
		swatchColor: atmosphereSwatchColor(atmosphere?.code) ?? "#94a3b8",
		valueAction: parts.qualifier ? (
			hazard ? (
				<span>
					{" ("}
					<Tooltip content={hazard} position="top" align="end">
						<span className="cursor-help border-b border-dotted border-slate-300">
							{parts.qualifier}
						</span>
					</Tooltip>
					{")"}
				</span>
			) : (
				` (${parts.qualifier})`
			)
		) : undefined,
	}
}

const STATION_LABELS: Record<StationKind, string> = {
	mining: "Mining Town",
	fuel: "Fuel Station",
	trade: "Trade Hub",
	military: "Military Outpost",
	science: "Science Outpost",
	habitat: "Habitat",
	independent: "Independent Station",
	pirate: "Pirate Haven",
}

function buildPopulationStat(population: number | undefined): StatEntry[] {
	return population === undefined
		? []
		: [{ label: "Population", value: formatCompactNumber(population) }]
}

function buildStationStats(
	stations: OrbitingStation[] | undefined,
): StatEntry[] {
	return (stations ?? []).map(({ kind, population }) => ({
		label: STATION_LABELS[kind],
		value: `${formatCompactNumber(population)} people`,
	}))
}

function buildBodyStats({
	group,
	classification,
	sizeClass,
	semiMajorAxis,
	orbitalPeriodDays,
	dayLength,
	eccentricity,
	inclinationDeg,
	axialTiltDeg,
	diameterKm,
	radiusEditor,
	massKg,
	gravityG,
	substellarLonStat,
	densityEarthRelative,
	densityDescription,
	atmosphereStat,
	landCoverage,
	hydrosphereCode,
	landCoverageEditor,
	unitSystem,
	greenhouseFactor,
	surfaceTidesM,
	seismology,
	tectonicType,
	onSetTectonicType,
	albedo,
	biosphere,
	habitability,
	population,
	techLevelEditor,
	luminositySol,
	orbitalDistanceAU,
	pressureBar,
	estimateTempK,
	estimateTempDeltaK,
}: {
	group?: string
	classification?: string
	/** Shown as a " · Size N" suffix on the Radius row rather than its own
	 * row. */
	sizeClass?: number
	semiMajorAxis: {
		label: string
		editor?: StatEntry["editor"]
		/** Shown as a " · <suffix>" after the distance. */
		rangeLabel?: string
		/** Swatch tint for rangeLabel -- the body's orbit zone (epistellar/
		 * inner/outer) or a moon's orbit band (inner/middle/outer/extreme).
		 * Omitted (not just falsy) when rangeLabel itself is unset. */
		rangeSwatchColor?: string
	}
	orbitalPeriodDays: number
	/** null omits the Sidereal/Solar Day (+ tide-lock) block entirely --
	 * a moon without a known parent orbital period can't compute it. */
	dayLength: {
		siderealDayHours: number
		orbitalPeriodDays: number
		retrograde?: boolean
		siderealEditor?: StatEntry["editor"]
		tideLockStat?: StatEntry
		tideLocked: boolean
		/** Drives rotationSwatchColor's star/planet/moon lock distinction --
		 * tideLocked alone can't tell those apart. */
		tideLock?: TideLock | null
		/** See formatLocalCalendarValue's doc -- only ever set for a moon's
		 * own card. */
		moonOrbitalPeriodDays?: number
	} | null
	eccentricity: { value: number; editor?: StatEntry["editor"] }
	inclinationDeg: { value: number; editor?: StatEntry["editor"] }
	axialTiltDeg: { value: number; editor?: StatEntry["editor"] }
	diameterKm: number
	radiusEditor?: StatEntry["editor"]
	massKg: number
	gravityG: number
	substellarLonStat?: StatEntry
	densityEarthRelative?: number
	densityDescription?: string
	/** Omitted (not just falsy) when a moon has no known atmosphere. */
	atmosphereStat?: StatEntry
	landCoverage?: number
	hydrosphereCode?: number
	/** Only the main world's Hydrosphere row is directly editable (with the
	 * composition/variation/sea-level mini-sliders) -- a generated sibling or
	 * moon's land coverage is rolled, not hand-authored. */
	landCoverageEditor?: StatEntry["editor"]
	unitSystem: UnitSystem
	greenhouseFactor?: number
	surfaceTidesM?: SurfaceTidesBreakdown
	seismology?: SeismologyProfile
	// [JUSTIFICATION] Bodies without solid ground have no type.
	tectonicType?: TectonicType
	// [JUSTIFICATION] Only a generated main world's type can be changed.
	onSetTectonicType?: (value: TectonicType) => void
	albedo?: number
	biosphere?: BiosphereProfile
	/** Structurally identical to BiosphereProfile (code + trace) -- see
	 * OrbitBody's habitability doc. */
	habitability?: BiosphereProfile
	// [JUSTIFICATION] Only settled worlds in a galaxy have a resident population.
	population?: number
	// [JUSTIFICATION] Only a procedural world's main world exposes an editable tech level; Earth keeps its TL in the generation controls.
	techLevelEditor?: StatEntry["editor"]
	// [JUSTIFICATION] The estimate tooltip needs stellar luminosity and orbital distance.
	luminositySol?: number
	orbitalDistanceAU?: number
	/** Atmospheric pressure, in bar -- also needed for TEMPERATURE.trace's
	 * seasonality term. Defaults to 0 (vacuum) in the trace call when unset,
	 * same as finalize()'s own convention. */
	pressureBar?: number
	// [JUSTIFICATION] The body's generation-time analytic temperature estimate, the Temperature row's value when the
	// live estimate can't run (missing trace inputs); absent for bodies generated without one.
	estimateTempK?: number
	estimateTempDeltaK: number | null
}): StatEntry[] {
	const diameterRel = diameterKm / ORBIT_BODY.earthDiameterKm
	const massRelEarth = massKg / ORBIT_BODY.earthMassKg
	return [
		...buildGroupClassStat(group, classification),
		{
			label: "Semi Major Axis",
			valuePrefix: semiMajorAxis.label,
			value: semiMajorAxis.rangeLabel ? ` · ${semiMajorAxis.rangeLabel}` : "",
			editor: semiMajorAxis.editor,
			swatchColor:
				semiMajorAxis.rangeSwatchColor ?? orbitalPeriodColor(orbitalPeriodDays),
		},
		...(dayLength
			? []
			: [
					{
						label: "Period",
						value: formatDays(orbitalPeriodDays),
						swatchColor: orbitalPeriodColor(orbitalPeriodDays),
					},
				]),
		...(dayLength
			? buildDayLengthStats({
					...dayLength,
					substellarLonStat,
					rotationColor: rotationSwatchColor({
						tideLockStatus: dayLength.tideLocked ? "1:1" : undefined,
						tideLockType: dayLength.tideLock?.type,
						siderealDayHours: dayLength.siderealDayHours,
					}),
				})
			: []),
		{
			label: "Eccentricity",
			value: eccentricity.value.toFixed(4),
			editor: eccentricity.editor,
			swatchColor: eccentricitySwatchColor(eccentricity.value),
		},
		{
			label: "Inclination",
			value: `${inclinationDeg.value.toFixed(1)}°`,
			editor: inclinationDeg.editor,
			swatchColor: axialTiltSwatchColor({
				tideLockStatus: undefined,
				axialTiltDeg: inclinationDeg.value,
			}),
		},
		{
			label: "Axial Tilt",
			value: `${axialTiltDeg.value.toFixed(1)}°`,
			editor: axialTiltDeg.editor,
			swatchColor: axialTiltSwatchColor({
				tideLockStatus: dayLength?.tideLocked ? "1:1" : undefined,
				axialTiltDeg: axialTiltDeg.value,
			}),
		},
		{
			label: "Radius",
			valuePrefix: `${diameterRel.toFixed(2)} R⊕`,
			value: sizeClass !== undefined ? ` · Size ${sizeClass}` : "",
			editor: radiusEditor,
			swatchColor: sizeSwatchColor(sizeClass) ?? massColor(massRelEarth),
		},
		{
			label: "Mass",
			valuePrefix: `${massRelEarth.toFixed(3)} M⊕`,
			value: ` · ${gravityG.toFixed(3)} g`,
			swatchColor: massColor(massRelEarth),
		},
		...(densityEarthRelative !== undefined
			? [
					{
						label: "Density",
						value: `${densityEarthRelative.toFixed(2)} rhoE${densityDescription ? ` · ${densityDescription}` : ""}`,
						swatchColor:
							compositionSwatchColor(densityDescription) ??
							massColor(densityEarthRelative),
					},
				]
			: []),
		...(atmosphereStat ? [atmosphereStat] : []),
		...(landCoverage !== undefined
			? [
					{
						// Displayed as "Hydrosphere" (water fraction) even though the
						// underlying state is landCoverage (land fraction). Always sits
						// right after Atmosphere for every body -- only the main world
						// supplies landCoverageEditor, making this row editable there.
						label: "Hydrosphere",
						valuePrefix: formatHydrosphereValuePrefix(landCoverage),
						value: formatHydrosphereValueSuffix(hydrosphereCode),
						editor: landCoverageEditor,
						swatchColor:
							hydrosphereSwatchColor(hydrosphereCode) ??
							hydrosphereSwatchColor(Math.round((1 - landCoverage) * 10)),
					},
				]
			: []),
		...(estimateTempK !== undefined
			? [
					(() => {
						const temperatureTraces = buildTemperatureTraceTooltips({
							luminositySol,
							orbitalDistanceAU,
							eccentricity: eccentricity.value,
							albedo,
							greenhouseFactor,
							hydrosphereCode,
							pressureBar,
							axialTiltDeg: axialTiltDeg.value,
							orbitalPeriodDays,
							siderealDayHours: dayLength?.siderealDayHours ?? 0,
							tideLock: dayLength?.tideLock,
							seismologyTotal: seismology?.totalHeating,
							group,
						})
						const liveEstimate = temperatureTraces?.estimate
						const analyticK = liveEstimate?.mean ?? estimateTempK
						const tempK = analyticK as number
						const base = {
							label: "Temperature",
							valuePrefix: formatAvgTempValue(tempK, unitSystem),
							value: ` · ${describeTemperatureK(tempK)}`,
							swatchColor: temperatureSwatchColor(tempK),
						}
						const shownDeltaK = liveEstimate?.deltaK ?? estimateTempDeltaK
						const deltaBadge =
							shownDeltaK !== null ? (
								<>
									<span> · </span>
									<Tooltip
										content={
											temperatureTraces?.delta ??
											"Temperature delta breakdown unavailable"
										}
										position="top"
										align="end"
									>
										<span className="cursor-help border-b border-dotted border-slate-300">
											Δ{" "}
											{formatTemperatureDelta(shownDeltaK, unitSystem, 0, {
												compact: true,
											})}
										</span>
									</Tooltip>
								</>
							) : undefined
						return {
							...base,
							valueAction: deltaBadge,
							valueHelp: temperatureTraces?.mean,
							valueHelpTarget: "prefix" as const,
						}
					})(),
				]
			: []),
		...buildSeismologyStats({
			seismology,
			surfaceTidesM,
			tectonicType,
			onSetTectonicType,
		}),
		...(habitability !== undefined
			? [
					{
						label: "Habitability",
						valuePrefix: formatHabitabilityValue(habitability),
						value: ` · ${habitabilityCategoryLabel(habitability.code)}`,
						swatchColor: habitabilitySwatchColor(habitability.code),
						valueHelp: (
							<TraceTooltipContent
								title="Habitability Factors"
								trace={habitability.trace}
								finalLabel="Final Habitability"
								finalValue={habitability.code}
							/>
						),
						valueHelpTarget: "prefix" as const,
					},
				]
			: []),
		...buildPopulationStat(population),
		...(biosphere !== undefined
			? [
					(() => {
						const { base, suffix } = formatBiosphereLabelParts(biosphere)
						return {
							label: "Biosphere",
							valuePrefix: base,
							value: suffix ? `· ${suffix}` : "",
							swatchColor: biosphereSwatchColor(biosphere.code),
							valueHelp: (
								<TraceTooltipContent
									title="Biosphere Factors"
									trace={biosphere.trace}
									finalLabel="Final Biosphere"
									finalValue={biosphere.code}
								/>
							),
							valueHelpTarget: "prefix" as const,
						}
					})(),
				]
			: []),
		...(techLevelEditor !== undefined
			? [
					{
						label: "Tech Level",
						valuePrefix: techLevelEditor.value.toFixed(2),
						swatchColor: rgbToCss(techLevelColor(techLevelEditor.value)),
						value: "",
						valueAction: <TechLevelJump editor={techLevelEditor} />,
						editor: techLevelEditor,
					},
				]
			: []),
	]
}

function buildMoonStats({
	diameterKm,
	massKg,
	gravityG,
	sizeClass,
	densityEarthRelative,
	densityDescription,
	group,
	classification,
	landCoverage,
	hydrosphereCode,
	unitSystem,
	estimateTempK,
	estimateTempDeltaK,
	atmosphere,
	albedo,
	greenhouseFactor,
	seismology,
	tectonicType,
	semiMajorAxisLabel,
	orbitRange,
	orbitalPeriodDays,
	siderealDayHours,
	eccentricity,
	inclinationDeg,
	axialTiltDeg,
	parentOrbitalPeriodDays,
	surfaceTidesM,
	tideLockStat,
	tideLock,
	substellarLon,
	editors,
	biosphere,
	habitability,
	population,
	luminositySol,
	orbitalDistanceAU,
}: {
	diameterKm: number
	massKg: number
	gravityG: number
	sizeClass?: number
	densityEarthRelative?: number
	densityDescription?: string
	group?: string
	classification?: string
	landCoverage?: number
	hydrosphereCode?: number
	unitSystem: UnitSystem
	// [JUSTIFICATION] The moon's stored analytic temperature estimate, the Temperature row's value when the live
	// estimate can't run; absent for moons generated without one.
	estimateTempK?: number
	estimateTempDeltaK: number | null
	atmosphere?: AtmosphereProfile | null
	albedo?: number
	greenhouseFactor?: number
	seismology?: SeismologyProfile
	// [JUSTIFICATION] Bodies without solid ground have no type.
	tectonicType?: TectonicType
	surfaceTidesM?: SurfaceTidesBreakdown
	semiMajorAxisLabel: string
	orbitRange?: MoonOrbitRange
	orbitalPeriodDays: number
	/** Moon's own sidereal rotation period, in hours — independent of
	 * orbitalPeriodDays (not assumed to be tidally locked). */
	siderealDayHours: number
	eccentricity: number
	inclinationDeg: number
	axialTiltDeg: number
	parentOrbitalPeriodDays?: number
	tideLockStat?: StatEntry
	tideLock?: TideLock | null
	substellarLon?: number
	editors?: {
		diameter?: StatEntry["editor"]
		semiMajorAxis?: StatEntry["editor"]
		siderealDay?: StatEntry["editor"]
		eccentricity?: StatEntry["editor"]
		inclination?: StatEntry["editor"]
		axialTilt?: StatEntry["editor"]
		substellarLon?: (value: number) => void
	}
	biosphere?: BiosphereProfile
	habitability?: BiosphereProfile
	// [JUSTIFICATION] Only settled worlds in a galaxy have a resident population.
	population?: number
	// [JUSTIFICATION] The estimate tooltip needs stellar luminosity and orbital distance.
	luminositySol?: number
	orbitalDistanceAU?: number
}): StatEntry[] {
	const substellarLonStat = buildSubstellarLonStat({
		tideLock,
		substellarLon,
		onSet: editors?.substellarLon,
	})
	return buildBodyStats({
		estimateTempK,
		estimateTempDeltaK,
		group,
		classification,
		sizeClass,
		semiMajorAxis: {
			label: semiMajorAxisLabel,
			editor: editors?.semiMajorAxis,
			rangeLabel: orbitRange
				? formatClassificationLabel(orbitRange)
				: undefined,
			rangeSwatchColor: moonOrbitRangeSwatchColor(orbitRange),
		},
		orbitalPeriodDays,
		dayLength: parentOrbitalPeriodDays
			? {
					siderealDayHours,
					orbitalPeriodDays: parentOrbitalPeriodDays,
					retrograde:
						ORBIT_BODY.inferRetrogradeRotationFromAxialTiltDeg(axialTiltDeg),
					siderealEditor: editors?.siderealDay,
					tideLockStat,
					tideLocked: !!tideLock,
					tideLock,
					moonOrbitalPeriodDays: orbitalPeriodDays,
				}
			: null,
		eccentricity: { value: eccentricity, editor: editors?.eccentricity },
		inclinationDeg: { value: inclinationDeg, editor: editors?.inclination },
		axialTiltDeg: { value: axialTiltDeg, editor: editors?.axialTilt },
		diameterKm,
		radiusEditor: editors?.diameter,
		massKg,
		gravityG,
		substellarLonStat: substellarLonStat ?? undefined,
		densityEarthRelative,
		densityDescription,
		atmosphereStat:
			atmosphere !== undefined ? buildAtmosphereStat(atmosphere) : undefined,
		landCoverage,
		hydrosphereCode,
		unitSystem,
		greenhouseFactor,
		surfaceTidesM,
		seismology,
		tectonicType,
		albedo,
		biosphere,
		habitability,
		population,
		luminositySol,
		orbitalDistanceAU,
		pressureBar: atmosphere?.pressureBar,
	})
}

export function buildOrbitBodyStats(params: {
	body: SystemBody
	starMassSol: number
	starLuminositySol: number
	surfaceTidesM?: SurfaceTidesBreakdown
	tideLockStat?: StatEntry
	onUpdateBody?: (updater: (body: SystemBody) => SystemBody) => void
	/** The one thing `isMainWorld` should ever gate here: which extra
	 * (terrain-generation) fields this body's stats card exposes -- every
	 * other field/editor is identical regardless of this flag. */
	isMainWorld?: boolean
	/** Only the main world's atmosphere is currently user-editable (a
	 * generated sibling's atmosphere is rolled, not hand-authored) -- passing
	 * this makes the Atmosphere row editable; omitting it keeps the
	 * generic read-only display. */
	pressureSlider?: SliderDef
	/** Only the main world's Hydrosphere row is directly editable (with the
	 * composition/variation/sea-level mini-sliders) -- only it has an actual
	 * rendered surface to configure. */
	landCoverageEditor?: StatEntry["editor"]
	/** Substellar-longitude editing only makes sense for a solar-locked
	 * body, and only the main world currently exposes a solar-lock control. */
	substellarLonSlider?: SliderDef
	onToggleSpin?: () => void
	unitSystem: UnitSystem
	/** The Semi Major Axis editor's min/max are always ±20% of this value
	 * (defaults to the body's own current orbitalDistanceAU, i.e. no fixed
	 * baseline) rather than one fixed 0.01-60 AU span for every body --
	 * callers that track a frozen post-generation baseline (see
	 * GenerationPlanetNavigator) pass it here so the range stays a stable,
	 * balanced window instead of recentering on every edit. */
	orbitalDistanceBaselineAU?: number
	// [JUSTIFICATION] Only a procedural world's main world exposes an editable tech level; Earth keeps its TL in the generation controls.
	techLevelEditor?: StatEntry["editor"]
	// [JUSTIFICATION] Only a generated main world's type can be changed.
	onSetTectonicType?: (value: TectonicType) => void
}): StatEntry[] {
	const {
		body,
		starMassSol,
		starLuminositySol,
		surfaceTidesM,
		tideLockStat,
		onUpdateBody,
		pressureSlider,
		landCoverageEditor,
		substellarLonSlider,
		onToggleSpin,
		unitSystem,
		orbitalDistanceBaselineAU,
		techLevelEditor,
		onSetTectonicType,
	} = params
	if (body.group === "asteroid belt") {
		return [
			...buildGroupClassStat(body.group, body.classification),
			{
				label: "Semi Major Axis",
				valuePrefix: `${body.orbitalDistanceAU.toFixed(3)} AU`,
				value: body.zone ? ` · ${formatClassificationLabel(body.zone)}` : "",
			},
			{ label: "Period", value: formatDays(body.orbitalPeriodDays) },
			...buildStationStats(body.stations),
		]
	}
	const substellarLonStat =
		body.tideLock?.type === "solar"
			? substellarLonSlider
				? ({
						label: "Substellar Lon",
						value: substellarLonSlider.display,
						editor: {
							label: "Substellar Lon",
							value: substellarLonSlider.value,
							min: substellarLonSlider.min,
							max: substellarLonSlider.max,
							step: substellarLonSlider.step,
							display: substellarLonSlider.display,
							set: substellarLonSlider.set,
						},
					} as StatEntry)
				: (buildSubstellarLonStat({
						tideLock: body.tideLock,
						substellarLon: body.substellarLon,
						onSet: onUpdateBody
							? (value: number) =>
									onUpdateBody((current) => ({
										...current,
										substellarLon: value,
									}))
							: undefined,
					}) as StatEntry)
			: undefined
	const stats = buildBodyStats({
		estimateTempK: body.temperatureEstimate?.mean,
		estimateTempDeltaK: body.temperatureEstimate?.deltaK ?? null,
		group: body.group,
		classification: body.classification,
		sizeClass: body.sizeClass,
		semiMajorAxis: {
			label: `${body.orbitalDistanceAU.toFixed(3)} AU`,
			rangeLabel: body.zone ? formatClassificationLabel(body.zone) : undefined,
			rangeSwatchColor: body.zone ? orbitZoneSwatchColor(body.zone) : undefined,
			editor: onUpdateBody
				? {
						label: "Semi Major Axis",
						value: body.orbitalDistanceAU,
						min: (orbitalDistanceBaselineAU ?? body.orbitalDistanceAU) * 0.8,
						max: (orbitalDistanceBaselineAU ?? body.orbitalDistanceAU) * 1.2,
						step: 0.001,
						display: `${body.orbitalDistanceAU.toFixed(3)} AU`,
						set: (value: number) =>
							onUpdateBody((current) =>
								updateBodyOrbitalDistance(
									current,
									value,
									starMassSol,
									starLuminositySol,
								),
							),
					}
				: undefined,
		},
		orbitalPeriodDays: body.orbitalPeriodDays,
		dayLength: {
			siderealDayHours: body.siderealDayHours,
			orbitalPeriodDays: body.orbitalPeriodDays,
			retrograde: ORBIT_BODY.inferRetrogradeRotationFromAxialTiltDeg(
				body.axialTiltDeg,
			),
			tideLockStat,
			tideLocked: !!body.tideLock,
			tideLock: body.tideLock,
			siderealEditor: onUpdateBody
				? {
						label: "Rotation",
						value: body.siderealDayHours,
						min: 1,
						max: body.orbitalPeriodDays * 24 * 2,
						step: 0.1,
						display: formatHours(body.siderealDayHours),
						set: (value: number) =>
							onUpdateBody((current) => ({
								...current,
								siderealDayHours: value,
							})),
					}
				: undefined,
		},
		eccentricity: {
			value: body.eccentricity,
			editor: onUpdateBody
				? buildOrbitalShapeEditor({
						eccentricity: body.eccentricity,
						perihelionDeg: body.lsAphelionDeg ?? body.longitudeOfPerihelionDeg,
						onSetEccentricity: (value: number) =>
							onUpdateBody((current) => ({ ...current, eccentricity: value })),
						onSetPerihelion: (value: number) =>
							onUpdateBody((current) => ({
								...current,
								lsAphelionDeg: value,
							})),
					})
				: undefined,
		},
		inclinationDeg: {
			value: body.inclinationDeg,
			editor: onUpdateBody
				? (() => {
						const directionalEditor = buildDirectionalAngleEditorConfig({
							label: "Inclination",
							value: body.inclinationDeg,
							onSet: (value: number) =>
								onUpdateBody((current) => ({
									...current,
									inclinationDeg: value,
								})),
							onToggleDirection: () =>
								onUpdateBody((current) => ({
									...current,
									inclinationDeg: 180 - current.inclinationDeg,
								})),
						})
						return {
							label: "Inclination",
							value: body.inclinationDeg,
							min: directionalEditor.min,
							max: directionalEditor.max,
							step: 0.5,
							display: `${body.inclinationDeg.toFixed(1)}°`,
							set: (value: number) =>
								onUpdateBody((current) => ({
									...current,
									inclinationDeg: value,
								})),
							content: directionalEditor.content,
						}
					})()
				: undefined,
		},
		axialTiltDeg: {
			value: body.axialTiltDeg,
			editor: onUpdateBody
				? (() => {
						const directionalEditor = buildDirectionalAngleEditorConfig({
							label: "Axial Tilt",
							value: body.axialTiltDeg,
							onSet: (value: number) =>
								onUpdateBody((current) => ({
									...current,
									axialTiltDeg: value,
								})),
							onToggleDirection: () => {
								onUpdateBody((current) => ({
									...current,
									axialTiltDeg: 180 - current.axialTiltDeg,
								}))
								onToggleSpin?.()
							},
						})
						return {
							label: "Axial Tilt",
							value: body.axialTiltDeg,
							min: directionalEditor.min,
							max: directionalEditor.max,
							step: 0.5,
							display: `${body.axialTiltDeg.toFixed(1)}°`,
							set: (value: number) =>
								onUpdateBody((current) => ({
									...current,
									axialTiltDeg: value,
								})),
							content: directionalEditor.content,
						}
					})()
				: undefined,
		},
		diameterKm: body.diameterKm,
		radiusEditor: onUpdateBody
			? {
					label: "Radius",
					value: body.diameterKm / ORBIT_BODY.earthDiameterKm,
					min: 0.1,
					max: 18,
					step: 0.01,
					display: `${(body.diameterKm / ORBIT_BODY.earthDiameterKm).toFixed(2)} R⊕`,
					set: (value: number) =>
						onUpdateBody((current) =>
							updateBodyDiameter(current, value * ORBIT_BODY.earthDiameterKm),
						),
				}
			: undefined,
		massKg: body.massKg,
		gravityG: body.gravityG,
		substellarLonStat,
		densityEarthRelative: body.density?.earthRelative,
		densityDescription: body.density?.description,
		atmosphereStat: pressureSlider
			? {
					label: "Atmosphere",
					valuePrefix: formatPressureBar(pressureSlider.value),
					value: ` · ${formatAtmosphereSuffix(
						buildPressureAtmosphereProfile(pressureSlider.value),
					)}`,
					editor: {
						label: "Atmosphere",
						value: pressureSlider.value,
						min: pressureSlider.min,
						max: pressureSlider.max,
						step: pressureSlider.step,
						display: pressureSlider.display,
						set: pressureSlider.set,
					},
					swatchColor: atmosphereSwatchColor(
						buildPressureAtmosphereProfile(pressureSlider.value).code,
					),
				}
			: buildAtmosphereStat(body.atmosphere),
		landCoverage: body.landCoverage,
		hydrosphereCode: body.hydrosphereCode,
		unitSystem,
		landCoverageEditor,
		greenhouseFactor: body.greenhouseFactor,

		surfaceTidesM,
		seismology: body.seismology,
		tectonicType: body.tectonicType,
		onSetTectonicType,
		albedo: body.albedo ?? estimateAlbedo(body.landCoverage),

		biosphere: body.biosphere,
		habitability: body.habitability,
		population: body.population,
		techLevelEditor,
		luminositySol: starLuminositySol,
		orbitalDistanceAU: body.orbitalDistanceAU,
		pressureBar: pressureSlider?.value ?? body.atmosphere?.pressureBar,
	})
	return [...stats, ...buildStationStats(body.stations)]
}

// Shares buildMoonStats with every other moon card in this panel (the main
// world's own moons, a gas giant's orbit moons) so all moons present the
// same stat set regardless of which body they orbit.
export function buildOrbitMoonStats(params: {
	moon: MoonBody
	parentOrbitalPeriodDays: number
	semiMajorAxisPd: number
	parentDiameterKm: number
	surfaceTidesM?: SurfaceTidesBreakdown
	tideLockStat?: StatEntry
	unitSystem: UnitSystem
	onUpdateMoon?: (
		updater: (moon: MoonBody, parentBody: SystemBody) => MoonBody,
	) => void
	// [JUSTIFICATION] The estimate tooltip needs stellar luminosity and orbital distance.
	luminositySol?: number
	orbitalDistanceAU?: number
}): StatEntry[] {
	const {
		moon,
		parentOrbitalPeriodDays,
		semiMajorAxisPd,
		parentDiameterKm,
		surfaceTidesM,
		tideLockStat,
		unitSystem,
		onUpdateMoon,
		luminositySol,
		orbitalDistanceAU,
	} = params
	const semiMajorAxisLabel = formatDistance(
		semiMajorAxisPd * parentDiameterKm,
		unitSystem,
		{ compact: true },
	)
	const gravityG = ORBIT_BODY.computeGravityG({
		massKg: moon.massKg,
		diameterKm: moon.diameterKm,
	})
	return buildMoonStats({
		diameterKm: moon.diameterKm,
		massKg: moon.massKg,
		gravityG,
		sizeClass: moon.sizeClass,
		densityEarthRelative: moon.density?.earthRelative,
		densityDescription: moon.density?.description,
		group: moon.group,
		classification: moon.classification,
		landCoverage: moon.landCoverage,
		hydrosphereCode: moon.hydrosphereCode,
		unitSystem,
		estimateTempK: moon.temperatureEstimate?.mean,
		estimateTempDeltaK: moon.temperatureEstimate?.deltaK ?? null,
		atmosphere: moon.atmosphere,
		albedo: moon.albedo,
		greenhouseFactor: moon.greenhouseFactor,
		seismology: moon.seismology,
		tectonicType: moon.tectonicType,
		surfaceTidesM,
		semiMajorAxisLabel,
		orbitRange: moon.orbitRange,
		orbitalPeriodDays: moon.orbitalPeriodDays,
		siderealDayHours: moon.siderealDayHours,
		eccentricity: moon.eccentricity,
		inclinationDeg: moon.inclinationDeg,
		axialTiltDeg: moon.axialTiltDeg,
		parentOrbitalPeriodDays,
		tideLockStat,
		tideLock: moon.tideLock,
		substellarLon: moon.substellarLon,
		biosphere: moon.biosphere,
		habitability: moon.habitability,
		population: moon.population,
		luminositySol,
		orbitalDistanceAU,
		editors: onUpdateMoon
			? {
					substellarLon: (value: number) =>
						onUpdateMoon((current) => ({ ...current, substellarLon: value })),
					diameter: {
						label: "Radius",
						value: moon.diameterKm / ORBIT_BODY.earthDiameterKm,
						min: 0.01,
						max: 3,
						step: 0.01,
						display: `${(moon.diameterKm / ORBIT_BODY.earthDiameterKm).toFixed(2)} R⊕`,
						set: (value: number) =>
							onUpdateMoon((current) =>
								updateMoonDiameter(current, value * ORBIT_BODY.earthDiameterKm),
							),
					},
					semiMajorAxis: {
						label: "Semi Major Axis",
						value: semiMajorAxisPd,
						min: 0.5,
						max: 120,
						step: 0.1,
						display: semiMajorAxisLabel,
						set: (value: number) =>
							onUpdateMoon((current, body) =>
								updateMoonSemiMajorAxis(current, body, value),
							),
					},
					siderealDay: {
						label: "Rotation",
						value: moon.siderealDayHours,
						min: 1,
						max: moon.orbitalPeriodDays * 24 * 2,
						step: 0.1,
						display: formatHours(moon.siderealDayHours),
						set: (value: number) =>
							onUpdateMoon((current) => ({
								...current,
								siderealDayHours: value,
							})),
					},
					eccentricity: buildOrbitalShapeEditor({
						eccentricity: moon.eccentricity,
						perihelionDeg: moon.longitudeOfPerihelionDeg,
						onSetEccentricity: (value: number) =>
							onUpdateMoon((current) => ({
								...current,
								eccentricity: value,
							})),
						onSetPerihelion: (value: number) =>
							onUpdateMoon((current) => ({
								...current,
								longitudeOfPerihelionDeg: value,
							})),
					}),
					inclination: {
						label: "Inclination",
						value: moon.inclinationDeg,
						min: 0,
						max: 180,
						step: 0.5,
						display: `${moon.inclinationDeg.toFixed(1)}°`,
						set: (value: number) =>
							onUpdateMoon((current) => ({
								...current,
								inclinationDeg: value,
							})),
					},
					axialTilt: {
						label: "Axial Tilt",
						value: moon.axialTiltDeg,
						min: 0,
						max: 180,
						step: 0.5,
						display: `${moon.axialTiltDeg.toFixed(1)}°`,
						set: (value: number) =>
							onUpdateMoon((current) => ({ ...current, axialTiltDeg: value })),
					},
				}
			: undefined,
	})
}

export function buildMoonPreviewDataProps(params: {
	seed: number
	moon: MoonBody
	parent: {
		idx: number
		massKg: number
		diameterKm: number
		moons: MoonBody[]
	}
	parentHoursPerDay: number
	parentOrbitalPeriodDays: number
	parentOrbitalDistanceAU: number
	parentEccentricity: number
	parentPerihelionDeg: number
	spectralClass: string
	starSubtype: number
}): React.ComponentProps<typeof PlanetDetails> {
	const parentYearHours =
		params.parentOrbitalPeriodDays * params.parentHoursPerDay
	const climateHoursPerDay =
		ORBIT_BODY.computeSolarDayHours({
			siderealDayHours: params.moon.siderealDayHours,
			orbitalPeriodDays: parentYearHours / 24,
			retrograde: ORBIT_BODY.inferRetrogradeRotationFromAxialTiltDeg(
				params.moon.axialTiltDeg,
			),
		}) ?? params.moon.siderealDayHours
	const climateDaysPerYear =
		climateHoursPerDay > 0 ? parentYearHours / climateHoursPerDay : 0
	return {
		seed: params.seed,
		moons: [],
		moonContext: {
			moon: params.moon,
			parent: params.parent,
		},
		moonTideContext: {
			daysPerYear: params.parentOrbitalPeriodDays,
			hoursPerDay: params.parentHoursPerDay,
		},
		daysPerYear: climateDaysPerYear,
		hoursPerDay: climateHoursPerDay,
		planetRadiusKm: params.moon.diameterKm / 2,
		spectralClass: params.spectralClass,
		starSubtype: params.starSubtype,
		orbitalDistanceAU: params.parentOrbitalDistanceAU,
		eccentricity: params.parentEccentricity,
		perihelion: params.parentPerihelionDeg,
		tidesEmptyLabel: "Computing…",
	}
}

// A generated body's Bond albedo when it has none of its own: between open ocean's and bare land's by land cover
const OCEAN_ALBEDO_ESTIMATE = 0.25
const LAND_ALBEDO_ESTIMATE = 0.35

function estimateAlbedo(landCoverage: number): number {
	return (
		OCEAN_ALBEDO_ESTIMATE * (1 - landCoverage) +
		LAND_ALBEDO_ESTIMATE * landCoverage
	)
}
