import type {
	AffinityParams,
	AmenityBest,
	AmenityOption,
	AmenityValueParams,
	BuildingParams,
	ColonyParams,
	CommandParams,
	ContextParams,
	DesignationParams,
	DistrictJobsParams,
	FitParams,
	GoalParams,
	GoalsParams,
	GuardParams,
	JobsProduceParams,
	OpenAheadParams,
	OptionsParams,
	ProjectRanking,
	RowParams,
	SwapParams,
	YieldParams,
} from "@/model/starreach/ai/economy/automation/types"
import { COLONY } from "@/model/starreach/colonies"
import { BUILDINGS } from "@/model/starreach/colonies/buildings"
import { GROWTH } from "@/model/starreach/colonies/growth"
import { QUEUE } from "@/model/starreach/colonies/queue"
import type { QueueCommand } from "@/model/starreach/colonies/queue/types"
import type { DistrictType } from "@/model/starreach/colonies/types"
import { ZONES } from "@/model/starreach/colonies/zones"
import { COMMANDS } from "@/model/starreach/commands"
import { CONDITIONS } from "@/model/starreach/conditions"
import type { ColonyContext } from "@/model/starreach/conditions/types"
import type { ResourceId } from "@/model/starreach/economy/types"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { COLONY_CONTEXT } from "@/model/starreach/sectors/context"
import { TABLES } from "@/model/starreach/tables"
import type { AutomationRow } from "@/model/starreach/tables/types"

const CRIME = TABLES.crime()
const CRIME_SETTINGS = CRIME.constants[0]
const MIN_FALLBACK_JOB_OUTPUT = 1
const TABLE = TABLES.automation()
const ROWS = TABLE.automations
const SETTINGS = TABLE.constants[0]
const ECONOMY = TABLES.economy()
const ECONOMY_CONSTANTS = ECONOMY.constants[0]
const AFFINITIES = new Map(
	TABLE.affinities.map((entry) => [entry.designation, entry.sets]),
)
const JOB_RANK = new Map(
	ECONOMY_CONSTANTS.jobPriority.map((job, index) => [job as string, index]),
)
const JOBS = new Map(ECONOMY.jobs.map((job) => [job.id, job]))
const DISTRICTS = new Map(
	ECONOMY.districts.map((district) => [district.id, district]),
)
const NEUTRAL_AFFINITY = 1
const JOB_OUTPUT_PREFIX = "job-output:"
const NO_FOCUS: ReadonlySet<ResourceId> = new Set()
const FOCUS = new Map<string, ReadonlySet<ResourceId>>()

function obtainable({ state, command }: CommandParams): boolean {
	const cost = QUEUE.quote({ state, command })
	if (cost === undefined) return false
	const resources = state.stockpiles[command.empire]!.resources
	return Object.entries(cost).every(
		([resource, amount]) =>
			resource === "minerals" || resources[resource as ResourceId] >= amount,
	)
}

function viable({ state, command }: CommandParams): boolean {
	const result = COMMANDS.validate({ state, command })
	return (
		result.accepted === true ||
		(result.reason === "unaffordable" && obtainable({ state, command }))
	)
}

function jobsProduce({ jobs, goal }: JobsProduceParams): boolean {
	return jobs.some((job) => goal in (JOBS.get(job)?.produces ?? {}))
}

function yieldsGoal({ command, goal }: YieldParams): boolean {
	switch (command.kind) {
		case "queue-district":
			return jobsProduce({
				jobs: Object.keys(DISTRICTS.get(command.district)!.jobs),
				goal,
			})
		case "queue-zone":
			return jobsProduce({
				jobs: Object.keys(ZONES.row(command.zone)!.jobs),
				goal,
			})
		case "queue-building":
		case "upgrade-building": {
			const row = BUILDINGS.row(command.building)!
			const boosted = row.modifiers
				.filter((modifier) => modifier.key.startsWith(JOB_OUTPUT_PREFIX))
				.map((modifier) => modifier.key.slice(JOB_OUTPUT_PREFIX.length))
			return jobsProduce({ jobs: [...Object.keys(row.jobs), ...boosted], goal })
		}
		default:
			return false
	}
}

