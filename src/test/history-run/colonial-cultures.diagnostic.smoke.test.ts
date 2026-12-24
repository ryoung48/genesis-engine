import { mkdirSync, writeFileSync } from "node:fs"
import { it } from "vitest"
import type { StageTiming } from "@/model/shared/timing/types"
import { WORLD_CACHE } from "@/test/history-run/world-cache"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const SEED = Number(process.env.HISTORY_SEED ?? 14963991)
const POINTS = Number(process.env.HISTORY_POINTS ?? 204000)
const TECH_LEVELS = (process.env.HISTORY_TECH_LEVEL ?? "4.66,5.64,6.2,7.08,7.8")
	.split(",")
	.map(Number)
const QUANTILES = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]
const OUTPUT = "stats/colonial-cultures.json"

function quantiles(values: number[]): number[] {
	const sorted = values.toSorted((a, b) => a - b)
	return QUANTILES.map(
		(q) => sorted[Math.round(q * (sorted.length - 1))] ?? Number.NaN,
	)
}

function mean(values: number[]): number {
	return values.reduce((sum, value) => sum + value, 0) / values.length
}

function stageMs(timings: StageTiming[]): Record<string, number> {
	const found: Record<string, number> = {}
	const stack = [...timings]
	for (let next = stack.pop(); next; next = stack.pop()) {
		if (["cultures", "colonial cultures", "Generation"].includes(next.Stage))
			found[next.Stage] = next.ms
		stack.push(...(next.children ?? []))
	}
	return found
}

function measure(techLevel: number) {
	const world = WORLD_CACHE.generate({
		params: {
			...DEFAULT_WORLD_PARAMS,
			seed: SEED,
			targetTechLevel: techLevel,
			numPoints: POINTS,
			tideLock: null,
		},
	})
	const { cultures, nations, provinces, population, religions } = world
	const { climateZones, colonialCultures, languages, heritages } = world
	if (!cultures || !nations || !provinces || !population || !heritages)
		throw new Error("world has no society")
	const { contactYear, arrivalYear, startYear } = population
	if (!contactYear || !arrivalYear || !climateZones)
		throw new Error("world has no settlement field")
	const base = { techLevel, startYear, stageMs: stageMs(world.timings ?? []) }
	if (!colonialCultures) return { ...base, colonies: false }
	const { groups, settlerShare } = colonialCultures
	const isolation = (p: number) => Math.max(0, contactYear[p] - arrivalYear[p])
	const zone = (p: number) => climateZones[provinces.seeds[p]]
	const taken = (group: (typeof groups)[number]) =>
		group.provinces.filter((p) => cultures.assignment[p] === group.culture)
	const land = groups.flatMap((group) => group.provinces)
	const settled = groups.flatMap(taken)
	const inContact = land.filter((p) => isolation(p) === 0)
	const isolated = land.filter((p) => isolation(p) >= 500)
	const forks = groups.filter((group) => group.forked)
	const colony = (p: number) =>
		(nations.nationColonizer?.[nations.assignment[p]] ?? -1) >= 0
	return {
		...base,
		colonies: true,
		quantiles: QUANTILES,
		cultureCount: cultures.count,
		forkCount: forks.length,
		emptyCultures: cultures.size.filter((size) => size === 0).length,
		stateProvinces: nations.assignment.filter((nation) => nation >= 0).length,
		colonyProvinces: land.filter(colony).length,
		formerColonyProvinces: land.filter((p) => !colony(p)).length,
		settlerMajorityInColonies: settled.filter(colony).length,
		settlerMajorityInFormerColonies: settled.filter((p) => !colony(p)).length,
		uninhabited: land.filter((p) => !(population.population[p] > 0)).length,
		takeoverShare: settled.length / land.length,
		takeoverShareIsolated:
			isolated.filter((p) => settlerShare[p] > 0.5).length / isolated.length,
		takeoverShareInContact:
			inContact.filter((p) => settlerShare[p] > 0.5).length / inContact.length,
		isolation: quantiles(land.map(isolation)),
		isolatedProvinces: isolated.length,
		inContactProvinces: inContact.length,
		inContactShare: quantiles(inContact.map((p) => settlerShare[p])),
		settlerShare: quantiles(land.map((p) => settlerShare[p])),
		groups: groups.map((group) => {
			const home = nations.seeds[group.colonizer]
			const capital = nations.seeds[group.root]
			const area = languages?.assignment[group.culture]
			return {
				root: group.root,
				colonizer: group.colonizer,
				provinces: group.provinces.length,
				isolation: quantiles(group.provinces.map(isolation)),
				zoneDifference: mean(
					group.provinces.map((p) => Math.abs(zone(p) - zone(home))),
				),
				age: startYear - contactYear[capital],
				settlers: group.settlers,
				forked: group.forked,
				takeover: taken(group).length / group.provinces.length,
				meanShare: mean(group.provinces.map((p) => settlerShare[p])),
				sameHeritage:
					heritages.assignment[group.culture] ===
					heritages.assignment[cultures.assignment[home]],
				sameLanguage: area === languages?.assignment[cultures.assignment[home]],
				settledReligionShare:
					taken(group).filter(
						(p) => religions?.assignment[p] === religions?.assignment[home],
					).length / Math.max(1, taken(group).length),
			}
		}),
	}
}

it("records what colonies do to cultures on generated worlds", () => {
	const worlds = TECH_LEVELS.map(measure)
	mkdirSync("stats", { recursive: true })
	writeFileSync(
		OUTPUT,
		JSON.stringify({ seed: SEED, points: POINTS, worlds }, null, 2),
	)
})
