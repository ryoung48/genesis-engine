import { mkdirSync, writeFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { HOLY_SITES } from "@/model/history/sim/religion/holy-sites"
import type {
	HolySites,
	PlaceHolySitesParams,
} from "@/model/history/sim/religion/holy-sites/types"
import { RELIGION_PLACEMENT } from "@/model/history/sim/religion/placement"
import type { ReligionPlacement } from "@/model/history/sim/religion/placement/types"
import { RELIGION_TENETS } from "@/model/history/sim/religion/tenets"
import { TENET_CATALOG } from "@/model/history/sim/religion/tenets/catalog"
import { RELIGION_DOCTRINE } from "@/model/people/doctrine"
import { HASH } from "@/model/shared/random/hash"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import type {
	GenesisNationHierarchy,
	GenesisProvinces,
} from "@/model/society/types"
import { RELIGION_PLACEMENT_FIXTURE } from "@/test/history-run/fixtures/religion-placement"
import type { ProvinceSpec } from "@/test/history-run/fixtures/religion-placement/types"
import { HOLY_SITES_REPORT } from "@/test/history-run/report/religion-placement/holy-sites"
import { TENETS_REPORT } from "@/test/history-run/report/religion-placement/tenets"
import { WORLD_CACHE } from "@/test/history-run/world-cache"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const PER = HOLY_SITES.sitesPerReligion
const FORAGER_SITE_LIMIT = 2
const HEAD_SHARE = 0.22
const TECH = 3
const WILD_CHANNEL = 4112
const WILD_SHARE = 0.15
const SEED_SEARCH_LIMIT = 600
const WORLD_SEEDS = [51225652, 1]
const WORLD_TECH_LEVELS = [2.35, 3.15]
const HEAD_GROUP = RELIGION_DOCTRINE.groups.findIndex(
	(group) => group.name === "head_of_faith",
)

const EMPTY: ProvinceSpec = { kind: "empty" }
const FORAGER: ProvinceSpec = { kind: "forager" }
const city = (urban: number, positionKm?: number): ProvinceSpec => ({
	kind: "farm",
	urban,
	positionKm,
})

interface WorldSpec {
	provinces: ProvinceSpec[]
	assignment: number[]
	families: number[]
	nationOf?: number[]
	elevation?: number[]
}

const BYSTANDERS = [city(100), city(90)]

function build(spec: WorldSpec): Omit<PlaceHolySitesParams, "seed"> {
	const count = spec.provinces.length
	const params = RELIGION_PLACEMENT_FIXTURE.line({
		provinces: spec.provinces,
		gapsAfter: [],
		routes: [],
		leaderLevel: TECH,
		seed: 1,
	})
	const religionCount = Math.max(...spec.assignment) + 1
	const seeds = Int32Array.from({ length: religionCount }, (_, religion) =>
		spec.assignment.indexOf(religion),
	)
	const founded = new Set(
		spec.families.flatMap((family, religion) =>
			spec.families.indexOf(family) === religion ? [seeds[religion]] : [],
		),
	)
	const placement = {
		religions: {
			assignment: Int32Array.from(spec.assignment),
			seeds,
			count: religionCount,
		},
		religionFamilies: Int32Array.from(spec.families),
		religionTypes: new Uint8Array(religionCount).fill(3),
		diagnostics: {
			candidates: Array.from(founded, (province) => ({
				province,
				urbanPopulation: 0,
				techLevel: TECH,
				cradle: false,
				drawnType: 3,
				outcome: "founded",
			})),
		},
	} as unknown as ReligionPlacement
	const nationOf = spec.nationOf ?? new Array<number>(count).fill(0)
	const nationCount = Math.max(...nationOf) + 1
	const nations = {
		assignment: Int32Array.from(nationOf),
		seeds: Int32Array.from({ length: nationCount }, (_, nation) =>
			nationOf.indexOf(nation),
		),
		count: nationCount,
		nationColonizer: new Int32Array(nationCount).fill(-1),
	} as unknown as GenesisNationHierarchy
	return {
		placement,
		provinces: {
			...params.provinces,
			waterAccess: new Uint8Array(count),
		} as GenesisProvinces,
		population: params.population,
		urbanPopulation: params.urbanPopulation,
		wayOfLife: params.wayOfLife,
		nations,
		elevationKm: Float32Array.from(spec.elevation ?? new Array(count).fill(0)),
		r_xyz: params.r_xyz,
		planetRadiusKm: params.planetRadiusKm,
		theocracyCapitals: new Set<number>(),
	}
}

function sitesOf({
	sites,
	religion,
}: {
	sites: HolySites
	religion: number
}): number[] {
	return Array.from(sites.sites.slice(religion * PER, (religion + 1) * PER))
}

function headOption({
	params,
	seed,
	religion,
}: {
	params: Omit<PlaceHolySitesParams, "seed">
	seed: number
	religion: number
}): string {
	const doctrine = RELIGION_DOCTRINE.of({
		religionTypes: new Uint8Array(params.placement.religionTypes),
		religionFamilies: params.placement.religionFamilies,
		forager: new Uint8Array(params.placement.religionTypes.length),
		seed,
	})
	const width = RELIGION_DOCTRINE.groups.length
	return RELIGION_DOCTRINE.groups[HEAD_GROUP].options[
		doctrine.options[religion * width + HEAD_GROUP]
	]
}

function seedWhere({
	params,
	religion,
	head,
}: {
	params: Omit<PlaceHolySitesParams, "seed">
	religion: number
	head: string
}): number {
	for (let seed = 1; seed <= SEED_SEARCH_LIMIT; seed++)
		if (headOption({ params, seed, religion }) === head) return seed
	throw new Error(`No seed gives religion ${religion} a ${head} head`)
}

function wildHash({
	params,
	seed,
	religion,
}: {
	params: Omit<PlaceHolySitesParams, "seed">
	seed: number
	religion: number
}): number {
	return HASH.unit({
		seed,
		channel: WILD_CHANNEL,
		salt: params.placement.religions.seeds[religion],
	})
}

function seedWhereWild({
	params,
	religion,
	wild,
}: {
	params: Omit<PlaceHolySitesParams, "seed">
	religion: number
	wild: boolean
}): number {
	for (let seed = 1; seed <= SEED_SEARCH_LIMIT; seed++)
		if (wildHash({ params, seed, religion }) < WILD_SHARE === wild) return seed
	throw new Error("No seed found")
}

const CITIES = [900, 800, 700, 600, 500, 400, 300, 200].map((urban) =>
	city(urban),
)

describe("synthetic holy sites", () => {
	it("makes the founding city the first, eminent site, with distinct sites", () => {
		const params = build({
			provinces: CITIES,
			assignment: new Array(8).fill(0),
			families: [0],
		})
		const sites = HOLY_SITES.place({ ...params, seed: 1 })
		const list = sitesOf({ sites, religion: 0 })
		expect(list[0]).toBe(0)
		expect(list).toEqual([0, 1, 2, 3, 4])
		expect(new Set(list).size).toBe(PER)
		expect(Array.from(sites.eminent.slice(0, PER))).toEqual([1, 1, 0, 0, 0])
	})

	it("skips a site that lies within the spacing distance of a better one", () => {
		const params = build({
			provinces: [
				city(900, 0),
				city(800, 40),
				city(700, 1000),
				city(600, 2000),
				city(500, 3000),
				city(400, 4000),
			],
			assignment: new Array(6).fill(0),
			families: [0],
		})
		const list = sitesOf({
			sites: HOLY_SITES.place({ ...params, seed: 1 }),
			religion: 0,
		})
		expect(list).toEqual([0, 2, 3, 4, 5])
	})

	it("drops spacing when every candidate is blocked", () => {
		const params = build({
			provinces: [city(900, 0), city(800, 10), city(700, 20)],
			assignment: [0, 0, 0],
			families: [0],
		})
		const list = sitesOf({
			sites: HOLY_SITES.place({ ...params, seed: 1 }),
			religion: 0,
		})
		expect(list).toEqual([0, 1, 2, -1, -1])
	})

	it("gives a family's later religion the founder's first two sites and fills the rest from its own land", () => {
		const params = build({
			provinces: [
				...CITIES.slice(0, 5),
				...[900, 800, 700, 600, 500].map((urban) => city(urban)),
			],
			assignment: [0, 0, 0, 0, 0, 1, 1, 1, 1, 1],
			families: [0, 0],
		})
		const sites = HOLY_SITES.place({ ...params, seed: 1 })
		const founder = sitesOf({ sites, religion: 0 })
		const follower = sitesOf({ sites, religion: 1 })
		expect(follower.slice(0, 2)).toEqual(founder.slice(0, 2))
		expect(follower.slice(2).every((province) => province >= 5)).toBe(true)
		expect(new Set(follower).size).toBe(PER)
		expect(Array.from(sites.eminent.slice(PER, PER + 2))).toEqual([1, 1])
	})

	it("gives a forager-only religion at most two spaced minor sites in its own forager land, and no seat", () => {
		const spacing = RELIGION_PLACEMENT.citySpacingKm({
			techLevel: Float32Array.of(TECH),
			province: 0,
		})
		const at = (positionKm: number): ProvinceSpec => ({
			kind: "forager",
			positionKm,
		})
		const base = 5000
		const params = build({
			provinces: [
				...CITIES.slice(0, 4),
				at(base),
				at(base + 0.5 * spacing),
				at(base + 3 * spacing),
				at(base + 4 * spacing),
				city(100),
			],
			assignment: [0, 0, 0, 0, 1, 1, 1, 1, 2],
			families: [0, 1, 2],
			elevation: [0, 0, 0, 0, 0, 1, 0, 0, 0],
		})
		const seed = seedWhere({ params, religion: 1, head: "spiritual" })
		const sites = HOLY_SITES.place({ ...params, seed })
		const list = sitesOf({ sites, religion: 1 }).filter(
			(province) => province >= 0,
		)
		expect(list).toEqual([5, 6])
		expect(Array.from(sites.eminent.slice(PER, PER + 2))).toEqual([0, 0])
		expect(sites.forager[1]).toBe(1)
		expect(sites.forager[0]).toBe(0)
		expect(sites.headKind[1]).toBe(HOLY_SITES.headKind.none)
		expect(sites.religiousSeat[1]).toBe(-1)
		expect(sites.wild.slice(PER, 2 * PER).some(Boolean)).toBe(false)
		const km = [base + 0.5 * spacing, base + 3 * spacing]
		expect(km[1] - km[0]).toBeGreaterThanOrEqual(2 * spacing)
	})

	it("holds the highest adjacent inhabited forager province, never empty land, only when the wild hash is below the share", () => {
		const provinces = [EMPTY, ...CITIES.slice(0, 5), FORAGER]
		const params = build({
			provinces,
			assignment: [-1, 0, 0, 0, 0, 0, -1],
			families: [0],
			elevation: [2, 0, 0, 0, 0, 0, 1.2],
		})
		const withWild = HOLY_SITES.place({
			...params,
			seed: seedWhereWild({ params, religion: 0, wild: true }),
		})
		const list = sitesOf({ sites: withWild, religion: 0 })
		expect(list[PER - 1]).toBe(6)
		expect(withWild.wild[PER - 1]).toBe(1)
		const without = HOLY_SITES.place({
			...params,
			seed: seedWhereWild({ params, religion: 0, wild: false }),
		})
		expect(sitesOf({ sites: without, religion: 0 })).not.toContain(6)
		expect(without.wild.some(Boolean)).toBe(false)
	})

	it("seats a spiritual head at one of its holy sites inside its own land", () => {
		const params = build({
			provinces: [...CITIES, ...BYSTANDERS],
			assignment: [0, 0, 0, 0, 0, 0, 0, 0, 1, 2],
			families: [0, 1, 2],
		})
		const seed = seedWhere({ params, religion: 0, head: "spiritual" })
		const sites = HOLY_SITES.place({ ...params, seed })
		expect(sites.headKind[0]).toBe(HOLY_SITES.headKind.spiritual)
		expect(sitesOf({ sites, religion: 0 })).toContain(sites.religiousSeat[0])
		expect(params.placement.religions.assignment[sites.religiousSeat[0]]).toBe(
			0,
		)
		expect(sites.headRealm[0]).toBe(-1)
	})

	it("prefers a theocracy-capable capital and an inland province for the seat", () => {
		const params = build({
			provinces: [...CITIES, ...BYSTANDERS],
			assignment: [0, 0, 0, 0, 0, 0, 0, 0, 1, 2],
			families: [0, 1, 2],
			nationOf: [0, 0, 0, 0, 0, 0, 0, 1, 1, 1],
		})
		params.nations.seeds = Int32Array.of(1, 7)
		params.theocracyCapitals = new Set([1])
		const seed = seedWhere({ params, religion: 0, head: "spiritual" })
		expect(HOLY_SITES.place({ ...params, seed }).religiousSeat[0]).toBe(0)
		params.provinces.waterAccess[0] = 2
		expect(HOLY_SITES.place({ ...params, seed }).religiousSeat[0]).toBe(1)
	})

	it("names the realm holding most of a temporal religion and seats it at that capital", () => {
		const params = build({
			provinces: [...CITIES, ...BYSTANDERS],
			assignment: [0, 0, 0, 0, 0, 0, 0, 0, 1, 2],
			families: [0, 1, 2],
			nationOf: [0, 0, 1, 1, 1, 1, 1, 1, 1, 1],
		})
		const seed = seedWhere({ params, religion: 0, head: "temporal" })
		const sites = HOLY_SITES.place({ ...params, seed })
		expect(sites.headKind[0]).toBe(HOLY_SITES.headKind.temporal)
		expect(sites.headRealm[0]).toBe(1)
		expect(sites.religiousSeat[0]).toBe(params.nations.seeds[1])
	})

	it("gives a religion without a head neither seat nor head realm", () => {
		const params = build({
			provinces: [...CITIES, ...BYSTANDERS],
			assignment: [0, 0, 0, 0, 0, 0, 0, 0, 1, 2],
			families: [0, 1, 2],
		})
		const seed = seedWhere({ params, religion: 0, head: "none" })
		const sites = HOLY_SITES.place({ ...params, seed })
		expect(sites.headKind[0]).toBe(HOLY_SITES.headKind.none)
		expect(sites.religiousSeat[0]).toBe(-1)
		expect(sites.headRealm[0]).toBe(-1)
	})

	it("is byte-identical on rerun", () => {
		const params = build({
			provinces: CITIES,
			assignment: [0, 0, 0, 0, 1, 1, 1, 1],
			families: [0, 0],
		})
		const first = HOLY_SITES.place({ ...params, seed: 5 })
		const second = HOLY_SITES.place({ ...params, seed: 5 })
		for (const key of Object.keys(first) as (keyof HolySites)[])
			expect(Array.from(second[key])).toEqual(Array.from(first[key]))
	})
})

describe("204k holy sites", () => {
	it.each(
		WORLD_SEEDS.flatMap((seed) =>
			WORLD_TECH_LEVELS.map((targetTechLevel) => ({ seed, targetTechLevel })),
		),
	)("places seed $seed at TL $targetTechLevel", ({ seed, targetTechLevel }) => {
		const world = WORLD_CACHE.generate({
			params: {
				...DEFAULT_WORLD_PARAMS,
				seed,
				targetTechLevel,
				tideLock: null,
			},
		})
		const {
			holySites,
			religions,
			nations,
			theocracyPlacement,
			provinces,
			population,
		} = world
		if (
			!holySites ||
			!religions ||
			!nations ||
			!theocracyPlacement ||
			!provinces ||
			!population
		)
			throw new Error("World has no holy sites")
		const count = religions.count
		expect(holySites.sites.length).toBe(count * PER)
		const familyOf = world.religionFamilies as Int32Array
		const bySite = new Map<number, Set<number>>()
		for (let religion = 0; religion < count; religion++) {
			const list = sitesOf({ sites: holySites, religion }).filter(
				(province) => province >= 0,
			)
			expect(new Set(list).size).toBe(list.length)
			expect(list.length).toBeLessThanOrEqual(PER)
			for (const [slot, province] of list.entries()) {
				expect(provinces.desolate[province] === 1).toBe(false)
				expect(population.population[province]).toBeGreaterThan(0)
				expect(holySites.eminent[religion * PER + slot]).toBe(
					!holySites.forager[religion] && slot < 2 ? 1 : 0,
				)
				if (holySites.forager[religion])
					expect(slot).toBeLessThan(FORAGER_SITE_LIMIT)
				const owners = bySite.get(province) ?? new Set<number>()
				owners.add(religion)
				bySite.set(province, owners)
			}
			const seat = holySites.religiousSeat[religion]
			const kind = holySites.headKind[religion]
			if (holySites.forager[religion]) {
				expect(kind).toBe(HOLY_SITES.headKind.none)
				expect(seat).toBe(-1)
			} else if (kind === HOLY_SITES.headKind.spiritual) {
				expect(list).toContain(seat)
				expect(religions.assignment[seat]).toBe(religion)
			} else if (kind === HOLY_SITES.headKind.temporal) {
				const realm = holySites.headRealm[religion]
				expect(nations.seeds[realm]).toBe(seat)
				const held = new Map<number, number>()
				for (let province = 0; province < provinces.count; province++) {
					const nation = nations.assignment[province]
					if (
						religions.assignment[province] === religion &&
						nation >= 0 &&
						(nations.nationColonizer?.[nation] ?? -1) < 0
					)
						held.set(nation, (held.get(nation) ?? 0) + 1)
				}
				expect(Math.max(...held.values())).toBe(held.get(realm))
			} else {
				expect(seat).toBe(-1)
			}
		}
		for (let family = 0; family <= Math.max(...familyOf); family++) {
			const members = Array.from(familyOf.keys()).filter(
				(religion) => familyOf[religion] === family,
			)
			if (members.length < 2) continue
			const founded = new Set(
				world.religionPlacement?.candidates
					.filter((candidate) => candidate.outcome === "founded")
					.map((candidate) => candidate.province),
			)
			const ownSites = (religion: number) =>
				sitesOf({ sites: holySites, religion }).filter(
					(province, slot) =>
						province >= 0 && !holySites.wild[religion * PER + slot],
				)
			const settled = members.filter(
				(religion) =>
					ownSites(religion).length > 0 && !holySites.forager[religion],
			)
			const founderReligion =
				settled.find((religion) => founded.has(religions.seeds[religion])) ??
				settled[0]
			if (founderReligion === undefined) continue
			const core = ownSites(founderReligion).slice(0, 2)
			for (const religion of members.filter(
				(member) => !holySites.forager[member],
			))
				for (const province of core)
					expect(sitesOf({ sites: holySites, religion })).toContain(province)
		}
		const landedSeats = new Set(
			Array.from(holySites.religiousSeat).filter((_, religion) =>
				Boolean(holySites.landed[religion]),
			),
		)
		const governmentType = nations.governmentType as Uint8Array
		const theocracies = Array.from(nations.seeds.keys()).filter(
			(nation) =>
				GOVERNMENT_CATALOG.familyOfIndex(
					governmentType[nations.seeds[nation]],
				) === "theocracy",
		)
		for (const nation of theocracies) {
			expect(landedSeats.has(nations.seeds[nation])).toBe(true)
			expect(nations.nationColonizer?.[nation] ?? -1).toBeLessThan(0)
		}
		expect(theocracies).toHaveLength(theocracyPlacement.matched.length)
		expect(landedSeats.size).toBe(theocracies.length)
		const doctrine = RELIGION_DOCTRINE.of({
			religionTypes: world.religionTypes as Uint8Array,
			religionFamilies: familyOf,
			forager: holySites.forager,
			seed,
		})
		const width = RELIGION_DOCTRINE.groups.length
		let headed = 0
		for (let religion = 0; religion < count; religion++)
			if (doctrine.options[religion * width + HEAD_GROUP] !== 0) headed++
		expect(headed).toBe(Math.round(HEAD_SHARE * count))

		const report = HOLY_SITES_REPORT.holySites({ world })
		mkdirSync("stats/placement", { recursive: true })
		writeFileSync(
			`stats/placement/holy-sites-${seed}-${targetTechLevel}.json`,
			JSON.stringify(report, null, 2),
		)
		expect(report.sitesPerReligion.mean).toBeGreaterThan(0)

		const { religionTenets, farming } = world
		if (!religionTenets || !farming) throw new Error("World has no tenets")
		const tenetEntries = TENET_CATALOG.entries
		const wayOfLife = FARMING_WAY_OF_LIFE.wayOfLife({
			farming,
			graph: provinces,
			year: population.startYear,
			leaderLevel: targetTechLevel,
		})
		const tenetPer = RELIGION_TENETS.perReligion
		expect(religionTenets.tenets.length).toBe(count * tenetPer)
		for (let religion = 0; religion < count; religion++) {
			const keys = Array.from(
				religionTenets.tenets.slice(
					religion * tenetPer,
					(religion + 1) * tenetPer,
				),
			).map((index) => tenetEntries[index].key)
			expect(new Set(keys).size).toBe(tenetPer)
			const owned = Array.from(
				{ length: provinces.count },
				(_, province) => province,
			).filter((province) => religions.assignment[province] === religion)
			let people = 0
			let forage = 0
			let herd = 0
			for (const province of owned) {
				const here = population.population[province]
				if (!(here > 0)) continue
				people += here
				forage += here * wayOfLife.forage[province]
				herd += here * wayOfLife.herd[province]
			}
			const sites = sitesOf({ sites: holySites, religion }).filter(
				(province) => province >= 0,
			)
			const ocean = sites.filter(
				(province) => provinces.waterAccess[province] === 2,
			).length
			if (keys.includes("sacred_hunt"))
				expect(forage).toBeGreaterThan(people / 2)
			if (keys.includes("animal_totems"))
				expect(forage + herd).toBeGreaterThan(people / 2)
			if (keys.includes("sea_worship"))
				expect(ocean).toBeGreaterThanOrEqual(sites.length / 2)
			const target = religionTenets.syncretism[religion]
			expect(keys.includes("syncretism")).toBe(target >= 0)
			if (target >= 0) {
				expect(target).not.toBe(familyOf[religion])
				const borders = owned.some((province) => {
					for (
						let at = provinces.adjOffset[province];
						at < provinces.adjOffset[province + 1];
						at++
					) {
						const other = religions.assignment[provinces.adjList[at]]
						if (other >= 0 && familyOf[other] === target) return true
					}
					return false
				})
				expect(borders).toBe(true)
			}
		}
		const tenetsReport = TENETS_REPORT.tenets({ world })
		writeFileSync(
			`stats/placement/tenets-${seed}-${targetTechLevel}.json`,
			JSON.stringify(tenetsReport, null, 2),
		)
	}, 300_000)
})