function fits({ state, command, goal }: FitParams): boolean {
	return (
		viable({ state, command }) &&
		(goal === undefined || yieldsGoal({ command, goal }))
	)
}

function contextAs({
	state,
	colony,
	designation,
}: DesignationParams): ColonyContext {
	return { ...COLONY_CONTEXT.of({ state, colony }), designation }
}

function rowOf(context: ColonyContext): AutomationRow | undefined {
	return ROWS.find((row) =>
		CONDITIONS.evaluate({ predicate: row.available, context }),
	)
}

function focusOf(row: AutomationRow): ReadonlySet<ResourceId> {
	const cached = FOCUS.get(row.id)
	if (cached !== undefined) return cached
	const jobs = new Set<string>()
	for (const zone of row.zones)
		for (const job of Object.keys(ZONES.row(zone)?.jobs ?? {})) jobs.add(job)
	for (const district of row.districts)
		if (district !== "city")
			for (const job of Object.keys(DISTRICTS.get(district)!.jobs))
				jobs.add(job)
	const found = new Set<ResourceId>()
	for (const job of jobs)
		for (const resource of Object.keys(JOBS.get(job)!.produces))
			found.add(resource as ResourceId)
	FOCUS.set(row.id, found)
	return found
}

function focusIn(context: ColonyContext): ReadonlySet<ResourceId> {
	const row = rowOf(context)
	return row === undefined ? NO_FOCUS : focusOf(row)
}

function focus({ state, colony }: ColonyParams): ReadonlySet<ResourceId> {
	return focusIn(COLONY_CONTEXT.of({ state, colony }))
}

function focusAs(params: DesignationParams): ReadonlySet<ResourceId> {
	return focusIn(contextAs(params))
}

function housingShort({ state, colony }: ColonyParams): boolean {
	const pops = COLONY.totalPops({ groups: colony.groups })
	return (
		COLONY.housing({ state, colony: colony.id }) - pops <
		ECONOMY_CONSTANTS.aiPlanetHousingTargetBufferFactor * pops
	)
}

function productive(job: string): boolean {
	return (
		sumOf(Object.values(JOBS.get(job)?.produces ?? {})) >=
		MIN_FALLBACK_JOB_OUTPUT
	)
}

function sumOf(values: readonly number[]): number {
	return values.reduce((sum, value) => sum + value, 0)
}

function districtJobs({ colony, district }: DistrictJobsParams): number {
	let jobs = sumOf(Object.values(DISTRICTS.get(district)!.jobs))
	for (const slot of COLONY.ZONE_SLOTS) {
		if (ZONES.slotRow(slot).district === district)
			jobs += sumOf(Object.values(ZONES.row(colony.zones[slot])?.jobs ?? {}))
	}
	return jobs
}

function ranked({
	options,
	free,
	kind,
}: ProjectRanking): AmenityOption | undefined {
	options.sort((a, b) => b.value - a.value)
	const top = options[0]
	if (!top || top.command.kind === "upgrade-building") return top
	const district = kind === "district"
	const limit = district
		? SETTINGS.districtOpportunitySlots
		: SETTINGS.buildingOpportunitySlots
	if (free > limit) return top
	const factor = district
		? SETTINGS.districtOpportunityFactor
		: SETTINGS.buildingOpportunityFactor
	const falloff = district
		? SETTINGS.districtOpportunityFalloff
		: SETTINGS.buildingOpportunityFalloff
	const alternative = district
		? SETTINGS.districtAlternativeWeight
		: SETTINGS.buildingAlternativeWeight
	const penalty =
		(options[1]?.value ?? alternative) *
		factor *
		falloff ** Math.max(0, free - 1)
	return { command: top.command, value: top.value - penalty }
}

