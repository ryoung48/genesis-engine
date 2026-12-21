import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { RNG } from "@/model/shared/random/rng"
import { CONDITIONS } from "@/model/starreach/conditions"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { PLANET_FEATURES } from "@/model/starreach/generation/features"
import { SPECIES_HABITABILITY } from "@/model/starreach/generation/habitability"
import { HOMES } from "@/model/starreach/generation/homes"
import { HYPERLANES } from "@/model/starreach/generation/hyperlanes"
import type { HyperlaneConfig } from "@/model/starreach/generation/hyperlanes/types"
import { PLACEMENT } from "@/model/starreach/generation/placement"
import type {
	GalaxyShapeRow,
	PlacementConfig,
} from "@/model/starreach/generation/placement/types"
import { SYSTEM_TEMPLATES } from "@/model/starreach/generation/systems"
import type { SystemsConfig } from "@/model/starreach/generation/systems/types"
import { SPECIES } from "@/model/starreach/species"
import type { Species } from "@/model/starreach/species/types"
import { TABLES } from "@/model/starreach/tables"
import type { Range, SpeciesArchetype, TemplateSatellite } from "@/model/starreach/tables/types"
import { orbitSlack } from "./generation-bands"

const GENERATED = "src/model/starreach/tables/generated"
const SEEDS = 20
const SPECIAL_TEMPLATES = new Set(TABLES.specialSystems().templates.map((row) => row.id)) // M24: special templates fix their own orbits
const SHAPE = "spiral_2"
const ARCHETYPES: SpeciesArchetype[] = ["biological", "biological", "biological", "lithoid", "machine"]
const BAND_MIN = 60
const BAND_MAX = 100
const EXCLUSIVE_PAIRS = [
	["lush", "bleak"],
	["ore-rich", "ore-poor"],
	["ore-ultra-rich", "ore-poor"],
	["ore-rich", "ore-ultra-rich"],
]

type ClassBand = {
	id: string
	minDistanceFromSun?: number
	maxDistanceFromSun?: number
	planetSize: { min: number; max: number }
	moonSize?: { min: number; max: number }
	isStar: boolean
	isAsteroid: boolean
	colonizable: boolean
}

const shape = (
	JSON.parse(readFileSync(`${GENERATED}/galaxy-shapes.json`, "utf8")) as { shapes: GalaxyShapeRow[] }
).shapes.find((row) => row.id === SHAPE)!
const sizeFile = JSON.parse(readFileSync(`${GENERATED}/galaxy-size.json`, "utf8")) as {
	scenario: (HyperlaneConfig & {
		numStars: number
		radius: number
		numEmpireDefault: number
		colonizablePlanetOdds: number
		numNebulas: number
		nebulaSize: number
		nebulaMinDist: number
	})[]
	constants: (HyperlaneConfig & {
		galaxyGenerationRelaxIterations: number
		galaxyGenerationCenterDummyPoints: number
		guaranteedColoniesDefault: number
	})[]
}
const size = sizeFile.scenario[0]!
const constants = sizeFile.constants[0]!
const classById = new Map(
	(JSON.parse(readFileSync(`${GENERATED}/planet-classes.json`, "utf8")) as { classes: ClassBand[] }).classes.map(
		(entry) => [entry.id, entry],
	),
)
const starById = new Map(TABLES.starClasses().classes.map((entry) => [entry.id, entry]))

const hyperlaneConfig: HyperlaneConfig = {
	maxHyperlaneDistance: size.maxHyperlaneDistance,
	homeSystemPartitions: size.homeSystemPartitions,
	openSpacePartitions: size.openSpacePartitions,
	hyperlaneGenRemovedMaxDist: constants.hyperlaneGenRemovedMaxDist,
	hyperlaneGenRemoveTooManyEdges: constants.hyperlaneGenRemoveTooManyEdges,
}

const placementConfig: PlacementConfig = {
	shape,
	radius: size.radius,
	systemCount: size.numStars,
	relaxIterations: constants.galaxyGenerationRelaxIterations,
	dummyPoints: constants.galaxyGenerationCenterDummyPoints,
	maxHyperlaneDistance: size.maxHyperlaneDistance,
}

const systemsConfig: SystemsConfig = {
	guaranteedColonies: constants.guaranteedColoniesDefault,
	colonizablePlanetOdds: size.colonizablePlanetOdds,
	numNebulas: size.numNebulas,
	nebulaSize: size.nebulaSize,
	nebulaMinDist: size.nebulaMinDist,
}

