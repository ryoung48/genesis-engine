import { CONDITIONS } from "@/model/starreach/conditions"
import type { PlanetContext } from "@/model/starreach/conditions/types"
import type {
	AssignNeighborsParams,
	BandedClass,
	BodyContextParams,
	SystemPlanetsParams, // M45
	BodyDraft,
	BodySizeParams,
	BuildScope,
	BuildSystemParams,
	ClassPoolParams,
	FindNeighborParams,
	GenerateSystemsParams,
	Nebula,
	NebulaFlagParams,
	PackParams,
	PackResult,
	PickClassParams,
	PickStarParams,
	PickTemplateParams,
	PlaceNebulasParams,
	PlaceBodyParams,
	PlaceSatellitesParams,
	RangeRollParams,
	ResolveNeighborsParams,
	SystemAssignment,
	BodyTable,
	DraftSystemParams,
	NebulaAtParams,
	PackOneParams,
	SystemContents,
	SystemsConfig,
	SystemDraft,
} from "@/model/starreach/generation/systems/types"
import { SPECIAL_PLACEMENT } from "@/model/starreach/generation/special/placement"
import { TABLES } from "@/model/starreach/tables"
import type { StarClass, SystemTemplate } from "@/model/starreach/tables/types"

const ORIGIN_IDEAL_CLASSES = new Set(TABLES.habitability().originPreferences.map((row) => row.idealClass)) // ORIGINS24
const RANDOM_TEMPLATE_GROUPS = ["basic", "special-star"]
const RANDOM_INITIALIZER = "random"
const HOME_GROUP = "home"
const LIST_MARKER = "list"
const NEIGHBOR_COLONY_RANK: Record<string, number> = {
	"neighbor-1-colony": 1,
	neighbor_t1_first_inf_colony: 1, // M43
	"neighbor-2-colony": 2,
}
const NEIGHBOR_EXTRA_JUMPS = 3
const NEIGHBOR_DISTANCE_SAVES: Record<number, number> = { 1: 29, 2: 10, 3: 1 } // 40 guaranteed-colony neighbours in both observer saves: 29 one jump from their home, 10 two, 1 three
const NEBULA_ATTEMPTS_PER_NEBULA = 2000
const NEBULA_DIAMETER_PER_RADIUS = 2
const NO_BLOCKERS = "none"
const NO_FEATURES = "none"

const NEUTRAL_CONTEXT: PlanetContext = {
	kind: "planet",
	planetClass: "",
	climate: null,
	size: 0,
	moons: 0,
	features: [],
	deposits: [],
	systemPlanets: 0, // M45
	freeDistricts: {},
	homeSystem: false,
	homeCluster: false,
	isStar: false,
	asteroid: false,
	inNebula: false,
	isMoon: false,
	hasMoon: false,
	colonizable: false,
	primaryStar: false,
}

let classCache: Map<string, BandedClass> | null = null
let starCache: Map<string, StarClass> | null = null
let templateCache: Map<string, SystemTemplate> | null = null

function classes(): Map<string, BandedClass> {
	classCache ??= new Map(
		TABLES.planetClasses().classes.map((entry) => [entry.id, entry as BandedClass]),
	)
	return classCache
}

function starClasses(): Map<string, StarClass> {
	starCache ??= new Map(TABLES.starClasses().classes.map((entry) => [entry.id, entry]))
	return starCache
}

function templates(): Map<string, SystemTemplate> {
	templateCache ??= new Map(
		[...TABLES.systemTemplates().templates, ...TABLES.specialSystems().templates].map((entry) => [entry.id, entry]),
	)
	return templateCache
}

function rollRange({ rng, range }: RangeRollParams): number {
	if (range.min === range.max) return range.min
	if (Number.isInteger(range.min) && Number.isInteger(range.max)) {
		return rng.randint(range.min, range.max)
	}
	return rng.uniform(range.min, range.max)
}

