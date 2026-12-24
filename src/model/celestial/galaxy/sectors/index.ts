import type {
	AssignSectorLeaderParams,
	Colony,
	ColonyAtSystemParams,
	CreateAtColonyParams,
	CreateSectorParams,
	ExpandSectorsParams,
	GalaxyCapitalEventParams,
	GalaxyColonyEventParams,
	GalaxyColonyLossParams,
	GalaxyTerritoryEventParams,
	MoveSectorCapitalParams,
	RebuildSectorsParams,
	Sector,
	SectorDistancesParams,
	SectorLeaderAtColonyParams,
	SectorPriorityParams,
	SectorState,
	SeedAnchorsParams,
} from "@/model/celestial/galaxy/sectors/types"
import { DistanceHeap } from "@/model/shared/min-heap"
import { RNG } from "@/model/shared/random/rng"

const MAX_LANES = 4

function colonyAtSystem({
	colonies,
	empireId,
	systemId,
}: ColonyAtSystemParams): Colony | undefined {
	return colonies.find(
		(colony) => colony.empireId === empireId && colony.systemId === systemId,
	)
}

// Lanes from the start to every system in reach, nearest first.
function reachable({
	start,
	empireId,
	ownership,
	laneAdjOffset,
	laneAdjList,
	allowed,
}: SectorDistancesParams): Map<number, number> {
	const distance = new Map<number, number>()
	if (start < 0 || ownership[start] !== empireId || !allowed(start))
		return distance
	distance.set(start, 0)
	for (const [systemId, lanes] of distance) {
		if (lanes === MAX_LANES) break
		for (
			let edge = laneAdjOffset[systemId]!;
			edge < laneAdjOffset[systemId + 1]!;
			edge++
		) {
			const neighbor = laneAdjList[edge]!
			if (
				distance.has(neighbor) ||
				ownership[neighbor] !== empireId ||
				!allowed(neighbor)
			)
				continue
			distance.set(neighbor, lanes + 1)
		}
	}
	return distance
}

function seedAnchors({
	colonies,
	ownership,
	empireCapitals,
	laneAdjOffset,
	laneAdjList,
	seed,
}: SeedAnchorsParams): Colony[] {
	const anchors = colonies.slice(0, empireCapitals.length)
	const colonyBySystem = new Map(
		colonies.map((colony) => [colony.systemId, colony]),
	)
	const order = RNG.createRng({ seed: seed ^ 0x5ec70f }).shuffle(
		Array.from({ length: ownership.length }, (_, systemId) => systemId),
	)
	const reach = Array.from(ownership, (empireId, start) =>
		empireId < 0
			? []
			: Array.from(
					reachable({
						start,
						empireId,
						ownership,
						laneAdjOffset,
						laneAdjList,
						allowed: () => true,
					}).keys(),
				),
	)
	const uncovered = Int32Array.from(reach, (systems) => systems.length)
	const nearest = new Int32Array(ownership.length).fill(-1)
	const coverage = new Int16Array(ownership.length)
	const addAnchor = (anchor: number) => {
		for (const systemId of reach[anchor]!) {
			coverage[systemId]!++
			if (coverage[systemId] !== 1) continue
			for (const other of reach[systemId]!) uncovered[other]!--
		}
		const queue = [anchor]
		nearest[anchor] = 0
		for (let head = 0; head < queue.length; head++) {
			const systemId = queue[head]!
			const laneDistance = nearest[systemId]! + 1
			for (
				let edge = laneAdjOffset[systemId]!;
				edge < laneAdjOffset[systemId + 1]!;
				edge++
			) {
				const neighbor = laneAdjList[edge]!
				if (
					ownership[neighbor] !== ownership[systemId] ||
					(nearest[neighbor]! >= 0 && nearest[neighbor]! <= laneDistance)
				)
					continue
				nearest[neighbor] = laneDistance
				queue.push(neighbor)
			}
		}
	}
	for (const anchor of anchors) addAnchor(anchor.systemId)
	let provisionalId = colonies.length
	const candidates = [
		order.filter((systemId) => colonyBySystem.has(systemId)),
		order,
	]
	const farthest = ownership.length
	// Most uncovered systems first, then farthest from an anchor.
	const priority = (systemId: number) =>
		uncovered[systemId]! * (farthest + 1) +
		(nearest[systemId]! < 0 ? farthest : nearest[systemId]!)
	for (const systems of candidates) {
		// Priorities only fall as anchors are added, so an entry whose priority
		// has not changed since it was queued is still the best.
		const queue = new DistanceHeap()
		const rank = (index: number) =>
			index - priority(systems[index]!) * systems.length
		systems.forEach((systemId, index) => {
			if (ownership[systemId]! >= 0) queue.push(rank(index), index)
		})
		while (queue.size > 0) {
			const queuedRank = queue.key
			const index = queue.pop()
			const systemId = systems[index]!
			if (coverage[systemId]! > 0) continue
			if (rank(index) !== queuedRank) {
				queue.push(rank(index), index)
				continue
			}
			anchors.push(
				colonyBySystem.get(systemId) ?? {
					id: provisionalId++,
					empireId: ownership[systemId]!,
					systemId,
					provisional: true,
				},
			)
			addAnchor(systemId)
		}
	}
	const retained = new Uint8Array(anchors.length).fill(1)
	for (
		let index = anchors.length - 1;
		index >= empireCapitals.length;
		index--
	) {
		const systems = reach[anchors[index]!.systemId]!
		if (!systems.every((systemId) => coverage[systemId] > 1)) continue
		retained[index] = 0
		for (const systemId of systems) coverage[systemId]--
	}
	return anchors.flatMap((anchor, index) =>
		retained[index] === 1 ? [anchor] : [],
	)
}