function districtProposal({
	state,
	colony,
	row,
	goal,
}: RowParams): AmenityOption | undefined {
	if (colony.report.openJobs > ECONOMY_CONSTANTS.aiFreeJobsDistrictBuildCap)
		return undefined
	const short = housingShort({ state, colony })
	const options: AmenityOption[] = []
	for (const [index, district] of row.districts.entries()) {
		const jobs = districtJobs({ colony, district: district as DistrictType })
		if (!short && colony.districts[district as DistrictType] > 0 && jobs === 0)
			continue
		const command = {
			kind: "queue-district",
			empire: colony.empire,
			colony: colony.id,
			district: district as keyof typeof colony.districts,
		} as const
		const served =
			goal &&
			COLONY.ZONE_SLOTS.some(
				(slot) =>
					ZONES.slotRow(slot).district === district &&
					jobsProduce({
						jobs: Object.keys(ZONES.row(colony.zones[slot])?.jobs ?? {}),
						goal,
					}),
			)
		if (!fits({ state, command, goal: served ? undefined : goal })) continue
		const housing = short ? DISTRICTS.get(district)!.housing : 0
		options.push({
			command,
			value:
				(SETTINGS.districtAlternativeWeight + jobs + housing) / (index + 1),
		})
	}
	return ranked({
		options,
		free: COLONY.freeSlots({ state, colony: colony.id }),
		kind: "district",
	})
}

function affinity({ designation, zone }: AffinityParams): number {
	const sets = AFFINITIES.get(designation) ?? {}
	let best = NEUTRAL_AFFINITY
	for (const set of ZONES.row(zone)?.buildingSets ?? [])
		best = Math.max(best, sets[set] ?? NEUTRAL_AFFINITY)
	return best
}

function zoneProposal({
	state,
	colony,
	row,
	context,
	goal,
}: RowParams): QueueCommand | undefined {
	for (const zone of row.zones) {
		for (const slot of COLONY.ZONE_SLOTS) {
			if (
				!ZONES.fits({ slot, zone }) ||
				!ZONES.slotOpen({ state, colony, slot }) ||
				colony.districts[ZONES.slotRow(slot).district as DistrictType] === 0
			)
				continue
			const present = colony.zones[slot]!
			if (present === zone) continue
			if (
				present !== "" &&
				!swapWins({ colony, designation: context.designation, zone, slot })
			)
				continue
			const command = {
				kind: "queue-zone",
				empire: colony.empire,
				colony: colony.id,
				slot,
				zone,
			} as const
			if (fits({ state, command, goal })) return command
		}
	}
	return undefined
}

function swapWins({ colony, designation, zone, slot }: SwapParams): boolean {
	const present = colony.zones[slot]!
	const held = affinity({ designation, zone: present })
	const lost = colony.buildings.filter(
		(building) =>
			building.slot === slot &&
			!BUILDINGS.allowed({ zone, building: building.id }),
	).length
	const effective =
		affinity({ designation, zone }) -
		lost * SETTINGS.zoneSwapBuildingLossPenalty
	const delta =
		SETTINGS.zoneSwapAffinityDelta *
		(held > NEUTRAL_AFFINITY ? SETTINGS.zoneSwapRatchetMult : 1)
	const districts =
		colony.districts[ZONES.slotRow(slot).district as DistrictType]
	return (
		effective - held >= delta &&
		effective * districts >= SETTINGS.zoneSwapMinBuildWeight
	)
}

function buildingsOpen({ state, colony }: ColonyParams): boolean {
	if (colony.report.openJobs > ECONOMY_CONSTANTS.aiFreeJobsBuildingBuildCap)
		return false
	const idle = colony.report.unemployed.reduce((sum, count) => sum + count, 0)
	if (EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[colony.empire]! }))
		return idle - colony.report.openJobs > SETTINGS.unemploymentThreshold
	return idle >= SETTINGS.civiliansThreshold
}

function chainOf(building: string): string[] {
	const found = [building]
	for (const id of found)
		for (const next of BUILDINGS.row(id)?.upgrades ?? [])
			if (!found.includes(next)) found.push(next)
	return found
}

function guarded({ row, context }: GuardParams): boolean {
	return (
		row.aiWeight > 0 && CONDITIONS.evaluate({ predicate: row.aiGuard, context })
	)
}

function upgradeProposal({
	state,
	colony,
	context,
	building,
	goal,
}: BuildingParams): QueueCommand | undefined {
	const chain = chainOf(building)
	for (const built of colony.buildings) {
		if (!chain.includes(built.id)) continue
		for (const target of BUILDINGS.row(built.id)!.upgrades) {
			const command = {
				kind: "upgrade-building",
				empire: colony.empire,
				colony: colony.id,
				slot: built.slot,
				building: target,
			} as const
			if (
				guarded({ row: BUILDINGS.row(target)!, context }) &&
				fits({ state, command, goal })
			)
				return command
		}
	}
	return undefined
}