function bodySizes(entry: TemplateSatellite): (Range | undefined)[] {
	const nested = entry.kind === "planet" ? entry.satellites.flatMap(bodySizes) : []
	return entry.class === "star" ? nested : [entry.size, ...nested]
}

const templateSizes = new Map(
	TABLES.systemTemplates().templates.map((template) => [
		template.id,
		template.sequence.flatMap((entry) => (entry.kind === "planet" ? bodySizes(entry) : [])),
	]),
)

function sizeAllowed({ template, value, entry, moon }: { template: string; value: number; entry: ClassBand; moon: boolean }) {
	const own = moon ? (entry.moonSize ?? entry.planetSize) : entry.planetSize
	const ranges = [own, ...(templateSizes.get(template) ?? []).filter((range) => range !== undefined)]
	return ranges.some((range) => value >= range!.min && value <= range!.max)
}

const mean = (xs: number[]) => (xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length)

function share(counts: Map<string, number>, total: number): Record<string, number> {
	return Object.fromEntries(
		[...counts.entries()].sort((a, b) => b[1] - a[1]).map(([key, value]) => [key, value / total]),
	)
}

function bump(counts: Map<string, number>, key: string) {
	counts.set(key, (counts.get(key) ?? 0) + 1)
}

function jumpsFrom({
	offset,
	list,
	source,
}: {
	offset: Int32Array
	list: Int32Array
	source: number
}): Int32Array {
	const dist = new Int32Array(offset.length - 1).fill(-1)
	dist[source] = 0
	const queue = [source]
	for (let head = 0; head < queue.length; head++) {
		const node = queue[head]!
		for (let k = offset[node]!; k < offset[node + 1]!; k++) {
			const other = list[k]!
			if (dist[other] !== -1) continue
			dist[other] = dist[node]! + 1
			queue.push(other)
		}
	}
	return dist
}

function build(seed: number) {
	for (let attempt = 0; attempt < 5; attempt++) {
		const rng = RNG.createRng({ seed: seed + attempt })
		const positions = PLACEMENT.generate({ config: placementConfig, rng })
		const homes = HOMES.select({
			config: { count: size.numEmpireDefault, spacing: shape.countries },
			positions,
			rng,
		})
		if (!homes) continue
		const graph = HYPERLANES.build({
			config: hyperlaneConfig,
			positions,
			homes,
			rng,
			coreRadius: PLACEMENT.emptyCoreRadius({ config: placementConfig }),
		})
		const species: Species[] = Array.from({ length: homes.length }, (_, i) =>
			SPECIES.roll({ rng, archetype: ARCHETYPES[i % ARCHETYPES.length]!, extraPoints: 0, drawbacks: true }),
		)
		const contents = SYSTEM_TEMPLATES.generate({
			config: systemsConfig,
			positions,
			graph,
			homes,
			idealClasses: species.map((entry) => entry.idealClass),
			homeTemplates: [],
			fixed: [],
			rng,
		})
		const deposits = DEPOSITS.roll({ contents, rng })
		const features = PLANET_FEATURES.roll({ contents, deposits, rng })
		return { positions, homes, graph, species, contents, deposits, features }
	}
	throw new Error(`no valid galaxy for seed ${seed}`)
}

