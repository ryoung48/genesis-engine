import React, { useMemo, useState } from "react"
import type { MoonBody } from "@/model/celestial/moons/types"
import type { TideLock } from "@/model/celestial/orbit-body/types"
import type { HostStarAttributes } from "@/model/celestial/star/types"
import type { MainWorldMode } from "@/model/celestial/system/generation/types"
import { SOL_DATA } from "@/model/celestial/system/sol-system/data"
import type { CompanionStar, SystemBody } from "@/model/celestial/system/types"
import type {
	SurfaceTidesBreakdown,
	TidalSchedule,
} from "@/model/climate/ocean/tides/tidal-schedule/types"
import { SLIDER_RANGES } from "@/model/pipelines/genesis-params/ranges"
import type { WorldAge } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"
import { TECH_LEVEL } from "@/model/society/tech-level"
import { TECH_PRESETS } from "@/model/society/tech-level/presets"
import { WikiCloseContext } from "@/ui/components/composites/WikiCloseButton"
import { Button } from "@/ui/components/primitives/Button"
import { DisclosureButton } from "@/ui/components/primitives/DisclosureButton"
import { LabeledSlider } from "@/ui/components/primitives/LabeledSlider"
import { ProgressBar } from "@/ui/components/primitives/ProgressBar"
import { SegmentedControl } from "@/ui/components/primitives/SegmentedControl"
import { ToggleChip } from "@/ui/components/primitives/ToggleChip"
import { uiTokens } from "@/ui/components/tokens"
import { SocietyRunesPanel } from "@/ui/genesis/controls/SocietyRunesPanel"
import {
	DEFAULT_WORLD_SECTIONS,
	toggleSection,
	type WorldSection,
} from "@/ui/genesis/details/drawer-state"
import type { DetailsDrawerBaseProps } from "@/ui/genesis/details/shared"
import { WorldDetails } from "@/ui/genesis/details/world/WorldDetails"
import type { SliderDef } from "@/ui/genesis/generation/sliders"
import { formatDistance, type UnitSystem } from "@/ui/genesis/shared/ui-format"
import type { WeatherSummaryProps } from "@/ui/genesis/shared/weather-display/types"
import type { OrbitAddress } from "@/ui/genesis/solar-system/overlay"
import { CultureWikiPage } from "@/ui/wiki/culture/CultureWikiPage"
import type { CultureWikiData } from "@/ui/wiki/culture/types"
import { DrillDownBreadcrumbHeader } from "@/ui/wiki/DrillDownBreadcrumbHeader"
import {
	type NationWikiData,
	NationWikiPage,
} from "@/ui/wiki/nation/NationWikiPage"
import { GenerationPlanetNavigator } from "@/ui/wiki/navigator/GenerationPlanetNavigator/GenerationPlanetNavigator"
import {
	type OrganizationWikiData,
	OrganizationWikiPage,
} from "@/ui/wiki/organization/OrganizationWikiPage"
import {
	type PersonWikiData,
	PersonWikiPage,
} from "@/ui/wiki/person/PersonWikiPage"
import { ProvinceWikiPage } from "@/ui/wiki/province/ProvinceWikiPage"
import type { ProvinceWikiData } from "@/ui/wiki/province/types"
import { ReligionWikiPage } from "@/ui/wiki/religion/ReligionWikiPage"
import type { ReligionWikiData } from "@/ui/wiki/religion/types"
import { buildSurfaceStats } from "@/ui/wiki/stats/orbit/surface-stats"
import { GenerationTimingChart } from "@/ui/wiki/timing/GenerationTimingChart"
import {
	formatTimingSeconds,
	getGenerationTimingSummary,
} from "@/ui/wiki/timing/timing-summary"
import { type WarWikiData, WarWikiPage } from "@/ui/wiki/war/WarWikiPage"