function buildProposal({
	state,
	colony,
	context,
	building,
	limit,
	goal,
}: BuildingParams): QueueCommand | undefined {
	const row = BUILDINGS.row(building)!
	if (!guarded({ row, context })) return undefined
	const chain = chainOf(building)
	const owned = colony.buildings.filter((built) =>
		chain.includes(built.id),
	).length
	const queued = colony.queue
		.filter((item) => item.kind === "building" || item.kind === "upgrade")
		.filter((item) => chain.includes(item.target)).length
	const cap = limit > 0 ? limit : row.planetLimit
	if (cap > 0 && owned + queued >= cap) return undefined
	for (const slot of COLONY.ZONE_SLOTS) {
		const command = {
			kind: "queue-building",
			empire: colony.empire,
			colony: colony.id,
			slot,
			building,
		} as const
		if (colony.zones[slot] !== "" && fits({ state, command, goal }))
			return command
	}
	return undefined
}

function scored(option: AmenityOption): AmenityOption {
	return option.command.kind === "upgrade-building"
		? { ...option, value: option.value * SETTINGS.upgradeScoreMult }
		: option
}

function buildingProposal(params: RowParams): AmenityOption | undefined {
	if (!buildingsOpen(params)) return undefined
	const { state, colony, row, context, goal } = params
	const options: AmenityOption[] = []
	for (const [index, entry] of row.buildings.entries()) {
		if (!CONDITIONS.evaluate({ predicate: entry.available, context })) continue
		const found = {
			state,
			colony,
			row,
			context,
			goal,
			building: entry.building,
			limit: entry.planetLimit,
		}
		const proposal = upgradeProposal(found) ?? buildProposal(found)
		if (
			proposal?.kind !== "queue-building" &&
			proposal?.kind !== "upgrade-building"
		)
			continue
		const candidate = BUILDINGS.row(proposal.building)!
		const jobs = sumOf(Object.values(candidate.jobs))
		const weight =
			(candidate.aiWeight * (SETTINGS.buildingAlternativeWeight + jobs)) /
			(index + 1)
		options.push(scored({ command: proposal, value: weight }))
	}
	return ranked({
		options,
		free: ZONES.freeBuildingSlots({ colony }),
		kind: "building",
	})
}

function jobOptions(params: RowParams): AmenityOption[] {
	const { state, colony } = params
	const options: AmenityOption[] = []
	if (colony.report.openJobs <= ECONOMY_CONSTANTS.aiFreeJobsDistrictBuildCap) {
		for (const district of ECONOMY.districts) {
			const jobs = districtJobs({
				colony,
				district: district.id as DistrictType,
			})
			const command = {
				kind: "queue-district",
				empire: colony.empire,
				colony: colony.id,
				district: district.id as keyof typeof colony.districts,
			} as const
			if (jobs > 0 && fits({ state, command, goal: undefined }))
				options.push({
					command,
					value: jobs / sumOf(Object.values(district.cost)),
				})
		}
	}
	for (const building of ECONOMY.buildings) {
		const jobs = sumOf(Object.values(building.jobs))
		if (
			jobs === 0 ||
			BUILDINGS.upgradeOnly(building.id) ||
			!Object.keys(building.jobs).some(productive)
		)
			continue
		const command = buildProposal({
			...params,
			building: building.id,
			limit: 0,
		})
		if (command !== undefined)
			options.push({
				command,
				value: jobs / sumOf(Object.values(QUEUE.quote({ state, command })!)),
			})
	}
	return options
}

function proposeJobs({
	state,
	colony,
	goals,
}: GoalsParams): QueueCommand | undefined {
	if (!GROWTH.unemployedBraked({ colony })) return undefined
	const context = COLONY_CONTEXT.of({ state, colony })
	const row = rowOf(context)
	if (row === undefined) return undefined
	const options = jobOptions({
		state,
		colony,
		row,
		context,
		goal: undefined as ResourceId | undefined,
	})
	for (const goal of goals) {
		const proposal = bestOption({
			state,
			options: options.filter(({ command }) => yieldsGoal({ command, goal })),
		})
		if (proposal !== undefined) return proposal
	}
	return bestOption({ state, options })
}

