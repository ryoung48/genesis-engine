import { GALAXY_SYSTEMS } from "@/model/celestial/galaxy/systems"
import { WORLD_CODES } from "@/model/celestial/galaxy/worlds/codes"
import type {
	AppendStarParams,
	AppendWorldParams,
	BuildWorldsParams,
	PackedWorlds,
	ResizeColumnsParams,
	SettledBodies,
	WorldColumns,
	WorldComposition,
	WorldFlagParams,
	WorldRange,
	WorldRowParams,
	WorldStarParams,
	WorldSystemParams,
	WorldTable,
} from "@/model/celestial/galaxy/worlds/types"
import type { SystemBody } from "@/model/celestial/system/types"

const MAJOR_RING_MINIMUM_WIDTH = 0.4
const INITIAL_ROWS_PER_SYSTEM = 24

function createColumns(length: number): WorldColumns {
	return {
		parent: new Int32Array(length),
		position: new Uint16Array(length),
		classification: new Uint8Array(length),
		group: new Uint8Array(length),
		zone: new Uint8Array(length),
		composition: new Uint8Array(length),
		orbitRange: new Uint8Array(length),
		sizeClass: new Int8Array(length),
		tideLockType: new Uint8Array(length),
		tideLockStatus: new Uint8Array(length),
		atmosphereCode: new Int8Array(length),
		hydrosphereCode: new Int8Array(length),
		biosphereCode: new Int8Array(length),
		habitabilityCode: new Int8Array(length),
		resourceRating: new Int8Array(length),
		flags: new Uint16Array(length),
		diameterKm: new Float64Array(length),
		landCoverage: new Float64Array(length),
		eccentricity: new Float64Array(length),
		axialTiltDeg: new Float64Array(length),
		siderealDayHours: new Float64Array(length),
		temperatureMeanK: new Float64Array(length),
	}
}

function resizeColumns({ columns, length }: ResizeColumnsParams): WorldColumns {
	const resized = createColumns(length)
	for (const key of Object.keys(resized) as (keyof WorldColumns)[]) {
		const source = columns[key]
		resized[key].set(source.subarray(0, Math.min(source.length, length)))
	}
	return resized
}

function planetFlags(body: SystemBody): number {
	const { flags } = WORLD_CODES
	let bits = 0
	if (
		body.orbitRegion?.center.kind === "binary" &&
		body.group !== "asteroid belt"
	)
		bits |= flags.circumbinary
	if (body.trojan) bits |= flags.trojan
	if (body.rings) {
		const width =
			body.rings.outerRadiusRelative - body.rings.innerRadiusRelative
		bits |=
			width >= MAJOR_RING_MINIMUM_WIDTH ? flags.majorRings : flags.minorRings
	}
	if (body.moons.some((moon) => moon.sizeClass === body.sizeClass))
		bits |= flags.twinMoon
	if (body.beltOfIdx !== undefined) bits |= flags.beltResident
	if (body.coOrbital) bits |= flags.coOrbital
	if (body.isMainWorld) bits |= flags.mainWorld
	return bits
}

function appendWorld({
	table,
	body,
	settled,
	parent,
	position,
	flags,
}: AppendWorldParams): number {
	const row = table.count++
	if (row === table.columns.parent.length)
		table.columns = resizeColumns({ columns: table.columns, length: row * 2 })
	const { columns } = table
	const { absentLevel } = WORLD_CODES
	const climate = settled?.climate
	const environment = climate ?? body
	const reclassified = settled?.reclassified
	const density = reclassified?.density ?? body.density
	columns.parent[row] = parent
	columns.position[row] = position
	columns.classification[row] = WORLD_CODES.classification.encode(
		settled?.classification ?? body.classification,
	)
	columns.group[row] = WORLD_CODES.group.encode(body.group)
	columns.zone[row] = WORLD_CODES.zone.encode(body.zone)
	columns.composition[row] = WORLD_CODES.composition.encode(
		density?.description as WorldComposition | undefined,
	)
	columns.orbitRange[row] = WORLD_CODES.orbitRange.encode(
		"orbitRange" in body ? body.orbitRange : undefined,
	)
	columns.sizeClass[row] = body.sizeClass ?? absentLevel
	columns.tideLockType[row] = WORLD_CODES.tideLockType.encode(
		body.tideLock?.type,
	)
	columns.tideLockStatus[row] = WORLD_CODES.tideLockStatus.encode(
		body.tideLockStatus,
	)
	columns.atmosphereCode[row] = environment.atmosphere?.code ?? absentLevel
	columns.hydrosphereCode[row] = environment.hydrosphere?.code ?? absentLevel
	columns.biosphereCode[row] = climate?.biosphere.code ?? absentLevel
	columns.habitabilityCode[row] = settled?.habitability.code ?? absentLevel
	columns.resourceRating[row] =
		("belt" in body ? body.belt?.resourceRating : undefined) ?? absentLevel
	columns.flags[row] = environment.atmosphere?.breathable
		? flags | WORLD_CODES.flags.breathable
		: flags
	columns.diameterKm[row] = body.diameterKm
	columns.landCoverage[row] = reclassified?.landCoverage ?? body.landCoverage
	columns.eccentricity[row] = body.eccentricity
	columns.axialTiltDeg[row] = body.axialTiltDeg
	columns.siderealDayHours[row] = body.siderealDayHours
	columns.temperatureMeanK[row] =
		climate?.temperatureEstimate.mean ?? Number.NaN
	return row
}