function pickTemplate({ templates: pool, rng }: PickTemplateParams): SystemTemplate {
	const index = rng.weightedIndex({
		length: pool.length,
		weightAt: (i) => {
			const odds = pool[i]!.usageOdds
			return odds ? CONDITIONS.weight({ weight: odds, context: NEUTRAL_CONTEXT }) : 0
		},
	})
	return pool[Math.max(0, index)]!
}

function randomPool(): SystemTemplate[] {
	return [...templates().values()].filter((template) => RANDOM_TEMPLATE_GROUPS.includes(template.group) && template.usageOdds)
}

function config(): SystemsConfig {
	const scenario = TABLES.galaxySize().scenario[0]
	return {
		guaranteedColonies: TABLES.galaxySize().constants[0].guaranteedColoniesDefault,
		colonizablePlanetOdds: scenario.colonizablePlanetOdds,
		numNebulas: scenario.numNebulas,
		nebulaSize: scenario.nebulaSize,
		nebulaMinDist: scenario.nebulaMinDist,
	}
}

function pickStar({ template, rng }: PickStarParams): string {
	if (template.star) return template.star
	const randomizer = TABLES.starClasses().randomizers.find((entry) => entry.id === template.randomizer)
	const stars = randomizer?.stars ?? []
	const index = rng.weightedIndex({
		length: stars.length,
		weightAt: (i) => starClasses().get(stars[i]!)?.spawnOdds ?? 0,
	})
	return stars[Math.max(0, index)]!
}

function classPool({ config, marker, radius, starClass, moon }: ClassPoolParams): {
	entry: BandedClass
	weight: number
}[] {
	const pool: { entry: BandedClass; weight: number }[] = []
	for (const entry of classes().values()) {
		if (entry.isStar || entry.spawnOdds <= 0) continue
		if (moon && !entry.canBeMoon) continue
		if (marker === "random-asteroid") {
			if (entry.isAsteroid) pool.push({ entry, weight: entry.spawnOdds })
			continue
		}
		if (entry.isAsteroid) continue
		if (marker === "random-colonizable" && !entry.colonizable) continue
		if (marker === "random-non-colonizable" && entry.colonizable) continue
		if (entry.minDistanceFromSun === undefined || entry.maxDistanceFromSun === undefined) continue
		if (radius < entry.minDistanceFromSun || radius > entry.maxDistanceFromSun) continue
		const override = starClass.planetOdds[entry.id] ?? 1
		const colonizable = entry.colonizable ? config.colonizablePlanetOdds : 1
		pool.push({ entry, weight: entry.spawnOdds * override * colonizable })
	}
	return pool
}

function pickClass({
	config,
	marker,
	classList,
	radius,
	starClass,
	idealClass,
	moon,
	rng,
}: PickClassParams): BandedClass | null {
	if (marker === "ideal-design" && ORIGIN_IDEAL_CLASSES.has(idealClass)) return pickClass({ config, marker: "random-non-colonizable", classList, radius, starClass, idealClass, moon, rng }) // ORIGINS24: non_colonizable_planet_class_neighbor (00_origins.txt 2031)
	if (marker === "ideal" || marker === "ideal-design") return classes().get(idealClass) ?? null
	if (marker === LIST_MARKER) return classes().get(rng.choice(classList)) ?? null
	const fixed = marker === null ? undefined : classes().get(marker)
	if (fixed) return fixed
	const pool = classPool({ config, marker, radius, starClass, moon })
	const index = rng.weightedIndex({ length: pool.length, weightAt: (i) => pool[i]!.weight })
	return index < 0 ? null : pool[index]!.entry
}

function bodySize({ planetClass, fixed, moon, rng }: BodySizeParams): number {
	const range = fixed ?? (moon ? planetClass.moonSize : undefined) ?? planetClass.planetSize
	return rollRange({ rng, range })
}