function sectorPriority({ sector, other }: SectorPriorityParams): number {
	return Number(other.core) - Number(sector.core) || sector.id - other.id
}

function expand({
	sectors,
	colonies,
	assignment,
	ownership,
	laneAdjOffset,
	laneAdjList,
}: ExpandSectorsParams): void {
	const colonyById = new Map(colonies.map((colony) => [colony.id, colony]))
	const ordered = [...sectors].sort((sector, other) =>
		sectorPriority({ sector, other }),
	)
	for (let distance = 1; distance <= MAX_LANES; distance++) {
		const claims = new Map<number, Sector>()
		for (const sector of ordered) {
			const reached = reachable({
				start: colonyById.get(sector.capitalColonyId)!.systemId,
				empireId: sector.empireId,
				ownership,
				laneAdjOffset,
				laneAdjList,
				allowed: (systemId) =>
					assignment[systemId] === sector.id || assignment[systemId] === -1,
			})
			for (const [systemId, lanes] of reached) {
				if (assignment[systemId] !== -1 || lanes !== distance) continue
				if (!claims.has(systemId)) claims.set(systemId, sector)
			}
		}
		for (const [systemId, sector] of claims) assignment[systemId] = sector.id
	}
}

function createAtColony({ state, colony }: CreateAtColonyParams): SectorState {
	const sector: Sector = {
		id: state.nextSectorId,
		empireId: colony.empireId,
		capitalColonyId: colony.id,
		leaderId: null,
		core: false,
	}
	return {
		...state,
		sectors: [...state.sectors, sector],
		nextSectorId: state.nextSectorId + 1,
	}
}