describe("starreach generation: systems, deposits, blockers, features, habitability", () => {
	it(`${SEEDS} seeds`, { timeout: 600_000 }, () => {
		const t0 = performance.now()
		const planetsPerSystem: number[] = []
		const asteroidsPerSystem: number[] = []
		const moonsPerSystem: number[] = []
		const bodiesPerSystem: number[] = []
		const homeBodies: number[] = []
		const specialBodies: number[] = []
		const starCounts = new Map<string, number>()
		let nonHomeSystems = 0
		let multiStar = 0
		let specialStar = 0
		const colonizablePerSystem: number[] = []
		const colonizableSystemShare: number[] = []
		let bandPlanets = 0
		let bandHabitable = 0
		let bandHabitableAB = 0
		let bandPlanetsAB = 0
		let orbitalBodies = 0
		let orbitalWithDeposit = 0
		const blockersPerWorld: number[] = []
		const slotsPerWorld: number[] = []
		const blockerCountHist = new Map<string, number>()
		let blockerLarge = 0
		let blockerTotal = 0
		let worldsWithoutBlocker = 0
		const nonBlockerDeposits: number[] = []
		const capSums = { generator: [] as number[], mining: [] as number[], farming: [] as number[] }
		let habitableBodies = 0
		let habitableWithFeature = 0
		const featureCountHist = new Map<string, number>()
		const featureCounts = new Map<string, number>()
		const nebulaCounts: number[] = []
		const nebulaShare: number[] = []
		const firstColonyJumps: number[] = []
		const secondColonyJumps: number[] = []
		const templateUse = new Map<string, number>()
		let volcanicTomb = 0
		let colonizableTotal = 0
		const habitabilityIdeal: number[] = []
		const habitabilityVolcanic: Record<string, number[]> = { biological: [], lithoid: [], machine: [] }

		const largeBlockers = new Set(
			TABLES.blockers()
				.blockers.filter((blocker) => blocker.districtCapAdd <= -2)
				.map((blocker) => blocker.id),
		)
		const blockerById = new Map(TABLES.blockers().blockers.map((blocker) => [blocker.id, blocker]))
		const depositById = new Map(TABLES.deposits().deposits.map((deposit) => [deposit.id, deposit]))
		const featureRows = new Map(TABLES.worlds().features.map((row) => [row.id, row]))
		const givenFeatures = new Map<string, string>(TABLES.worlds().constants[0].candidates.map((row) => [row.feature, row.modifier]))
		const constantsDeposits = TABLES.deposits().constants[0]
		const economyConstants = TABLES.economy().constants[0]
		const featureMax = TABLES.worlds().constants[0].featureMax

		for (let seed = 1; seed <= SEEDS; seed++) {
			const { homes, graph, species, contents, deposits, features, positions } = build(seed)
			const { bodies, systems } = contents
			expect(systems.count).toBe(size.numStars)

			const homeSystems = new Set<number>()
			for (let s = 0; s < systems.count; s++) if (systems.homeEmpire[s]! >= 0) homeSystems.add(s)
			expect(homeSystems.size).toBe(homes.length)

			homes.forEach((home, empire) => {
				const dist = jumpsFrom({ offset: graph.laneAdjOffset, list: graph.laneAdjList, source: home })
				expect(systems.homeEmpire[home]).toBe(empire)
				let homeworlds = 0
				let first = -1
				let second = -1
				for (let b = 0; b < bodies.count; b++) {
					const s = bodies.system[b]!
					if (bodies.homeEmpire[b] === empire) {
						homeworlds++
						expect(s).toBe(home)
						expect(bodies.classId[b]).toBe(species[empire]!.idealClass)
						expect(bodies.size[b]!).toBeGreaterThanOrEqual(18)
						expect(bodies.size[b]!).toBeLessThanOrEqual(21)
						expect(
							SPECIES_HABITABILITY.of({
								species: species[empire]!,
								planetClass: bodies.classId[b]!,
								homeworld: true,
							}),
						).toBeCloseTo(1, 9)
					}
					if (systems.neighborOf[s] !== empire) continue
					if (bodies.guaranteed[b] === 1) first = dist[s]!
					if (bodies.guaranteed[b] === 2) second = dist[s]!
				}
				expect(homeworlds).toBe(1)
				expect(first).toBeGreaterThanOrEqual(1)
				expect(first).toBeLessThanOrEqual(3)
				expect(second).toBeGreaterThanOrEqual(1)
				expect(second).toBeLessThanOrEqual(6)
				firstColonyJumps.push(first)
				secondColonyJumps.push(second)
			})

			let colonizableSystems = 0
			for (let s = 0; s < systems.count; s++) {
				const template = systems.template[s]!
				bump(templateUse, template)
				const first = systems.firstBody[s]!
				const count = systems.bodyCount[s]!
				const starClass = starById.get(systems.starClass[s]!)!
				let planets = 0
				let asteroids = 0
				let moons = 0
				let colonizable = 0
				const home = homeSystems.has(s)
				const random = !home && systems.neighborOf[s]! < 0
				let stars = 0
				for (let b = first; b < first + count; b++) {
					const entry = classById.get(bodies.classId[b]!)!
					expect(entry).toBeTruthy()
					const hostIsStar = bodies.parent[b]! >= 0 && classById.get(bodies.classId[bodies.parent[b]!]!)!.isStar
					const isMoon = bodies.parent[b]! >= 0 && !hostIsStar
					if (entry.isStar) {
						stars++
						continue
					}
					if (isMoon) moons++
					else if (entry.isAsteroid) asteroids++
					else planets++
					if (!SPECIAL_TEMPLATES.has(template)) expect(sizeAllowed({ template, value: bodies.size[b]!, entry, moon: isMoon })).toBe(true)
					const radius = isMoon ? bodies.orbit[bodies.parent[b]!]! : bodies.orbit[b]!
					const basic = !SPECIAL_TEMPLATES.has(template) && (template.startsWith("basic") || template.startsWith("binary") || template.startsWith("trinary") || template.startsWith("asteroid") || template.startsWith("special"))
					if (basic && !entry.isAsteroid && entry.id !== "barren-cold" && !hostIsStar && entry.minDistanceFromSun !== undefined) {
						expect(radius, `${template} ${entry.id}`).toBeGreaterThanOrEqual(entry.minDistanceFromSun!)
						expect(radius - orbitSlack({ template }), `${template} ${entry.id} orbit ${bodies.orbit[b]} moon ${isMoon}`).toBeLessThanOrEqual(entry.maxDistanceFromSun!)
						expect(starClass.planetOdds[entry.id] ?? 1).toBeGreaterThan(0)
					}
					if (entry.colonizable && !home && bodies.guaranteed[b] === 0 && !isMoon) {
						colonizable++
					}
					if (entry.colonizable) {
						colonizableTotal++
						if (entry.id === "volcanic" || entry.id === "tomb") {
							volcanicTomb++
							if (!SPECIAL_TEMPLATES.has(template)) expect(radius).toBeGreaterThanOrEqual(entry.minDistanceFromSun!)
						}
					}
					if (random && !isMoon && radius >= BAND_MIN && radius <= BAND_MAX && !entry.isAsteroid) {
						const ab = starClass.planetOdds.temperate === 0.4
						bandPlanets++
						if (ab) bandPlanetsAB++
						const regular = TABLES.habitability().preferences.some((row) => row.idealClass === entry.id)
						if (regular) {
							bandHabitable++
							if (ab) bandHabitableAB++
						}
					}
				}
				expect(stars).toBeGreaterThanOrEqual(1)
				const total = count - stars
				if (home) homeBodies.push(total)
				else if (template.startsWith("special")) specialBodies.push(total)
				else {
					planetsPerSystem.push(planets)
					asteroidsPerSystem.push(asteroids)
					moonsPerSystem.push(moons)
					bodiesPerSystem.push(total)
				}
				if (!home && systems.neighborOf[s]! < 0) {
					nonHomeSystems++
					bump(starCounts, systems.starClass[s]!)
					if (systems.starClass[s]!.startsWith("binary") || systems.starClass[s]!.startsWith("trinary")) multiStar++
					if (template.startsWith("special")) specialStar++
					colonizablePerSystem.push(colonizable)
					if (colonizable > 0) colonizableSystems++
				}
			}
			colonizableSystemShare.push(colonizableSystems / nonHomeSystems)

			nebulaCounts.push(contents.nebulas.length)
			expect(contents.nebulas.length).toBe(size.numNebulas)
			for (let i = 0; i < contents.nebulas.length; i++)
				for (let j = i + 1; j < contents.nebulas.length; j++)
					expect(
						Math.hypot(
							contents.nebulas[i]!.x - contents.nebulas[j]!.x,
							contents.nebulas[i]!.y - contents.nebulas[j]!.y,
						),
					).toBeGreaterThanOrEqual(size.nebulaMinDist)
			let inNebula = 0
			for (let s = 0; s < systems.count; s++) inNebula += systems.inNebula[s]!
			nebulaShare.push(inNebula / systems.count)
			expect(positions.x.length).toBe(systems.count)

			for (let b = 0; b < bodies.count; b++) {
				const entry = classById.get(bodies.classId[b]!)!
				const context = SYSTEM_TEMPLATES.contextOf({ contents, body: b })
				const homeworld = bodies.homeEmpire[b]! >= 0
				const held = [...deposits.deposits[b]!, ...deposits.blockers[b]!]
				const placed = features.features[b]!
				expect(placed.filter((id) => !givenFeatures.has(id)).length).toBeLessThanOrEqual(featureMax)
				if (homeworld) {
					expect(deposits.blockers[b]!.length).toBe(0)
					expect(placed.length).toBe(0)
				}
				if (entry.isStar) expect(placed.length).toBe(0)
				for (const [a, c] of EXCLUSIVE_PAIRS) {
					expect(placed.includes(a!) && placed.includes(c!)).toBe(false)
				}
				const replay = { ...context, deposits: held, features: [] as string[] }
				if (!entry.isStar) {
					replay.freeDistricts = {
						city: deposits.districtSlots[b]!,
						generator: deposits.generatorCap[b]!,
						mining: deposits.miningCap[b]!,
						farming: deposits.farmingCap[b]!,
					}
					for (const id of placed) {
						if (givenFeatures.has(id)) continue
						const weight = CONDITIONS.weight({ weight: featureRows.get(id)!.weight, context: replay })
						expect(weight).toBeGreaterThan(0)
						replay.features.push(id)
					}
				}
				if (entry.colonizable) {
					if (!homeworld) {
						const placedBlockers = deposits.blockers[b]!
						let free = economyConstants.districtsBase + economyConstants.districtsPerPlanetSize * bodies.size[b]!
						for (const id of placedBlockers) {
							const blocker = blockerById.get(id)!
							expect(free + blocker.districtCapAdd).toBeGreaterThanOrEqual(2)
							expect(CONDITIONS.evaluate({ predicate: blocker.potential, context })).toBe(true)
							free += blocker.districtCapAdd
							blockerTotal++
							if (largeBlockers.has(id)) blockerLarge++
						}
						expect(deposits.districtSlots[b]).toBe(Math.max(0, free))
						blockersPerWorld.push(placedBlockers.length)
						slotsPerWorld.push(deposits.districtSlots[b]!)
						bump(blockerCountHist, String(placedBlockers.length))
						const anyBlocker = TABLES.blockers().blockers.some(
							(blocker) =>
								CONDITIONS.evaluate({ predicate: blocker.potential, context }) &&
								CONDITIONS.weight({ weight: blocker.weight, context: { ...context, freeDistricts: { city: economyConstants.districtsBase + economyConstants.districtsPerPlanetSize * bodies.size[b]! + blocker.districtCapAdd } } }) > 0,
						)
						if (!bodies.noBlockers[b] && anyBlocker) expect(placedBlockers.length).toBeGreaterThanOrEqual(constantsDeposits.minBlockedDeposits)
						if (placedBlockers.length === 0) worldsWithoutBlocker++
					}
					const district = deposits.deposits[b]!
					nonBlockerDeposits.push(district.length)
					const eligible = TABLES.deposits().deposits.filter(
						(deposit) =>
							deposit.colonizable &&
							CONDITIONS.evaluate({ predicate: deposit.potential, context: { ...context, deposits: [] } }) &&
							CONDITIONS.weight({ weight: deposit.weight, context: { ...context, deposits: [] } }) > 0,
					).length
					expect(district.length).toBeGreaterThanOrEqual(Math.min(constantsDeposits.minUnblockedDeposits, eligible))
					for (const id of district) expect(depositById.get(id)!.colonizable).toBe(true)
					for (const cap of [deposits.generatorCap[b]!, deposits.miningCap[b]!, deposits.farmingCap[b]!]) {
						expect(cap).toBeGreaterThanOrEqual(1)
						expect(cap).toBeLessThanOrEqual(15)
					}
					capSums.generator.push(deposits.generatorCap[b]!)
					capSums.mining.push(deposits.miningCap[b]!)
					capSums.farming.push(deposits.farmingCap[b]!)
					if (!homeworld && TABLES.habitability().preferences.some((row) => row.idealClass === entry.id)) {
						habitableBodies++
						if (placed.length > 0) habitableWithFeature++
					}
				} else {
					if (!entry.isStar || bodies.primaryStar[b] === 0) {
						orbitalBodies++
						if (deposits.deposits[b]!.length > 0) orbitalWithDeposit++
					}
					expect(deposits.blockers[b]!.length).toBe(0)
					expect(deposits.deposits[b]!.length).toBeLessThanOrEqual(1)
				}
				bump(featureCountHist, String(placed.length))
				for (const id of placed) bump(featureCounts, id)
			}

			species.forEach((entry) => {
				const modifier = (SPECIES.modifiers({ species: entry }) as Record<string, number | undefined>).habitability ?? 0
				const ideal = SPECIES_HABITABILITY.of({ species: entry, planetClass: entry.idealClass, homeworld: false })
				if (entry.archetype === "biological") expect(ideal).toBeCloseTo(Math.min(1, Math.max(0, 0.8 + modifier)), 9)
				habitabilityIdeal.push(ideal)
				const volcanic = SPECIES_HABITABILITY.of({ species: entry, planetClass: "volcanic", homeworld: false })
				const tomb = SPECIES_HABITABILITY.of({ species: entry, planetClass: "tomb", homeworld: false })
				if (entry.archetype === "machine") {
					expect(volcanic).toBeGreaterThanOrEqual(0.25) // machine_tertiary, 01_species_traits_habitability.txt:582
					expect(tomb).toBeGreaterThanOrEqual(0.5)
				}
				if (entry.archetype === "biological" && modifier === 0 && entry.speciesClass !== "infernal") {
					expect(volcanic).toBe(0)
					expect(tomb).toBe(0)
				}
				habitabilityVolcanic[entry.archetype]?.push(volcanic)
				const table = SPECIES_HABITABILITY.table({ species: entry })
				for (const id of ["dune", "scrub", "grassland", "jungle", "temperate", "oceanic", "taiga", "glacial", "highland"]) {
					if (entry.idealClass === "volcanic" && ["taiga", "glacial", "highland"].includes(id)) expect(table[id]).toBeCloseTo(Math.max(0, modifier), 9)
					else if (entry.speciesClass === "infernal" && ["taiga", "glacial", "highland"].includes(id)) expect(table[id]).toBeLessThanOrEqual(Math.max(0, modifier))
					else expect(table[id]).toBeGreaterThan(0)
				}
				expect(table.garden).toBeCloseTo(Math.min(1, 1 + modifier), 9)
			})
		}

		const seconds = (performance.now() - t0) / 1000
		const lush = featureRows.get("lush")!.modifiers.find((m) => m.key === "district-cap:farming")
		expect(lush?.value).toBe(4)
		const report = {
			seeds: SEEDS,
			shape: SHAPE,
			secondsTotal: seconds,
			secondsPerSeed: seconds / SEEDS,
			bodiesPerSystem: {
				nonHomeMeanBodies: mean(bodiesPerSystem),
				meanPlanets: mean(planetsPerSystem),
				meanAsteroids: mean(asteroidsPerSystem),
				meanMoons: mean(moonsPerSystem),
				homeMeanBodies: mean(homeBodies),
				specialStarMeanBodies: mean(specialBodies),
			},
			starMixNonHome: {
				systems: nonHomeSystems,
				multiStarShare: multiStar / nonHomeSystems,
				specialStarShare: specialStar / nonHomeSystems,
				byClass: share(starCounts, nonHomeSystems),
			},
			colonizable: {
				meanPerSystemExcludingHomeAndGuaranteed: mean(colonizablePerSystem),
				systemShareWithOne: mean(colonizableSystemShare),
				habitableShareOfPlanetsInBand: bandHabitable / bandPlanets,
				habitableShareInBandAroundAB: bandHabitableAB / Math.max(1, bandPlanetsAB),
				volcanicTombShareOfColonizable: volcanicTomb / colonizableTotal,
			},
			guaranteedColonies: {
				firstColonyJumps: mean(firstColonyJumps),
				secondColonyJumps: mean(secondColonyJumps),
			},
			orbitalDeposits: { shareOfNonColonizableWithDeposit: orbitalWithDeposit / orbitalBodies },
			blockers: {
				colonizableNonHomeWorlds: blockersPerWorld.length,
				meanPerWorld: mean(blockersPerWorld),
				distribution: share(blockerCountHist, blockersPerWorld.length),
				largeShare: blockerLarge / Math.max(1, blockerTotal),
				meanDistrictSlotsAfterBlockers: mean(slotsPerWorld),
				shareWithNoBlocker: worldsWithoutBlocker / blockersPerWorld.length,
			},
			deposits: {
				meanNonBlockerPerColonizable: mean(nonBlockerDeposits),
				meanGeneratorCap: mean(capSums.generator),
				meanMiningCap: mean(capSums.mining),
				meanFarmingCap: mean(capSums.farming),
			},
			features: {
				countDistribution: share(featureCountHist, [...featureCountHist.values()].reduce((a, b) => a + b, 0)),
				habitableClassWorldShareWithFeature: habitableWithFeature / habitableBodies,
				perFeatureCount: Object.fromEntries([...featureCounts.entries()].sort((a, b) => b[1] - a[1])),
			},
			nebulas: { meanCount: mean(nebulaCounts), meanSystemShareInside: mean(nebulaShare) },
			habitability: {
				meanIdealClass: mean(habitabilityIdeal),
				volcanicByArchetype: Object.fromEntries(
					Object.entries(habitabilityVolcanic).map(([key, values]) => [key, mean(values)]),
				),
			},
			templateShareAll: share(templateUse, [...templateUse.values()].reduce((a, b) => a + b, 0)),
		}
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/generation-stats.json", JSON.stringify(report, null, 2))
	})
})