function placeBody({ scope, entry, pickRadius, orbit, host }: PlaceBodyParams): void {
	const { config, system, starClass, empire, guaranteedRank, idealClass, rng, draft } = scope
	const angle = rollRange({ rng, range: entry.orbitAngle })
	const moon = entry.kind === "moon"
	const body: BodyDraft = {
		system,
		parent: host,
		classId: "",
		size: 0,
		orbit,
		angle,
		ring: false,
		moons: 0,
		primaryStar: false,
		homeEmpire: entry.homePlanet ? empire : -1,
		guaranteed: 0,
		noBlockers: entry.depositBlockers === NO_BLOCKERS,
		noFeatures: entry.features === NO_FEATURES,
		ops: entry.ops,
	}
	if (entry.class === "star") {
		const classId = starClass.bodies[scope.starsPlaced]
		scope.starsPlaced++
		if (!classId) return
		body.classId = classId
		body.size = bodySize({ planetClass: classes().get(classId)!, fixed: entry.size, moon: false, rng })
		body.primaryStar = true
		body.homeEmpire = -1
		body.noBlockers = true
		body.noFeatures = true
	} else {
		const planetClass = pickClass({
			config,
			marker: entry.class,
			classList: entry.classList,
			radius: pickRadius,
			starClass,
			idealClass,
			moon,
			rng,
		})
		if (!planetClass) return
		body.classId = planetClass.id
		body.size = bodySize({ planetClass, fixed: entry.size, moon, rng })
		body.ring = entry.hasRing ?? (!moon && rng.random() < planetClass.chanceOfRing)
		body.guaranteed = entry.class === "ideal-design" ? guaranteedRank : 0
	}
	const index = draft.bodies.length
	draft.bodies.push(body)
	if (moon) draft.bodies[host]!.moons++
	if (entry.kind === "planet") placeSatellites({ scope, entry, host: index, pickRadius })
}

function placeSatellites({ scope, entry, host, pickRadius }: PlaceSatellitesParams): void {
	let local = entry.satelliteOffset
	for (const satellite of entry.satellites) {
		const count = rollRange({ rng: scope.rng, range: satellite.count })
		for (let i = 0; i < count; i++) {
			const satellitePick = satellite.kind === "moon" ? pickRadius - entry.satelliteOffset : local
			local += rollRange({ rng: scope.rng, range: satellite.orbitDistance })
			placeBody({ scope, entry: satellite, pickRadius: satellitePick, orbit: local, host })
		}
	}
}

function buildSystem({
	config,
	template,
	system,
	empire,
	guaranteedRank,
	idealClass,
	rng,
}: BuildSystemParams): SystemDraft {
	const starId = pickStar({ template, rng })
	const draft: SystemDraft = { bodies: [], starClass: starId, belts: template.belts }
	const scope: BuildScope = {
		config,
		system,
		starClass: starClasses().get(starId)!,
		empire,
		guaranteedRank,
		idealClass,
		rng,
		draft,
		starsPlaced: 0,
	}
	let radius = 0
	for (const entry of template.sequence) {
		if (entry.kind === "change-orbit") {
			radius += entry.value
			continue
		}
		if (entry.kind === "neighbor") continue
		const count = rollRange({ rng, range: entry.count })
		for (let i = 0; i < count; i++) {
			const pickRadius = radius
			radius += rollRange({ rng, range: entry.orbitDistance })
			placeBody({ scope, entry, pickRadius, orbit: radius, host: -1 })
		}
	}
	return draft
}

