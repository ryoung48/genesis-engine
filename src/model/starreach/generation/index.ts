import { NATION_COLORS } from "@/model/shared/color/nation-colors"
import { RNG } from "@/model/shared/random/rng"
import { GALAXY_IDENTITY } from "@/model/celestial/galaxy/galaxy-identity"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { PLANET_FEATURES } from "@/model/starreach/generation/features"
import { HOMES } from "@/model/starreach/generation/homes"
import { HYPERLANES } from "@/model/starreach/generation/hyperlanes"
import type { HyperlaneConfig } from "@/model/starreach/generation/hyperlanes/types"
import { ORIGIN_START } from "@/model/starreach/generation/origins"
import { PLACEMENT } from "@/model/starreach/generation/placement"
import type {
	GalaxyShapeRow,
	PlacementConfig,
} from "@/model/starreach/generation/placement/types"
import { SPECIAL_BODIES } from "@/model/starreach/generation/special/bodies"
import { LCLUSTER_LAYOUT } from "@/model/starreach/generation/special/cluster" // M25
import { SYSTEM_TEMPLATES } from "@/model/starreach/generation/systems"
import type {
	CreateParams,
	LayoutResult,
	RollEmpiresParams,
} from "@/model/starreach/generation/types"
import { GOVERNMENT } from "@/model/starreach/government"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { SPECIES } from "@/model/starreach/species"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"

const MAX_PLACEMENT_REROLLS = 5

function placementConfig(shape: GalaxyShapeRow): PlacementConfig {
	const scenario = TABLES.galaxySize().scenario[0]
	const constants = TABLES.galaxySize().constants[0]
	return {
		shape,
		radius: scenario.radius,
		systemCount: scenario.numStars,
		relaxIterations: constants.galaxyGenerationRelaxIterations,
		dummyPoints: constants.galaxyGenerationCenterDummyPoints,
		maxHyperlaneDistance: scenario.maxHyperlaneDistance,
	}
}

function hyperlaneConfig(): HyperlaneConfig {
	const scenario = TABLES.galaxySize().scenario[0]
	const constants = TABLES.galaxySize().constants[0]
	return {
		maxHyperlaneDistance: scenario.maxHyperlaneDistance,
		homeSystemPartitions: scenario.homeSystemPartitions as HyperlaneConfig["homeSystemPartitions"],
		openSpacePartitions: scenario.openSpacePartitions as HyperlaneConfig["openSpacePartitions"],
		hyperlaneGenRemovedMaxDist: constants.hyperlaneGenRemovedMaxDist,
		hyperlaneGenRemoveTooManyEdges: constants.hyperlaneGenRemoveTooManyEdges,
	}
}

function layout({ seed, shape }: CreateParams): LayoutResult {
	const row = TABLES.galaxyShapes().shapes.find((candidate) => candidate.id === shape)
	if (!row) throw new Error(`unknown galaxy shape ${shape}`)
	const shapeRow = row as GalaxyShapeRow
	const scenario = TABLES.galaxySize().scenario[0]
	const baseSeed = RNG.seedStringToNumber(seed)
	for (let attempt = 0; attempt < MAX_PLACEMENT_REROLLS; attempt++) {
		const rng = RNG.createRng({ seed: baseSeed + attempt })
		const positions = PLACEMENT.generate({ config: placementConfig(shapeRow), rng })
		const homes = HOMES.select({
			config: { count: scenario.numEmpireDefault, spacing: shapeRow.countries },
			positions,
			rng,
		})
		if (!homes) continue
		const graph = HYPERLANES.build({
			config: hyperlaneConfig(),
			positions,
			homes,
			rng,
			coreRadius: PLACEMENT.emptyCoreRadius({ config: placementConfig(shapeRow) }),
		})
		const grown = LCLUSTER_LAYOUT.append({ positions, graph, rng }) // M25: the L-cluster systems sit outside the galaxy, linked among themselves only
		const packed = new Float32Array(grown.positions.x.length * 2)
		for (let i = 0; i < grown.positions.x.length; i++) {
			packed[2 * i] = grown.positions.x[i]!
			packed[2 * i + 1] = grown.positions.y[i]!
		}
		return {
			positions: grown.positions,
			graph: grown.graph,
			fixed: grown.fixed,
			galaxy: {
				shape,
				systemCount: grown.positions.x.length,
				radius: scenario.radius,
				positions: packed,
				laneCount: grown.graph.laneCount,
				lanes: grown.graph.lanes,
				laneAdjOffset: grown.graph.laneAdjOffset,
				laneAdjList: grown.graph.laneAdjList,
				partitionOf: grown.graph.partitionOf,
				homes,
			},
		}
	}
	throw new Error(`no valid galaxy for ${shape} seed ${seed}`)
}