interface GenerationPanelProps {
	provinceWiki: ProvinceWikiData | null
	provinceWeather: WeatherSummaryProps
	worldTab: "planet" | "society"
	setWorldTab: (tab: "planet" | "society") => void
	resetWorldDefaults: () => void
	setTideLock: (v: TideLock | null) => void
	setObliquity: (v: number) => void
	seed: number
	starName?: string
	showRealSolNames: boolean
	setSeed: (v: number) => void
	resetMainWorldToEarth?: () => void
	mainWorldMode: MainWorldMode
	setMainWorldMode: (v: MainWorldMode) => void
	fromGalaxy?: boolean
	/** The main world's SystemBody entry regardless of where it lives -- a
	 * top-level orbit, or (gas-giant-moon mode) a moon nested inside a
	 * sibling's moons array, projected into a SystemBody-shaped view. See
	 * useSolarSystemBodies' mainWorldSystemBody/moonToMainWorldView. */
	mainWorldSystemBody?: SystemBody | null
	/** Edits the main world wherever it lives, routing the write back to the
	 * correct top-level or nested location automatically. */
	updateMainWorldBody?: (updater: (body: SystemBody) => SystemBody) => void
	tidalSchedulePreview?: TidalSchedule
	surfaceTidesM?: SurfaceTidesBreakdown
	orbitBodies?: SystemBody[]
	/** Full sorted system body list (orbits + main world), used to resolve a
	 * body's index for onFocusBody. */
	systemBodies?: SystemBody[]
	/** Every companion star bound to this system -- see CompanionStar's doc.
	 * Passed straight through to GenerationPlanetNavigator. */
	companionStars?: CompanionStar[]
	// [JUSTIFICATION] Only a loaded galaxy catalog supplies resolved stellar orbits.
	binaryOrbits?: BinaryOrbit[]
	hostStar?: HostStarAttributes
	/** Focuses the 3D solar-system view's camera on any addressed node. */
	onFocusBody?: (address: OrbitAddress) => void
	currentFocus?: OrbitAddress | null
	daysPerYear: number
	setHoursPerDay: (v: number) => void
	planetRadiusKm: number
	generatedMoons: MoonBody[]
	planetSliders: SliderDef[]
	worldAge: WorldAge
	setWorldAge: (value: WorldAge) => void
	numPoints: number
	setNumPoints: (value: number) => void
	terrainSliders: SliderDef[]
	spectralClass: string
	setSpectralClass: (v: string) => void
	starSubtype: number
	setStarSubtype: (v: number) => void
	setStarAgeGyr: (v: number) => void
	starAgeGyr: number
	orbitalDistanceAU: number
	eccentricity: number
	perihelion: number
	obliquity: number
	targetTechLevel: number
	setTargetTechLevel: (v: number) => void
	generating: boolean
	generationLabel: string
	generationProgress: number
	generationTimings?: StageTiming[] | null
	landCoverage: number
	unitSystem: UnitSystem
	handleGenerate: () => void
	onClose?: () => void
	/** World Details -- folded in here (rather than a separate right-side
	 * panel) so all generated-world info lives in one place alongside the
	 * generation controls that produced it. See WorldDetails' own doc for
	 * why only "planetary" needs no extra gating. */
	worldDetails: DetailsDrawerBaseProps & {
		hasGeneratedWorld: boolean
	}
	/** When set (a nation has been selected on the map), this wiki page
	 * replaces the star/orbit navigator + world details entirely -- clicking
	 * its breadcrumb back to the planet name clears the selection. */
	nationWiki: NationWikiData | null
	/** When set (an organization has been selected via a nation's
	 * "Organizations" row or the map), this wiki page replaces the
	 * star/orbit navigator + world details, same as nationWiki above --
	 * mutually exclusive with it (see GenesisView's selection state). */
	organizationWiki: OrganizationWikiData | null
	/** When set (a war has been selected via a nation's timeline), this wiki
	 * page replaces the star/orbit navigator + world details, same as
	 * nationWiki/organizationWiki above -- mutually exclusive with both (see
	 * GenesisView's selection state). */
	warWiki: WarWikiData | null
	personWiki: PersonWikiData | null
	religionWiki: ReligionWikiData | null
	cultureWiki: CultureWikiData | null
}