function findNeighbor({ assignment, graph, rng, source, jumps }: FindNeighborParams): number {
	const reach = jumps.max + NEIGHBOR_EXTRA_JUMPS
	const byDistance: number[][] = Array.from({ length: reach + 1 }, (): number[] => [])
	const seen = new Map<number, number>([[source, 0]])
	let frontier = [source]
	for (let distance = 1; distance <= reach; distance++) {
		const next: number[] = []
		for (const node of frontier) {
			for (let k = graph.laneAdjOffset[node]!; k < graph.laneAdjOffset[node + 1]!; k++) {
				const other = graph.laneAdjList[k]!
				if (seen.has(other)) continue
				seen.set(other, distance)
				next.push(other)
				if (assignment.template[other] === "") byDistance[distance]!.push(other)
			}
		}
		frontier = next
	}
	const inRange: number[] = []
	for (let distance = jumps.min; distance <= jumps.max; distance++) {
		if (byDistance[distance]!.length > 0) inRange.push(distance)
	}
	const drawn = rng.weightedIndex({ length: inRange.length, weightAt: (i) => NEIGHBOR_DISTANCE_SAVES[inRange[i]!] ?? 0 })
	if (drawn >= 0) return rng.choice(byDistance[inRange[drawn]!]!)
	for (let distance = jumps.min; distance <= reach; distance++) {
		const candidates = byDistance[distance]!
		if (candidates.length > 0) return rng.choice(candidates)
	}
	return -1
}

function resolveNeighbors({
	assignment,
	config,
	graph,
	rng,
	source,
	empire,
	entries,
}: ResolveNeighborsParams): void {
	for (const entry of entries) {
		if (entry.kind !== "neighbor") continue
		if (entry.requiresGuaranteedColonies > config.guaranteedColonies) continue
		const template = templates().get(entry.template)
		if (!template) continue
		const target = findNeighbor({ assignment, graph, rng, source, jumps: entry.jumps })
		if (target < 0) continue
		assignment.template[target] = template.id
		assignment.neighborOf[target] = empire
		assignment.guaranteedRank[target] = NEIGHBOR_COLONY_RANK[template.id] ?? 0
		resolveNeighbors({
			assignment,
			config,
			graph,
			rng,
			source: target,
			empire,
			entries: template.sequence,
		})
	}
}

function assignNeighbors({ config, graph, homes, homeTemplates: forcedTemplates, rng }: AssignNeighborsParams): SystemAssignment {
	const count = graph.laneAdjOffset.length - 1
	const assignment: SystemAssignment = {
		template: new Array<string>(count).fill(""),
		homeEmpire: new Int16Array(count).fill(-1),
		neighborOf: new Int16Array(count).fill(-1),
		guaranteedRank: new Uint8Array(count),
	}
	const homePool = [...templates().values()].filter((template) => template.group === HOME_GROUP)
	const homeTemplates = [...homes.keys()].map((empire) => {
		const drawn = rng.choice(homePool)
		return forcedTemplates[empire] ? templates().get(forcedTemplates[empire]!)! : drawn
	})
	homes.forEach((home, empire) => {
		assignment.template[home] = homeTemplates[empire]!.id
		assignment.homeEmpire[home] = empire
		assignment.neighborOf[home] = empire
	})
	homes.forEach((home, empire) => {
		resolveNeighbors({
			assignment,
			config,
			graph,
			rng,
			source: home,
			empire,
			entries: homeTemplates[empire]!.sequence,
		})
	})
	return assignment
}

function placeNebulas({ config, positions, rng }: PlaceNebulasParams): Nebula[] {
	const nebulas: Nebula[] = []
	const total = positions.x.length
	const minSq = config.nebulaMinDist * config.nebulaMinDist
	for (let attempt = 0; attempt < config.numNebulas * NEBULA_ATTEMPTS_PER_NEBULA; attempt++) {
		if (nebulas.length >= config.numNebulas) break
		const star = rng.randint(0, total - 1)
		const x = positions.x[star]!
		const y = positions.y[star]!
		const clear = nebulas.every((nebula) => (nebula.x - x) ** 2 + (nebula.y - y) ** 2 >= minSq)
		if (clear) nebulas.push({ x, y, radius: config.nebulaSize / NEBULA_DIAMETER_PER_RADIUS })
	}
	return nebulas
}

function nebulaFlags({ positions, nebulas }: NebulaFlagParams): Uint8Array {
	const flags = new Uint8Array(positions.x.length)
	for (let s = 0; s < flags.length; s++) {
		flags[s] = nebulas.some(
			(nebula) =>
				(nebula.x - positions.x[s]!) ** 2 + (nebula.y - positions.y[s]!) ** 2 <=
				nebula.radius * nebula.radius,
		)
			? 1
			: 0
	}
	return flags
}