function proposeRural({
	state,
	colony,
	goal,
}: GoalParams): QueueCommand | undefined {
	if (colony.report.openJobs > ECONOMY_CONSTANTS.aiFreeJobsDistrictBuildCap)
		return undefined
	for (const district of ECONOMY.districts) {
		if (district.id === "city") continue
		const command = {
			kind: "queue-district",
			empire: colony.empire,
			colony: colony.id,
			district: district.id as keyof typeof colony.districts,
		} as const
		if (fits({ state, command, goal })) return command
	}
	return undefined
}

function proposeIn({
	state,
	colony,
	context,
	goal,
}: ContextParams): QueueCommand | undefined {
	const row = rowOf(context)
	if (row === undefined) return undefined
	const found = { state, colony, row, context, goal }
	const district = districtProposal(found)
	const zone = zoneProposal(found)
	const building = buildingProposal(found)
	const districts = Object.values(colony.districts).reduce(
		(sum, count) => sum + count,
		0,
	)
	const buildingSpace = ZONES.freeBuildingSlots({ colony })
	const buildingsFirst =
		buildingSpace > 1 ||
		districts >=
			Math.max(1, SETTINGS.districtPreference * colony.buildings.length)
	if (building && district) {
		const preferred = buildingsFirst ? building : district
		const other = buildingsFirst ? district : building
		const scarce = buildingsFirst
			? buildingSpace <= SETTINGS.buildingOpportunitySlots
			: COLONY.freeSlots({ state, colony: colony.id }) <=
				SETTINGS.districtOpportunitySlots
		return scarce && other.value > preferred.value
			? other.command
			: preferred.command
	}
	if (building && buildingsFirst && building.value > 0) return building.command
	return district?.command ?? zone ?? building?.command
}

function propose({ state, colony }: ColonyParams): QueueCommand | undefined {
	return proposeIn({
		state,
		colony,
		context: COLONY_CONTEXT.of({ state, colony }),
		goal: undefined,
	})
}

function proposeFor({
	state,
	colony,
	goal,
}: GoalParams): QueueCommand | undefined {
	return proposeIn({
		state,
		colony,
		context: COLONY_CONTEXT.of({ state, colony }),
		goal,
	})
}

function proposeAs(params: DesignationParams): QueueCommand | undefined {
	return proposeIn({
		state: params.state,
		colony: params.colony,
		context: contextAs(params),
		goal: undefined,
	})
}

function housingProposal({
	state,
	colony,
}: ColonyParams): QueueCommand | undefined {
	const context = COLONY_CONTEXT.of({ state, colony })
	const row = rowOf(context)
	return row === undefined
		? undefined
		: districtProposal({ state, colony, row, context, goal: undefined })
				?.command
}

function crimeWanted({ colony }: ColonyParams): boolean {
	const crime = colony.stability.crime
	return (
		crime > CRIME_SETTINGS.aiBuildCrime ||
		(crime > CRIME_SETTINGS.aiThreshold &&
			crime * CRIME_SETTINGS.aiScoreMult > CRIME_SETTINGS.aiBuildCrime)
	)
}

function crimeProposal({
	state,
	colony,
}: ColonyParams): QueueCommand | undefined {
	if (!crimeWanted({ state, colony })) return undefined
	const context = COLONY_CONTEXT.of({ state, colony })
	const row = rowOf(context)
	if (row === undefined) return undefined
	const empire = EMPIRE_TYPES.gestalt({
		empireType: state.empireTypes[colony.empire]!,
	})
		? "gestalt"
		: "regular"
	for (const entry of CRIME.aiBuildings) {
		if (
			entry.empire !== empire ||
			entry.blockedBy.some((blocker) =>
				colony.buildings.some((built) => built.id === blocker),
			)
		)
			continue
		const proposal = buildProposal({
			state,
			colony,
			row,
			context,
			goal: undefined,
			building: entry.building,
			limit: entry.planetLimit,
		})
		if (proposal !== undefined) return proposal
	}
	return undefined
}

