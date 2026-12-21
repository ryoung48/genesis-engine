import { writeFileSync } from "node:fs"
import { describe, it } from "vitest"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COLONY } from "@/model/starreach/colonies"
import { BUILDINGS } from "@/model/starreach/colonies/buildings"
import { ECONOMY } from "@/model/starreach/economy"
import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { SPECIES } from "@/model/starreach/species"
import type { GameState } from "@/model/starreach/state/types"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { MODIFIERS } from "@/model/starreach/modifiers"

const OUT = process.env.EARLYINC_OUT ?? "C:/Users/rayou/AppData/Local/Temp/claude/s/566547152348/scratchpad/ms/earlyinc/run.json"
const SEEDS = ["expand-a", "expand-b"]
const SNAP_MONTHS = [0, 12, 24, 60]
const YEARS = 20
const RES = ["alloys", "consumer-goods", "energy", "minerals", "food", "unity", "trade"] as const

type Rec = Record<string, number>
const add = (target: Rec, key: string, value: number) => {
	if (value !== 0) target[key] = (target[key] ?? 0) + value
}

function regulars(state: GameState): number[] {
	return state.stockpiles
		.map((_, empire) => empire)
		.filter((empire) => ACTOR_ROSTER.kindOf({ state, empire }) === "regular" && !state.governments[empire]!.nomadic)
}

function snapshot(state: GameState, empire: number) {
	const kind = state.empireTypes[empire]!.kind
	const gestalt = GESTALT.gestaltKind({ kind }) !== undefined
	const stock = state.stockpiles[empire]!
	const cols = state.colonies.filter((colony) => colony.empire === empire)
	const out: Record<string, unknown> = {
		empire, kind, gestalt, origin: state.empireTypes[empire]!.origin, civics: state.governments[empire]!.civics,
		colonies: cols.length, stock: { ...stock.resources }, net: { ...stock.net }, spent: { ...stock.spent },
		stations: state.territory.stations.filter((station) => station.empire === empire).length,
		stationIncome: { ...stock.stationIncome }, starbaseIncome: { ...stock.starbaseIncome },
		shipUpkeep: { ...stock.shipUpkeep }, outposts: stock.outposts, countryBase: ECONOMY.countryBase({ state, empire }),
	}
	const jobsGross: Rec = {}
	const jobsUpkeep: Rec = {}
	const popUp: Rec = {}
	const struct: Rec = {}
	const strata: Rec = {}
	const jobsFilled: Rec = {}
	let unemployed = 0
	MODIFIERS.frozen(() => {
		for (const colony of cols) {
			const capacity = COLONY.capacity({ state, colony: colony.id })
			const base = COLONY.modifiers({ state, colony: colony.id })
			const { filled, unemployed: unemp } = ECONOMY.fill({ colony, capacity })
			unemployed += unemp.reduce((sum, value) => sum + value, 0)
			colony.groups.forEach((group, index) => {
				add(strata, group.stratum, group.count)
				const mods = COLONY.groupMods({ state, colony, group, base }) as Record<string, number | undefined>
				for (const job of ECONOMY.CONSTANTS.jobPriority) {
					const pops = filled[job]![index]!
					if (pops <= 0) continue
					add(jobsFilled, job, pops)
					const row = ECONOMY.JOBS.get(job)!
					const terms = GESTALT.jobTerms({ kind, row })
					const jobs = pops / ECONOMY.CONSTANTS.popsPerJob
					for (const [resource, amount] of Object.entries(terms.produces)) add(jobsGross, `${job}:${resource}`, jobs * amount * ECONOMY.outputMult({ mods: mods as never, job, resource }))
					for (const [resource, amount] of Object.entries(terms.upkeep)) add(jobsUpkeep, `${job}:${resource}`, jobs * amount)
				}
				const census: Record<string, number> = { ruler: 0, specialist: 0, worker: 0, civilian: unemp[index]! }
				for (const job of ECONOMY.CONSTANTS.jobPriority) census[ECONOMY.JOBS.get(job)!.category] = (census[ECONOMY.JOBS.get(job)!.category] ?? 0) + filled[job]![index]!
				for (const category of Object.keys(census)) {
					add(popUp, `cg:${category}`, (census[category]! / ECONOMY.CONSTANTS.popsPerJob) * (mods[`pop-consumer-goods:${category}`] ?? 0))
					add(popUp, `trade:${category}`, (census[category]! / ECONOMY.CONSTANTS.popsPerJob) * (mods[`pop-trade:${category}`] ?? 0))
				}
				for (const row of SPECIES.primary(state.species[group.speciesId]!).upkeep) add(popUp, `${row.resource}:species`, (group.count / ECONOMY.CONSTANTS.popsPerJob) * row.amount)
			})
			for (const [resource, amount] of Object.entries(COLONY.capital({ state, colony: colony.id }).upkeep)) add(struct, `capital:${resource}`, amount)
			for (const district of COLONY.DISTRICT_TYPES) {
				for (const [resource, amount] of Object.entries(COLONY.districtRow({ state, colony: colony.id, district }).upkeep)) add(struct, `district-${district}:${resource}`, amount * colony.districts[district])
			}
			for (const built of colony.buildings) for (const [resource, amount] of Object.entries(BUILDINGS.row(built.id)?.upkeep ?? {})) add(struct, `building-${built.id}:${resource}`, amount)
		}
	})
	const capital = cols.reduce((best, colony) => (COLONY.totalPops({ groups: colony.groups }) > COLONY.totalPops({ groups: best.groups }) ? colony : best), cols[0]!)
	out.strata = strata
	out.unemployed = unemployed
	out.jobsFilled = jobsFilled
	out.jobsGross = jobsGross
	out.jobsUpkeep = jobsUpkeep
	out.popUpkeep = popUp
	out.structUpkeep = struct
	out.capital = {
		pops: COLONY.totalPops({ groups: capital.groups }), districts: capital.districts, zones: capital.zones, buildings: capital.buildings.map((b) => b.id),
		stability: capital.stability.value, tier: capital.capitalTier, development: capital.development, housing: capital.report.housing, openJobs: capital.report.openJobs,
	}
	return out
}

describe("earlyinc", () => {
	it("dumps", () => {
		const result: Record<string, unknown> = {}
		for (const seed of SEEDS) {
			REGISTRY.installAll()
			const state = STARREACH_GENERATION.create({ seed, shape: "spiral_2" })
			const ids = regulars(state)
			const snaps: Record<string, unknown[]> = {}
			const monthly: Record<string, number[][]> = {}
			const colonyYears: Record<string, number[]> = {}
			for (const e of ids) {
				monthly[e] = []
				colonyYears[e] = []
			}
			const take = (month: number) => {
				if (SNAP_MONTHS.includes(month)) snaps[month] = ids.map((e) => snapshot(state, e))
				if (month % 12 === 0) for (const e of ids) colonyYears[e]!.push(state.colonies.filter((c) => c.empire === e).length)
			}
			take(0)
			for (let month = 1; month <= YEARS * 12; month++) {
				TICK.advance({ state, days: TICK.DAYS_PER_MONTH })
				for (const e of ids) {
					const s = state.stockpiles[e]!
					monthly[e]!.push(RES.flatMap((r) => [s.net[r], s.spent[r], s.resources[r]]))
				}
				take(month)
			}
			result[seed] = { ids, snaps, monthly, colonyYears, cols: RES }
		}
		writeFileSync(OUT, JSON.stringify(result))
	}, 3_000_000)
})