function bodyTable(count: number): BodyTable {
	return {
		count,
		system: new Int32Array(count),
		parent: new Int32Array(count),
		classId: new Array<string>(count),
		size: new Uint8Array(count),
		orbit: new Float32Array(count),
		angle: new Float32Array(count),
		ring: new Uint8Array(count),
		moons: new Uint8Array(count),
		primaryStar: new Uint8Array(count),
		homeEmpire: new Int16Array(count),
		guaranteed: new Uint8Array(count),
		noBlockers: new Uint8Array(count),
		noFeatures: new Uint8Array(count),
	}
}

function empty(): SystemContents {
	return {
		bodies: bodyTable(0),
		systems: {
			count: 0,
			firstBody: new Int32Array(0),
			bodyCount: new Int32Array(0),
			starClass: [],
			template: [],
			inNebula: new Uint8Array(0),
			homeEmpire: new Int16Array(0),
			neighborOf: new Int16Array(0),
			belts: [],
			madeBodies: {},
			specialOps: {},
		},
		nebulas: [],
	}
}

function pack({ drafts, assignment, template, inNebula }: PackParams): PackResult {
	const specialOps: SystemContents["systems"]["specialOps"] = {}
	const total = drafts.reduce((sum, draft) => sum + draft.bodies.length, 0)
	const bodies = bodyTable(total)
	const count = drafts.length
	const firstBody = new Int32Array(count)
	const bodyCount = new Int32Array(count)
	let cursor = 0
	drafts.forEach((draft, s) => {
		firstBody[s] = cursor
		bodyCount[s] = draft.bodies.length
		for (const body of draft.bodies) {
			bodies.system[cursor] = body.system
			bodies.parent[cursor] = body.parent < 0 ? -1 : firstBody[s]! + body.parent
			bodies.classId[cursor] = body.classId
			bodies.size[cursor] = body.size
			bodies.orbit[cursor] = body.orbit
			bodies.angle[cursor] = body.angle
			bodies.ring[cursor] = body.ring ? 1 : 0
			bodies.moons[cursor] = body.moons
			bodies.primaryStar[cursor] = body.primaryStar ? 1 : 0
			bodies.homeEmpire[cursor] = body.homeEmpire
			bodies.guaranteed[cursor] = body.guaranteed
			bodies.noBlockers[cursor] = body.noBlockers ? 1 : 0
			bodies.noFeatures[cursor] = body.noFeatures ? 1 : 0
			if (body.ops !== undefined) specialOps[cursor] = body.ops
			cursor++
		}
	})
	const systems: SystemContents["systems"] = {
		count,
		firstBody,
		bodyCount,
		starClass: drafts.map((draft) => draft.starClass),
		template: [...template],
		inNebula,
		homeEmpire: assignment.homeEmpire,
		neighborOf: assignment.neighborOf,
		belts: drafts.map((draft) => draft.belts.map((belt) => ({ ...belt }))),
		madeBodies: {},
		specialOps,
	}
	return { bodies, systems }
}

