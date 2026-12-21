import type { PlanetContext } from "@/model/starreach/conditions/types"
import type {
	ApplyStartingParams,
	HostMatchParams,
	PickStartingParams,
	StartingSystemParams,
} from "@/model/starreach/generation/deposits/starting/types"
import { SYSTEM_TEMPLATES } from "@/model/starreach/generation/systems"
import { TABLES } from "@/model/starreach/tables"

const PRIMARY_STAR = "primary-star"
const ANY_STAR = "star"
const ANY_ASTEROID = "asteroid"

function matches({ hosts, context, primary }: HostMatchParams): boolean {
	return hosts.some((host) => {
		if (host === PRIMARY_STAR) return primary
		if (host === ANY_STAR) return context.isStar
		if (host === ANY_ASTEROID) return context.asteroid
		return context.planetClass === host
	})
}

function pick({ step, context, primary, rng }: PickStartingParams): string {
	if (step.mode === "first-match") {
		const row = step.deposits.find((entry) => entry.onHosts.length === 0 || matches({ hosts: entry.onHosts, context, primary }))
		return row!.id
	}
	const index = rng.weightedIndex({ length: step.deposits.length, weightAt: (i) => step.deposits[i]!.weight })
	return step.deposits[index]!.id
}

function applySystem({ contents, deposits, system, rng }: StartingSystemParams): void {
	const first = contents.systems.firstBody[system]!
	const bodies = Array.from({ length: contents.systems.bodyCount[system]! }, (_, offset) => first + offset)
	const contexts = new Map<number, PlanetContext>(bodies.map((body) => [body, SYSTEM_TEMPLATES.contextOf({ contents, body })]))
	for (const body of bodies) {
		if (!contexts.get(body)!.colonizable) deposits.deposits[body] = []
	}
	const primaryStar = bodies.find((body) => contexts.get(body)!.isStar)
	const placed = new Set<number>()
	for (const step of TABLES.systemTemplates().homeResources) {
		for (let i = 0; i < step.count; i++) {
			const candidates = bodies.filter(
				(body) =>
					!placed.has(body) &&
					matches({ hosts: step.hosts, context: contexts.get(body)!, primary: body === primaryStar }),
			)
			if (candidates.length === 0) continue
			const body = rng.choice(candidates)
			placed.add(body)
			deposits.deposits[body]!.push(pick({ step, context: contexts.get(body)!, primary: body === primaryStar, rng }))
		}
	}
}

function apply({ contents, deposits, rng }: ApplyStartingParams): void {
	for (let system = 0; system < contents.systems.count; system++) {
		if (contents.systems.homeEmpire[system]! >= 0) applySystem({ contents, deposits, system, rng })
	}
}

export const STARTING_DEPOSITS = { apply }