export const GenerationPanel: React.FC<GenerationPanelProps> = ({
	worldTab,
	setWorldTab,
	resetWorldDefaults,
	setTideLock,
	setObliquity,
	seed,
	starName,
	showRealSolNames,
	mainWorldMode,
	setMainWorldMode,
	fromGalaxy,
	mainWorldSystemBody,
	updateMainWorldBody,
	setSeed,
	resetMainWorldToEarth,
	tidalSchedulePreview,
	surfaceTidesM,
	orbitBodies,
	systemBodies,
	companionStars,
	binaryOrbits,
	hostStar,
	onFocusBody,
	currentFocus,
	daysPerYear,
	setHoursPerDay,
	planetRadiusKm,
	generatedMoons,
	planetSliders,
	worldAge,
	setWorldAge,
	numPoints,
	setNumPoints,
	terrainSliders,
	spectralClass,
	setSpectralClass,
	starSubtype,
	setStarSubtype,
	setStarAgeGyr,
	starAgeGyr,
	orbitalDistanceAU,
	eccentricity,
	perihelion,
	obliquity,
	targetTechLevel,
	setTargetTechLevel,
	generating,
	generationLabel,
	generationProgress,
	generationTimings,
	landCoverage,
	unitSystem,
	handleGenerate,
	onClose,
	worldDetails,
	provinceWiki,
	provinceWeather,
	nationWiki,
	organizationWiki,
	warWiki,
	personWiki,
	religionWiki,
	cultureWiki,
}) => {
	const [societySubtab, setSocietySubtab] = useState<"era" | "runes">("era")
	const activePreset = TECH_PRESETS.activeOf({ leaderLevel: targetTechLevel })
	const [showGenerationTimings, setShowGenerationTimings] = useState(false)
	const [openWorldSections, setOpenWorldSections] = useState<
		ReadonlySet<WorldSection>
	>(DEFAULT_WORLD_SECTIONS)
	const [previewSlot, setPreviewSlot] = useState<HTMLDivElement | null>(null)
	void generatedMoons
	void obliquity
	void worldTab
	void setWorldTab
	void resetWorldDefaults
	const [timingPath, setTimingPath] = useState<string[]>([])
	const generationTimingSummary = useMemo(
		() => getGenerationTimingSummary({ timings: generationTimings, path: [] }),
		[generationTimings],
	)
	const visibleTimingSummary = useMemo(
		() =>
			getGenerationTimingSummary({
				timings: generationTimings,
				path: timingPath,
			}) ?? generationTimingSummary,
		[generationTimings, timingPath, generationTimingSummary],
	)
	const dayLengthSlider = planetSliders.find(
		(slider) => slider.label === "Day Length",
	)
	const radiusSlider = planetSliders.find((slider) => slider.label === "Radius")
	const orbitalDistanceSlider = planetSliders.find(
		(slider) => slider.label === "Orbital Distance",
	)
	const pressureSlider = planetSliders.find(
		(slider) => slider.label === "Pressure",
	)
	const eccentricitySlider = planetSliders.find(
		(slider) => slider.label === "Eccentricity",
	)
	const perihelionSlider = planetSliders.find(
		(slider) => slider.label === "Perihelion",
	)
	const axialTiltSlider = planetSliders.find(
		(slider) => slider.label === "Axial Tilt",
	)
	const axialTiltDisplay = axialTiltSlider?.display ?? "0.0°"
	const spinSlider = planetSliders.find((slider) => slider.label === "Spin")
	const isRetrograde = spinSlider?.value === 1
	const onToggleSpin =
		spinSlider && !spinSlider.disabled
			? () => spinSlider.set(isRetrograde ? 0 : 1)
			: undefined
	const substellarLonSlider = planetSliders.find(
		(slider) => slider.label === "Substellar Lon",
	)
	const techLevelEditor =
		seed !== SOL_DATA.solSeed && !fromGalaxy
			? {
					label: "TL",
					value: targetTechLevel,
					min: SLIDER_RANGES.targetTechLevel.min,
					max: SLIDER_RANGES.targetTechLevel.max,
					step: SLIDER_RANGES.targetTechLevel.step,
					display: targetTechLevel.toFixed(2),
					set: setTargetTechLevel,
				}
			: undefined
	const surfaceStats = buildSurfaceStats(planetSliders, terrainSliders)

	const approximateCellSpacingKm =
		planetRadiusKm * Math.sqrt((4 * Math.PI) / numPoints)
	const generateContent = (
		<div className="space-y-2.5 pt-1.5">
			<div className="space-y-1">
				{seed !== SOL_DATA.solSeed ? (
					<>
						<SegmentedControl
							tone="panel"
							size="xs"
							fullWidth
							options={[
								{
									value: "earth-clone",
									label: "Earth Clone",
									title:
										"A literal Earth/Luna clone, unchanged from every slot.",
								},
								{
									value: "moon-system",
									label: "Procedural Moons",
									title:
										"The same Earth clone, with a procedurally rolled moon system instead of a single Luna clone.",
								},
								{
									value: "gas-giant-moon",
									label: "Gas Giant Moon",
									title:
										"A jovian world with Earth's eccentricity/rotation, whose moon system has one moon promoted to be the main world.",
								},
							]}
							// mainWorldMode's type also allows a "procedural" value used
							// elsewhere in the model layer, but this toggle never sets it and
							// nothing else drives this UI's state to it.
							value={
								mainWorldMode as
									| "earth-clone"
									| "moon-system"
									| "gas-giant-moon"
							}
							onChange={setMainWorldMode}
						/>
						<SegmentedControl
							tone="panel"
							size="xs"
							fullWidth
							columns={3}
							options={[
								{
									value: "mature",
									label: "Mature Plates",
									title:
										"Moving plates with mountain chains, island arcs and deep oceans.",
								},
								{
									value: "young",
									label: "Young World",
									title:
										"Cratered highlands, ringed impact basins, a rift belt and shallow seas, with no plates yet.",
								},
								{
									value: "dripPlume",
									label: "Drip and Plume",
									title:
										"Volcanic highlands over hot plumes, long worn slopes and a few craters, with no plates.",
								},
								{
									value: "stagnantLid",
									label: "Stagnant Lid",
									title:
										"A cooling, unbroken crust: a few huge old volcanic bulges, long rifts, worn craters and round-bitten seas, with no plates.",
								},
								{
									value: "squishyLid",
									label: "Squishy Lid",
									title:
										"A soft, stretching crust: high folded plateaus, crossing sea rifts, huge ringed coronae and many volcanoes, with no plates.",
								},
								{
									value: "deformableLid",
									label: "Deformable Lid",
									title:
										"A weak, flowing crust: low, rugged fold belts, thin curved island arcs, coronae and volcanoes all over a shallow sea, with no plates.",
								},
								{
									value: "episodicLid",
									label: "Episodic Mobile Lid",
									title:
										"Plates that start and stop: a few early continents, broken trenches beside mountain fronts and island arcs, curled arcs and a wide, scattered sea ridge.",
								},
								{
									value: "sluggishLid",
									label: "Sluggish Lid",
									title:
										"Slow, full plates: long continents with very broad, streaked highlands, trenches with island arcs on both sides, and high sea ridges that rise as island chains.",
								},
								{
									value: "distributed",
									label: "Distributed Deformation",
									title:
										"Many small plates: long, curving island arcs that link up around them, continents with one great mountain knot, and land pulled apart into parallel strips.",
								},
								{
									value: "earlyPlates",
									label: "Early Plate Tectonics",
									title:
										"The first true plates: long, bowed trenches, broad but low mountain belts along the coasts, thin ranges where lands have met, wide seas behind the island arcs and drowned coasts.",
								},
								{
									value: "heatPipe",
									label: "Heat Pipes",
									title:
										"Broad, gently sloping volcanic lands, long uplifted ridges, scattered hotspot islands and now and then a lava lake, with no plates.",
								},
								{
									value: "ridgeOnly",
									label: "Ridge-Only Sluggish Lid",
									title:
										"Slow plates that spread at sea ridges and never sink: lands squeezed into long-armed plateaus with sweeping, streaked coasts, volcanoes only at sea, and no trenches or island arcs.",
								},
							]}
							value={worldAge}
							onChange={setWorldAge}
						/>
					</>
				) : null}
			</div>
			<div className="space-y-1">
				<LabeledSlider
					tone="panel"
					label="Terrain detail"
					value={`${numPoints.toLocaleString()} points · ~${formatDistance(approximateCellSpacingKm, unitSystem)} spacing`}
					{...SLIDER_RANGES.numPoints}
					numericValue={numPoints}
					onChange={setNumPoints}
					disabled={generating}
				/>
				{seed !== SOL_DATA.solSeed && techLevelEditor === undefined ? (
					<LabeledSlider
						tone="panel"
						label="Tech level"
						value={`TL ${targetTechLevel.toFixed(2)} · ${TECH_LEVEL.describe({ techLevel: targetTechLevel })}`}
						{...SLIDER_RANGES.targetTechLevel}
						numericValue={targetTechLevel}
						onChange={setTargetTechLevel}
						disabled={generating}
					/>
				) : null}
			</div>
			<Button
				tone="panel"
				selected
				onClick={handleGenerate}
				disabled={generating}
				aria-label={generating ? "Generating" : "Generate"}
				title={generating ? "Generating..." : "Generateeee"}
				className="w-full px-2.5 py-1.5"
			>
				Generate
			</Button>

			{generating ? (
				<ProgressBar label={generationLabel} percent={generationProgress} />
			) : null}

			{generationTimingSummary && (
				<div className="pt-1">
					<div className="rounded-xl border border-slate-200 bg-white/90 px-3 py-2 shadow-sm shadow-slate-200/20">
						<DisclosureButton
							label="Timing"
							expanded={showGenerationTimings}
							trailing={
								<span className="font-mono text-[10px] text-slate-400">
									{formatTimingSeconds(generationTimingSummary.totalMs)}
								</span>
							}
							onClick={() => {
								setShowGenerationTimings((current) => !current)
								if (showGenerationTimings) setTimingPath([])
							}}
						/>
						{showGenerationTimings && visibleTimingSummary && (
							<div className="mt-3 space-y-3">
								{timingPath.length > 0 && (
									<DrillDownBreadcrumbHeader
										title={timingPath.join(" / ")}
										trailingValue={formatTimingSeconds(
											visibleTimingSummary.totalMs,
										)}
										onBack={() =>
											setTimingPath((current) => current.slice(0, -1))
										}
									/>
								)}
								<div className="rounded-lg border border-slate-100 bg-slate-50 px-2 py-2">
									<GenerationTimingChart
										entries={visibleTimingSummary.entries}
										onBarClick={(label) => {
											if (
												visibleTimingSummary.entries.some(
													(entry) => entry.label === label && entry.expandable,
												)
											)
												setTimingPath((current) => [...current, label])
										}}
									/>
								</div>
							</div>
						)}
					</div>
				</div>
			)}
		</div>
	)

	return (
		<div className="w-full xl:w-[460px] xl:max-w-[36vw] shrink-0 h-auto xl:h-full flex flex-col border-b xl:border-b-0 xl:border-r border-slate-200 bg-white/95 backdrop-blur-sm">
			<div className="flex-1 min-h-0 overflow-y-auto space-y-3">
				<div className="rounded-2xl bg-slate-50 px-3 py-3 space-y-3">
					<WikiCloseContext
						value={
							provinceWiki ||
							nationWiki ||
							organizationWiki ||
							warWiki ||
							personWiki ||
							religionWiki ||
							cultureWiki
								? (onClose ?? null)
								: null
						}
					>
						{provinceWiki ? (
							<ProvinceWikiPage
								province={provinceWiki}
								weather={provinceWeather}
							/>
						) : nationWiki ? (
							<NationWikiPage nation={nationWiki} />
						) : organizationWiki ? (
							<OrganizationWikiPage organization={organizationWiki} />
						) : warWiki ? (
							<WarWikiPage war={warWiki} />
						) : personWiki ? (
							<PersonWikiPage person={personWiki} />
						) : religionWiki ? (
							<ReligionWikiPage religion={religionWiki} />
						) : cultureWiki ? (
							<CultureWikiPage culture={cultureWiki} />
						) : (
							<>
								<GenerationPlanetNavigator
									fromGalaxy={fromGalaxy}
									orbitBodies={orbitBodies}
									systemBodies={systemBodies}
									companionStars={companionStars}
									binaryOrbits={binaryOrbits}
									hostStar={hostStar}
									onFocusBody={onFocusBody}
									currentFocus={currentFocus}
									mainWorldSystemBody={mainWorldSystemBody}
									updateMainWorldBody={updateMainWorldBody}
									surfaceTidesM={surfaceTidesM}
									setTideLock={setTideLock}
									setHoursPerDay={setHoursPerDay}
									radiusSlider={radiusSlider}
									orbitalDistanceSlider={orbitalDistanceSlider}
									dayLengthSlider={dayLengthSlider}
									substellarLonSlider={substellarLonSlider}
									pressureSlider={pressureSlider}
									techLevelEditor={techLevelEditor}
									eccentricitySlider={eccentricitySlider}
									perihelionSlider={perihelionSlider}
									axialTiltSlider={axialTiltSlider}
									isRetrograde={isRetrograde}
									onToggleSpin={onToggleSpin}
									planetRadiusKm={planetRadiusKm}
									seed={seed}
									starName={starName}
									daysPerYear={daysPerYear}
									surfaceStats={surfaceStats}
									orbitalDistanceAU={orbitalDistanceAU}
									eccentricity={eccentricity}
									perihelion={perihelion}
									axialTiltDisplay={axialTiltDisplay}
									landCoverage={landCoverage}
									showRealSolNames={
										showRealSolNames && seed === SOL_DATA.solSeed
									}
									spectralClass={spectralClass}
									setSpectralClass={setSpectralClass}
									starSubtype={starSubtype}
									setStarSubtype={setStarSubtype}
									setStarAgeGyr={setStarAgeGyr}
									starAgeGyr={starAgeGyr}
									setSeed={setSeed}
									resetMainWorldToEarth={resetMainWorldToEarth}
									setObliquity={setObliquity}
									tidalSchedulePreview={tidalSchedulePreview}
									unitSystem={unitSystem}
									onClose={onClose}
									generateContent={generateContent}
									previewContainer={previewSlot}
								/>

								<WorldDetails
									{...worldDetails}
									openSections={openWorldSections}
									onSectionToggle={(section) =>
										setOpenWorldSections((prev) => toggleSection(prev, section))
									}
								/>

								<div ref={setPreviewSlot} />
							</>
						)}
					</WikiCloseContext>
				</div>

				<div className="hidden" aria-hidden="true">
					<div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3 space-y-2">
						<div className="flex items-center justify-between gap-2">
							<p
								className={`${uiTokens.type.controlLoose} text-slate-400 px-0.5`}
							>
								Society
							</p>
							<SegmentedControl
								options={[
									{ value: "era", label: "Era" },
									{ value: "runes", label: "Runes" },
								]}
								value={societySubtab}
								onChange={setSocietySubtab}
							/>
						</div>
						{societySubtab === "era" ? (
							<>
								<LabeledSlider
									label="Tech level"
									value={`TL ${targetTechLevel.toFixed(2)} · ${TECH_LEVEL.describe({ techLevel: targetTechLevel })}`}
									{...SLIDER_RANGES.targetTechLevel}
									numericValue={targetTechLevel}
									onChange={setTargetTechLevel}
									disabled={generating}
								/>
								<div className="grid grid-cols-2 gap-1.5">
									{TECH_PRESETS.presets.map((cfg) => {
										const active = activePreset.id === cfg.id
										return (
											<ToggleChip
												key={cfg.id}
												active={active}
												onClick={() => setTargetTechLevel(cfg.leaderLevel)}
											>
												<div
													className={`text-[10px] font-semibold uppercase tracking-[0.1em] ${active ? "text-white" : "text-slate-700"}`}
												>
													{cfg.label}
												</div>
												<div
													className={`mt-0.5 font-mono text-[9px] ${active ? "text-slate-300" : "text-slate-400"}`}
												>
													TL {cfg.leaderLevel.toFixed(2)}
												</div>
											</ToggleChip>
										)
									})}
								</div>
								{(() => {
									const stateHeld = Math.round(
										100 *
											TECH_LEVEL.stateHeld({ leaderLevel: targetTechLevel }),
									)
									const pop = TECH_LEVEL.worldPopulation({
										leaderLevel: targetTechLevel,
									})
									const popLabel =
										pop >= 1e9
											? `${(pop / 1e9).toFixed(1)}B`
											: `${Math.round(pop / 1e6)}M`
									return (
										<div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 space-y-1">
											<div className="flex justify-between text-[10px]">
												<span className="text-slate-500">
													People at Earth size
												</span>
												<span className="font-mono text-slate-700">
													~{popLabel}
												</span>
											</div>
											<div className="flex justify-between text-[10px]">
												<span className="text-slate-500">Settled land</span>
												<span className="font-mono text-slate-700">
													reached by the start
												</span>
											</div>
											<div className="flex justify-between text-[10px]">
												<span className="text-slate-500">Under states</span>
												<span className="font-mono text-slate-700">
													{TECH_LEVEL.hasNations({
														leaderLevel: targetTechLevel,
													})
														? `${stateHeld}% of settled`
														: "none"}
												</span>
											</div>
										</div>
									)
								})()}
								<p className="text-[9px] text-slate-400 px-0.5 leading-relaxed">
									Applies on next Generate. White = settled stateless, gray =
									unsettled, on the nations map.
								</p>
							</>
						) : (
							<SocietyRunesPanel />
						)}
					</div>
				</div>
			</div>
		</div>
	)
}

import type { BinaryOrbit } from "@/model/celestial/galaxy/systems/binary-orbit/types"
