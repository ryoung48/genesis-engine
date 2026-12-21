import type {
	AssemblesParams,
	CivicRule,
	GroupOutputParams,
	JobAmenitiesParams,
	JobTerms,
	JobTermsParams,
	KindRef,
	MachineSpeciesParams,
	RuleParams,
} from "@/model/starreach/empire-types/gestalt/types"
import { SPECIES } from "@/model/starreach/species"
import { TABLES } from "@/model/starreach/tables"
import type { DroneJobRow, GestaltKind } from "@/model/starreach/tables/types"

const TABLE = TABLES.gestalt()
const CONSTANTS = TABLE.constants[0]
const POPS_PER_JOB = TABLES.economy().constants[0].popsPerJob
const DRONES = new Map<string, DroneJobRow>(TABLE.jobs.flatMap((row) => row.mirrors.map((job) => [job, row] as const)))
const RULES = new Map(TABLE.citizenship.map((row) => [row.civic, row]))
const MACHINE_ARCHETYPES: readonly string[] = ["machine", "robot"]
const CONSUMER_GOODS = "consumer-goods"
const TROPHY = "trophy"
const PROCESSING = "processing"

function gestaltKind({ kind }: KindRef): GestaltKind | undefined {
	return kind === "hive" || kind === "machine" ? kind : undefined
}

function jobTerms({ kind, row }: JobTermsParams): JobTerms {
	const gestalt = gestaltKind({ kind })
	if (gestalt === undefined) return row
	const drone = DRONES.get(row.id)
	if (drone !== undefined) return drone.kinds[gestalt]
	const upkeep = { ...row.upkeep }
	delete upkeep[CONSUMER_GOODS]
	return { produces: row.produces, upkeep }
}

function drones({ kind }: KindRef): readonly DroneJobRow[] {
	return gestaltKind({ kind }) === undefined ? [] : TABLE.jobs
}

function jobAmenities({ kind, row }: JobAmenitiesParams): number {
	if (gestaltKind({ kind }) === undefined) return row.amenities
	return DRONES.get(row.id)?.amenities ?? row.amenities
}

function machineSpecies({ species }: MachineSpeciesParams): boolean {
	return MACHINE_ARCHETYPES.includes(species.archetype)
}

function assembles({ state, empire, species }: AssemblesParams): boolean {
	return state.empireTypes[empire]!.kind === "machine" && SPECIES.robotic({ species: state.species[species]! })
}

function rule({ state, empire }: RuleParams): CivicRule | undefined {
	if (gestaltKind({ kind: state.empireTypes[empire]!.kind }) === undefined) return undefined
	for (const civic of state.governments[empire]!.civics) {
		const row = RULES.get(civic)
		if (row !== undefined) return row
	}
	return undefined
}

function groupOutput({ state, colony, group }: GroupOutputParams): { resource: string; amount: number } | undefined {
	if (group.stratum === TROPHY) return { resource: "unity", amount: (group.count / POPS_PER_JOB) * CONSTANTS.bioTrophyUnity }
	if (group.stratum !== "undesirable") return undefined
	const rights = state.rights.find((entry) => entry.empire === colony.empire && entry.species === group.speciesId)
	if (rights?.purge !== PROCESSING) return undefined
	return { resource: "society", amount: (group.count / POPS_PER_JOB) * CONSTANTS.processingResearchPerJob }
}

function refugeesAllowed({ state, empire }: RuleParams): boolean {
	const found = rule({ state, empire })
	return !(found?.stratum === "undesirable" && found.purge === "normal")
}

export const GESTALT = { CONSTANTS, refugeesAllowed, gestaltKind, drones, jobTerms, jobAmenities, machineSpecies, assembles, rule, groupOutput }