function rebuild({
	state,
	ownership,
	empireCapitals,
	laneAdjOffset,
	laneAdjList,
}: RebuildSectorsParams): SectorState {
	const colonies = state.colonies.filter(
		(colony) => ownership[colony.systemId] === colony.empireId,
	)
	const colonyById = new Map(colonies.map((colony) => [colony.id, colony]))
	const colonyBySystem = new Map(
		colonies.map((colony) => [colony.systemId, colony]),
	)
	const settledEmpires = new Set(colonies.map((colony) => colony.empireId))
	const previousCores = new Map(
		state.sectors
			.filter((sector) => sector.core)
			.map((sector) => [sector.empireId, sector]),
	)
	const sectors: Sector[] = []
	let nextSectorId = state.nextSectorId
	for (let empireId = 0; empireId < empireCapitals.length; empireId++) {
		if (!settledEmpires.has(empireId)) continue
		const capital = colonyBySystem.get(empireCapitals[empireId]!)
		if (capital?.empireId !== empireId)
			throw new Error(`Empire ${empireId} has no capital colony`)
		const previous = previousCores.get(empireId)
		sectors.push(
			previous
				? { ...previous, capitalColonyId: capital.id }
				: {
						id: nextSectorId++,
						empireId,
						capitalColonyId: capital.id,
						leaderId: null,
						core: true,
					},
		)
	}
	const usedCapitals = new Set(sectors.map((sector) => sector.capitalColonyId))
	for (const sector of state.sectors) {
		if (sector.core || !settledEmpires.has(sector.empireId)) continue
		const capital = colonyById.get(sector.capitalColonyId)
		const replacement =
			capital?.empireId === sector.empireId && !usedCapitals.has(capital.id)
				? capital
				: colonies
						.filter(
							(colony) =>
								colony.empireId === sector.empireId &&
								state.assignment[colony.systemId] === sector.id &&
								!usedCapitals.has(colony.id),
						)
						.sort((a, b) => a.id - b.id)[0]
		if (replacement) {
			sectors.push({ ...sector, capitalColonyId: replacement.id })
			usedCapitals.add(replacement.id)
		}
	}
	const assignment = new Int32Array(ownership.length).fill(-1)
	const reservedCapitals = new Map(
		sectors.map((sector) => [
			colonyById.get(sector.capitalColonyId)!.systemId,
			sector.id,
		]),
	)
	for (const sector of sectors) {
		const capital = colonyById.get(sector.capitalColonyId)!
		const retained = reachable({
			start: capital.systemId,
			empireId: sector.empireId,
			ownership,
			laneAdjOffset,
			laneAdjList,
			allowed: (systemId) =>
				(reservedCapitals.get(systemId) === undefined ||
					reservedCapitals.get(systemId) === sector.id) &&
				(state.assignment[systemId] === sector.id ||
					systemId === capital.systemId),
		})
		for (const systemId of retained.keys()) assignment[systemId] = sector.id
	}
	for (const [systemId, sectorId] of reservedCapitals) {
		assignment[systemId] = sectorId
	}
	expand({
		sectors,
		colonies,
		assignment,
		ownership,
		laneAdjOffset,
		laneAdjList,
	})
	let result: SectorState = { colonies, sectors, assignment, nextSectorId }
	for (;;) {
		let best: Colony | undefined
		let bestColonies = -1
		let bestSystems = -1
		for (const colony of colonies) {
			if (assignment[colony.systemId] !== -1) continue
			const reached = reachable({
				start: colony.systemId,
				empireId: colony.empireId,
				ownership,
				laneAdjOffset,
				laneAdjList,
				allowed: (systemId) => assignment[systemId] === -1,
			})
			const systemCount = reached.size
			let colonyCount = 0
			for (const systemId of reached.keys()) {
				if (colonyBySystem.has(systemId)) colonyCount++
			}
			if (
				colonyCount > bestColonies ||
				(colonyCount === bestColonies && systemCount > bestSystems) ||
				(colonyCount === bestColonies &&
					systemCount === bestSystems &&
					colony.id < (best?.id ?? Infinity))
			) {
				best = colony
				bestColonies = colonyCount
				bestSystems = systemCount
			}
		}
		if (!best) break
		result = createAtColony({ state: result, colony: best })
		assignment[best.systemId] = result.sectors[result.sectors.length - 1]!.id
		expand({
			sectors: result.sectors,
			colonies,
			assignment,
			ownership,
			laneAdjOffset,
			laneAdjList,
		})
	}
	return result
}