function enforcerMicro({ colony }: ColonyParams): void {
	const crime = colony.stability.crime
	if (crime > CRIME_SETTINGS.aiJobIncreaseCrime)
		colony.stability.enforcerCut = Math.max(
			0,
			colony.stability.enforcerCut - CRIME_SETTINGS.aiJobIncrease,
		)
	else if (crime < CRIME_SETTINGS.aiJobReduceCrime)
		colony.stability.enforcerCut += Math.min(
			colony.report.capacity.enforcer,
			CRIME_SETTINGS.aiJobReduce,
		)
}

function openAhead({ colony, job }: OpenAheadParams): number {
	const rank = JOB_RANK.get(job) ?? JOB_RANK.size
	let total = 0
	for (const [other, capacity] of Object.entries(colony.report.capacity)) {
		if ((JOB_RANK.get(other) ?? JOB_RANK.size) > rank) continue
		total += Math.max(
			0,
			capacity -
				colony.report.filled[other as keyof typeof colony.report.filled],
		)
	}
	return total
}

function amenityValue({
	state,
	colony,
	row,
	gained,
}: AmenityValueParams): number {
	const unemployed = colony.report.unemployed.reduce(
		(sum, count) => sum + count,
		0,
	)
	const room = Math.max(
		0,
		COLONY.housing({ state, colony: colony.id }) +
			row.housing -
			colony.report.pops,
	)
	let value = gained
	for (const [job, count] of Object.entries(row.jobs)) {
		const staffed =
			count > 0
				? Math.min(
						1,
						Math.max(0, unemployed + room - openAhead({ colony, job })) / count,
					)
				: 0
		value +=
			(count / ECONOMY_CONSTANTS.popsPerJob) *
			(JOBS.get(job)?.amenities ?? 0) *
			staffed
	}
	return value
}

function amenityOptions({ state, colony }: ColonyParams): AmenityOption[] {
	const context = COLONY_CONTEXT.of({ state, colony })
	const options: AmenityOption[] = []
	for (const slot of COLONY.ZONE_SLOTS) {
		if (colony.zones[slot] === "") continue
		for (const row of ECONOMY.buildings) {
			if (BUILDINGS.upgradeOnly(row.id) || !guarded({ row, context })) continue
			const command = {
				kind: "queue-building",
				empire: colony.empire,
				colony: colony.id,
				slot,
				building: row.id,
			} as const
			options.push({
				command,
				value: amenityValue({ state, colony, row, gained: row.amenities }),
			})
		}
	}
	for (const built of colony.buildings) {
		const old = BUILDINGS.row(built.id)!
		for (const target of old.upgrades) {
			const row = BUILDINGS.row(target)!
			const command = {
				kind: "upgrade-building",
				empire: colony.empire,
				colony: colony.id,
				slot: built.slot,
				building: target,
			} as const
			if (guarded({ row, context }))
				options.push({
					command,
					value: amenityValue({
						state,
						colony,
						row,
						gained: row.amenities - old.amenities,
					}),
				})
		}
	}
	return options
}

function bestOption({
	state,
	options,
}: OptionsParams): QueueCommand | undefined {
	let best: AmenityBest | undefined
	for (const option of options) {
		const { command, value } = scored(option)
		if (value <= 0 || !viable({ state, command })) continue
		const price = Object.values(QUEUE.quote({ state, command }) ?? {}).reduce(
			(sum, amount) => sum + amount,
			0,
		)
		if (
			best === undefined ||
			value > best.value ||
			(value === best.value && price < best.price)
		)
			best = { command, value, price }
	}
	return best?.command
}

function amenityProposal({
	state,
	colony,
}: ColonyParams): QueueCommand | undefined {
	return bestOption({ state, options: amenityOptions({ state, colony }) })
}

export const AI_AUTOMATION = {
	housingShort,
	focus,
	focusAs,
	propose,
	proposeJobs,
	crimeProposal,
	enforcerMicro,
	proposeRural,
	proposeFor,
	proposeAs,
	housingProposal,
	amenityProposal,
	obtainable,
}
