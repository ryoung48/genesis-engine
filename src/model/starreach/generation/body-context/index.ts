import type { PlanetContext } from "@/model/starreach/conditions/types"
import { SYSTEM_TEMPLATES } from "@/model/starreach/generation/systems"
import type { BodyContextParams } from "@/model/starreach/generation/body-context/types"
import { TABLES } from "@/model/starreach/tables"

const CLASSES = new Map(TABLES.planetClasses().classes.map((row) => [row.id, row]))

function of({ state, body, deposits }: BodyContextParams): PlanetContext {
	const { bodies, systems } = state.worlds
	const entry = CLASSES.get(bodies.classId[body]!)!
	const system = bodies.system[body]!
	return {
		kind: "planet",
		planetClass: entry.id,
		climate: entry.climate,
		size: bodies.size[body]!,
		moons: bodies.moons[body]!,
		features: [],
		deposits: [...deposits],
		systemPlanets: SYSTEM_TEMPLATES.systemPlanets({ contents: state.worlds, system }), // M45
		freeDistricts: {},
		homeSystem: false,
		homeCluster: false,
		isStar: bodies.primaryStar[body] === 1,
		asteroid: entry.isAsteroid,
		inNebula: systems.inNebula[system] === 1,
		isMoon: bodies.parent[body]! >= 0,
		hasMoon: bodies.moons[body]! > 0,
		colonizable: false,
		primaryStar: bodies.primaryStar[body] === 1,
	}
}

export const BODY_CONTEXT = { of }