function rollEmpires({ state, count, forced }: RollEmpiresParams): string[] {
	const rng = STATE.rng({ state })
	const homeTemplates: string[] = []
	for (let empire = 0; empire < count; empire++) {
		const setup = forced.find((entry) => entry.empire === empire)
		const archetype = setup?.archetype ?? rng.weightedChoice(SPECIES.archetypeWeights())!
		const rolled = SPECIES.roll({ rng, archetype, extraPoints: 0, drawbacks: true })
		const { speciesClass } = rolled
		const government = setup === undefined ? GOVERNMENT.roll({ rng, archetype, speciesClass }) : GOVERNMENT.derive({ rng, archetype, speciesClass, ethicWeights: setup.ethicWeights, authority: setup.authority, civics: "rolled" })
		const species = SPECIES.conform({ species: rolled, context: EMPIRE_TYPES.context({ species: rolled, government, origin: "default" }) })
		if (setup !== undefined) government.civics = [setup.civic]
		const taken = state.empireTypes.map((existing) => existing.origin)
		const rejected: string[] = []
		let empireType = setup?.origin === undefined ? EMPIRE_TYPES.roll({ rng, species, government, taken, rejected }) : { kind: EMPIRE_TYPES.kind({ authority: government.authority }), origin: setup.origin }
		let start = ORIGIN_START.founder({ rng, species, government, origin: empireType.origin })
		while (!start.fits) {
			rejected.push(empireType.origin)
			empireType = EMPIRE_TYPES.roll({ rng, species, government, taken, rejected })
			start = ORIGIN_START.founder({ rng, species, government, origin: empireType.origin })
		}
		government.name = GOVERNMENT.name({ ...government, origin: empireType.origin })
		homeTemplates.push(start.homeTemplate)
		state.species.push(species)
		state.governments.push(government)
		state.empireTypes.push(empireType)
	}
	return homeTemplates
}

function create({ seed, shape, forced, eras, victoryYears }: CreateParams): GameState {
	const state = STATE.createEmpty({ seed })
	const defaults = TABLES.actors().constants[0]
	state.actors.midGameStart = eras?.midGameStart ?? defaults.midGameStartDefault
	state.actors.endGameStart = eras?.endGameStart ?? defaults.endGameStartDefault
	state.score.victoryYears = victoryYears ?? TABLES.score().constants[0].victoryYearDefault
	const empireCount = TABLES.galaxySize().scenario[0].numEmpireDefault
	const homeTemplates = rollEmpires({ state, count: empireCount, forced: forced ?? [] })

	const { galaxy: laid, positions, graph, fixed } = layout({ seed, shape })
	const numericSeed = RNG.seedStringToNumber(seed)
	const systemOwner = new Int32Array(laid.systemCount).fill(-1)
	laid.homes.forEach((system, empire) => {
		systemOwner[system] = empire
	})
	const empireNames: string[] = []
	for (let empire = 0; empire < empireCount; empire++) {
		empireNames.push(GALAXY_IDENTITY.generateNationName(numericSeed, empire))
	}
	state.galaxy = {
		...laid,
		systemOwner,
		empireNames,
		empireColors: NATION_COLORS.build({ count: empireCount, seed: numericSeed }),
	}

	const rng = STATE.rng({ state })
	const contents = SYSTEM_TEMPLATES.generate({
		config: SYSTEM_TEMPLATES.config(),
		positions,
		graph,
		homes: laid.homes,
		idealClasses: state.species.map((species) => species.idealClass),
		homeTemplates,
		fixed,
		rng,
	})
	const deposits = DEPOSITS.roll({ contents, rng })
	SPECIAL_BODIES.applyBodies({ contents, deposits, rng })
	const features = PLANET_FEATURES.roll({ contents, deposits, rng })
	state.worlds = { ...contents, deposits, features }

	KNOWLEDGE.init({ state })
	ORIGIN_START.applyWorld({ state, count: empireCount })
	for (const step of REGISTRY.generationSteps()) step({ state })
	ORIGIN_START.applyColonies({ state, count: empireCount })
	return state
}

export const STARREACH_GENERATION = { create }