function appendStar({ table, star, settledBodies }: AppendStarParams): void {
	star.bodies.forEach((body, position) => {
		const { settled, moons } = settledBodies.get(body)!
		const parent = appendWorld({
			table,
			body,
			settled,
			parent: -1,
			position,
			flags: planetFlags(body),
		})
		body.moons.forEach((moon, moonPosition) => {
			appendWorld({
				table,
				body: moon,
				settled: moons[moonPosition]!,
				parent,
				position: moonPosition,
				flags: 0,
			})
		})
	})
}

function build({
	galaxySeed,
	packed,
	capitalSystemIndices,
	systemIndices,
	onSystem,
}: BuildWorldsParams): PackedWorlds {
	const { systemStarOffset } = packed
	const capitals = new Set(capitalSystemIndices)
	const starWorldOffset = new Int32Array(packed.starParent.length + 1)
	const table: WorldTable = {
		columns: createColumns(
			Math.max(1, systemIndices.length * INITIAL_ROWS_PER_SYSTEM),
		),
		count: 0,
	}
	let nextStar = 0
	for (let order = 0; order < systemIndices.length; order++) {
		onSystem(order)
		const systemIndex = systemIndices[order]!
		const firstStar = systemStarOffset[systemIndex]!
		starWorldOffset.fill(table.count, nextStar, firstStar + 1)
		const settledBodies: SettledBodies = new Map()
		const system = GALAXY_SYSTEMS.generate({
			galaxySeed,
			systemIndex,
			isCapital: capitals.has(systemIndex),
			packed,
			skipNaming: true,
			onSettled: (bodies) => {
				for (const settledBody of bodies)
					settledBodies.set(settledBody.body, settledBody)
			},
		})
		for (const star of system.stars) {
			appendStar({ table, star, settledBodies })
			starWorldOffset[firstStar + star.index + 1] = table.count
		}
		nextStar = systemStarOffset[systemIndex + 1]!
	}
	starWorldOffset.fill(table.count, nextStar)
	return {
		...resizeColumns({ columns: table.columns, length: table.count }),
		count: table.count,
		systemStarOffset,
		starWorldOffset,
	}
}

function transferables(worlds: PackedWorlds): Transferable[] {
	return Object.values(worlds)
		.filter((column) => ArrayBuffer.isView(column))
		.map((column) => column.buffer)
}

function starRange({
	worlds,
	systemIndex,
	starIndex,
}: WorldStarParams): WorldRange {
	const star = worlds.systemStarOffset[systemIndex]! + starIndex
	return {
		start: worlds.starWorldOffset[star]!,
		end: worlds.starWorldOffset[star + 1]!,
	}
}

function systemRange({ worlds, systemIndex }: WorldSystemParams): WorldRange {
	const { systemStarOffset, starWorldOffset } = worlds
	return {
		start: starWorldOffset[systemStarOffset[systemIndex]!]!,
		end: starWorldOffset[systemStarOffset[systemIndex + 1]!]!,
	}
}

function systemCount({ worlds, systemIndex }: WorldSystemParams): number {
	const { start, end } = systemRange({ worlds, systemIndex })
	return end - start
}

function systemIndices(worlds: PackedWorlds): number[] {
	const indices: number[] = []
	const { systemStarOffset } = worlds
	for (let index = 0; index + 1 < systemStarOffset.length; index++) {
		if (systemStarOffset[index + 1]! > systemStarOffset[index]!)
			indices.push(index)
	}
	return indices
}

function moonCount({ worlds, row }: WorldRowParams): number {
	let end = row + 1
	while (end < worlds.count && worlds.parent[end] === row) end++
	return end - row - 1
}

function hasFlag({ worlds, row, flag }: WorldFlagParams): boolean {
	return (worlds.flags[row]! & WORLD_CODES.flags[flag]) !== 0
}

export const GALAXY_WORLDS = {
	codes: WORLD_CODES,
	build,
	transferables,
	starRange,
	systemRange,
	systemCount,
	systemIndices,
	moonCount,
	hasFlag,
}