function create(params: CreateSectorParams): SectorState {
	const colony = params.state.colonies.find(
		(candidate) => candidate.id === params.colonyId,
	)
	if (!colony || params.state.assignment[colony.systemId] !== -1)
		throw new Error("Sector capital must be an unsectored colony")
	const state = createAtColony({ state: params.state, colony })
	return rebuild({ ...params, state })
}

function moveCapital(params: MoveSectorCapitalParams): SectorState {
	const sector = params.state.sectors.find(
		(candidate) => candidate.id === params.sectorId,
	)
	const colony = params.state.colonies.find(
		(candidate) => candidate.id === params.colonyId,
	)
	if (!sector || !colony || sector.empireId !== colony.empireId)
		throw new Error("Sector capital must be an owned colony")
	if (sector.core)
		throw new Error("Move the empire capital to move its core sector")
	if (params.state.assignment[colony.systemId] !== sector.id)
		throw new Error("New capital must belong to its sector")
	return rebuild({
		...params,
		state: {
			...params.state,
			sectors: params.state.sectors.map((candidate) =>
				candidate.id === sector.id
					? { ...candidate, capitalColonyId: colony.id }
					: candidate,
			),
		},
	})
}

function colonize(params: GalaxyColonyEventParams): SectorState {
	if (params.ownership[params.colony.systemId] !== params.colony.empireId)
		throw new Error("Colony system must belong to its empire")
	const existing = params.state.colonies.find(
		(colony) => colony.systemId === params.colony.systemId,
	)
	if (existing && !existing.provisional)
		throw new Error("System already has a colony")
	if (
		params.state.colonies.some(
			(colony) => colony.id === params.colony.id && colony.id !== existing?.id,
		)
	)
		throw new Error("Colony ID already exists")
	return rebuild({
		...params,
		state: {
			...params.state,
			colonies: existing
				? params.state.colonies.map((colony) =>
						colony.id === existing.id ? params.colony : colony,
					)
				: [...params.state.colonies, params.colony],
			sectors: existing
				? params.state.sectors.map((sector) =>
						sector.capitalColonyId === existing.id
							? { ...sector, capitalColonyId: params.colony.id }
							: sector,
					)
				: params.state.sectors,
		},
	})
}

function loseColony(params: GalaxyColonyLossParams): SectorState {
	return rebuild({
		...params,
		state: {
			...params.state,
			colonies: params.state.colonies.filter(
				(colony) => colony.id !== params.colonyId,
			),
		},
	})
}

function changeOwnership(params: GalaxyTerritoryEventParams): SectorState {
	params.ownership[params.systemId] = params.empireId
	return rebuild(params)
}

function moveEmpireCapital(params: GalaxyCapitalEventParams): SectorState {
	if (params.ownership[params.systemId] !== params.empireId)
		throw new Error("Empire capital must be owned")
	if (
		!colonyAtSystem({
			colonies: params.state.colonies,
			empireId: params.empireId,
			systemId: params.systemId,
		})
	)
		throw new Error("Empire capital must be a colony")
	params.empireCapitals[params.empireId] = params.systemId
	return rebuild(params)
}

function assignLeader({
	state,
	sectorId,
	leaderId,
}: AssignSectorLeaderParams): SectorState {
	if (!state.sectors.some((sector) => sector.id === sectorId))
		throw new Error("Sector does not exist")
	return {
		...state,
		sectors: state.sectors.map((sector) =>
			sector.id === sectorId ? { ...sector, leaderId } : sector,
		),
	}
}

function leaderAtColony({
	state,
	colonyId,
}: SectorLeaderAtColonyParams): number | null {
	const colony = state.colonies.find((candidate) => candidate.id === colonyId)
	if (!colony) return null
	const sectorId = state.assignment[colony.systemId]
	return (
		state.sectors.find((sector) => sector.id === sectorId)?.leaderId ?? null
	)
}

export const SECTORS = {
	seedAnchors,
	rebuild,
	create,
	moveCapital,
	colonize,
	loseColony,
	changeOwnership,
	moveEmpireCapital,
	assignLeader,
	leaderAtColony,
}