function generate({
	config,
	positions,
	graph,
	homes,
	idealClasses,
	homeTemplates,
	fixed,
	rng,
}: GenerateSystemsParams): SystemContents {
	const assignment = assignNeighbors({ config, graph, homes, homeTemplates, rng })
	for (const entry of fixed) assignment.template[entry.system] = entry.template // M25
	const nebulas = placeNebulas({ config, positions, rng })
	const inNebula = nebulaFlags({ positions, nebulas })
	const random = randomPool()
	SPECIAL_PLACEMENT.assign({ assignment, graph, homes, templates: templates(), poolWeight: random.reduce((sum, template) => sum + CONDITIONS.weight({ weight: template.usageOdds!, context: NEUTRAL_CONTEXT }), 0), rng })
	for (let system = 0; system < assignment.template.length; system++) { // M25: special templates with neighbor entries (ratlings)
		const placed = templates().get(assignment.template[system]!)
		if (placed !== undefined && assignment.homeEmpire[system] < 0 && assignment.neighborOf[system] < 0) resolveNeighbors({ assignment, config, graph, rng, source: system, empire: -1, entries: placed.sequence })
	}
	const drafts: SystemDraft[] = []
	const used: string[] = []
	for (let system = 0; system < positions.x.length; system++) {
		const assigned = assignment.template[system]!
		const template = assigned ? templates().get(assigned)! : pickTemplate({ templates: random, rng })
		const empire = assignment.neighborOf[system]!
		drafts.push(
			buildSystem({
				config,
				template,
				system,
				empire,
				guaranteedRank: assignment.guaranteedRank[system]!,
				idealClass: empire >= 0 ? idealClasses[empire]! : "",
				rng,
			}),
		)
		used.push(template.id)
	}
	const { bodies, systems } = pack({ drafts, assignment, template: used, inNebula })
	return { bodies, systems, nebulas }
}

function draftOf({ template, system, empire, idealClass, rng }: DraftSystemParams): { draft: SystemDraft; template: string } {
	const row = template === RANDOM_INITIALIZER ? pickTemplate({ templates: randomPool(), rng }) : templates().get(template)
	if (row === undefined) throw new Error(`unknown system template ${template}`)
	return { draft: buildSystem({ config: config(), template: row, system, empire, guaranteedRank: 0, idealClass, rng }), template: row.id }
}

function packOne({ draft, template, empire, inNebula }: PackOneParams): PackResult {
	const assignment: SystemAssignment = { template: [template], homeEmpire: new Int16Array(1).fill(-1), neighborOf: new Int16Array(1).fill(empire), guaranteedRank: new Uint8Array(1) }
	return pack({ drafts: [draft], assignment, template: [template], inNebula: new Uint8Array([inNebula ? 1 : 0]) })
}

function inNebulaAt({ nebulas, x, y }: NebulaAtParams): boolean {
	return nebulaFlags({ positions: { x: new Float64Array([x]), y: new Float64Array([y]) }, nebulas })[0] === 1
}

function systemPlanets({ contents, system }: SystemPlanetsParams): number { // M45: num_planets_in_system counts the non-star bodies that orbit a star directly
	const { bodies, systems } = contents
	let count = 0
	for (let body = systems.firstBody[system]!; body < systems.firstBody[system]! + systems.bodyCount[system]!; body++) {
		const entry = classes().get(bodies.classId[body]!)
		if (entry === undefined || entry.isStar) continue // M43d: a removed body has no class row
		if (bodies.parent[body]! < 0 || classes().get(bodies.classId[bodies.parent[body]!]!)?.isStar === true) count += 1
	}
	return count
}

function contextOf({ contents, body }: BodyContextParams): PlanetContext {
	const { bodies, systems } = contents
	const entry = classes().get(bodies.classId[body]!)!
	const system = bodies.system[body]!
	const home = systems.homeEmpire[system]! >= 0
	return {
		kind: "planet",
		planetClass: entry.id,
		climate: entry.climate,
		size: bodies.size[body]!,
		moons: bodies.moons[body]!,
		features: [],
		deposits: [],
		systemPlanets: systemPlanets({ contents, system }), // M45
		freeDistricts: {},
		homeSystem: home,
		homeCluster: home,
		isStar: entry.isStar,
		asteroid: entry.isAsteroid,
		inNebula: systems.inNebula[system] === 1,
		isMoon: bodies.parent[body]! >= 0 && !classes().get(bodies.classId[bodies.parent[body]!]!)!.isStar,
		hasMoon: bodies.moons[body]! > 0,
		colonizable: entry.colonizable,
		primaryStar: bodies.primaryStar[body] === 1,
	}
}

export const SYSTEM_TEMPLATES = { generate, contextOf, empty, systemPlanets, config, draftOf, packOne, inNebulaAt } // M45
