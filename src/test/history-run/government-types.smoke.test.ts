import { mkdirSync, writeFileSync } from "node:fs"
import { expect, it } from "vitest"
import { SUCCESSION } from "@/model/history/sim/engine/events/succession"
import { STATE } from "@/model/history/sim/engine/state"
import { COLONIAL } from "@/model/history/sim/nations/colonial"
import { GOVERNMENT } from "@/model/history/sim/nations/government"
import { PLACEMENT } from "@/model/history/sim/nations/placement"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import { MATH } from "@/model/shared/math/core"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { GOVERNMENT_TABLES } from "@/model/society/government/tables"
import type { ShareTable } from "@/model/society/government/tables/types"
import type { GovernmentFamily } from "@/model/society/types"
import { DISTRICT_FIXTURE } from "@/test/history-run/fixtures/district-tiers"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const TARGETS = [1.4, 3.15, 4.66, 6.2, 7.8]
const SEEDS = [14963991, 777]

it("gives each catalog type one description and its listed succession rules", () => {
	const { types, entries } = GOVERNMENT_CATALOG
	expect(types).toHaveLength(29)
	expect(new Set(types)).toHaveProperty("size", types.length)
	expect(new Set(types.map((type) => entries[type].line))).toHaveProperty(
		"size",
		types.length,
	)
	for (const [index, type] of types.entries()) {
		const row = entries[type]
		expect(row.line.length).toBeGreaterThan(0)
		expect(GOVERNMENT_CATALOG.indexOf(type)).toBe(index)
		expect(GOVERNMENT_CATALOG.systemOfIndex(index)).toBe(row.system)
		expect(GOVERNMENT_CATALOG.partitionsOfIndex(index)).toBe(row.partitions)
		expect(GOVERNMENT_CATALOG.marriageAlliancesOfIndex(index)).toBe(
			row.system === "single_heir" ||
				(row.system === "election" && row.family !== "republic"),
		)
	}
})

it("fills the apportioned family and type quotas when every realm is eligible", () => {
	const { families, types } = GOVERNMENT_TABLES
	const tables: ShareTable<string>[] = [families, ...Object.values(types)]
	for (const table of tables) {
		for (const row of table.rows) {
			expect(row).toHaveLength(table.columns.length)
			expect(row.reduce((sum, share) => sum + share, 0)).toBe(100)
		}
	}
	const count = 1200
	const colonyCount = 100
	const seeds = Int32Array.from({ length: count }, (_, index) => index)
	const nationColonizer = new Int32Array(count).fill(-1)
	nationColonizer.fill(count - 1, 0, colonyCount)
	const techLevels = new Set([
		...TARGETS,
		...families.anchors,
		...Object.values(types).flatMap((table) => table.anchors),
	])
	for (const leadingTechLevel of techLevels) {
		const assigned = GOVERNMENT.assign({
			leadingTechLevel,
			seed: SEEDS[0],
			seeds,
			size: new Int32Array(count).fill(2),
			habitability: new Float32Array(count).fill(1),
			waterAccess: new Uint8Array(count).fill(2),
			nationColonizer,
			migrationWave: undefined,
		})
		const familyShares = GOVERNMENT_TABLES.familyShares({ leadingTechLevel })
		const familyCounts = MATH.apportion({
			shares: familyShares.map(({ share }) => share),
			total: count - colonyCount,
		})
		// The synthetic colonizer needs a non-tribal seat even at the all-tribal anchor.
		if (familyCounts[0] === count - colonyCount) {
			familyCounts[0]--
			familyCounts[1]++
		}
		const quotas = new Map<GovernmentFamily, number>(
			familyShares.map(({ column }, i) => [column, familyCounts[i]]),
		)
		quotas.set("colonial", colonyCount)
		for (const [family, total] of quotas) {
			const shares = GOVERNMENT_TABLES.typeShares({ family, leadingTechLevel })
			const expected = MATH.apportion({
				shares: shares.map(({ share }) => share),
				total,
			})
			const actual = shares.map(
				({ column }) =>
					assigned.filter((index) => GOVERNMENT_CATALOG.types[index] === column)
						.length,
			)
			expect(actual, `TL ${leadingTechLevel}, ${family}`).toEqual(expected)
		}
	}
})

it("combines the imperial and absolute monarchy shares at every anchor", () => {
	const { columns, rows } = GOVERNMENT_TABLES.types.monarchy
	const absolute = columns.indexOf("absolute_monarchy")
	expect(rows.map((row) => row[absolute])).toEqual([
		60, 70, 61, 32, 18, 14, 24, 45, 45, 27, 27, 9,
	])
})

it("replaces colonial overlords whose capitals are tied or behind", () => {
	const angles = [2.3, 1.4, 1.1, -1.8, 0.1, 0, 0.15, 0.4]
	const seeds = Int32Array.from(angles, (_, index) => index)
	const size = Int32Array.of(8, 8, 8, 8, 8, 2, 2, 2)
	const waterAccess = new Uint8Array(seeds.length).fill(2)
	const nationColonizer = Int32Array.of(-1, -1, -1, -1, -1, 0, 3, 3)
	const techLevel = Float32Array.of(4, 4, 5, 6, 7, 4, 6.5, 4)
	COLONIAL.fixColonialRelations({
		seeds,
		size,
		waterAccess,
		nationColonizer,
		techLevel,
		provinceSeeds: seeds,
		r_xyz: Float32Array.from(
			angles.flatMap((angle) => [Math.cos(angle), Math.sin(angle), 0]),
		),
		maxSpreadRad: 0.3,
	})
	expect(Array.from(nationColonizer)).toEqual([-1, -1, -1, -1, -1, 2, -1, 3])

	const absolute = GOVERNMENT_CATALOG.indexOf("absolute_monarchy")
	const crownColony = GOVERNMENT_CATALOG.indexOf("crown_colony")
	const governmentType = Uint8Array.of(
		absolute,
		absolute,
		absolute,
		absolute,
		absolute,
		crownColony,
		crownColony,
		crownColony,
	)
	GOVERNMENT.fix({
		nations: {
			seeds,
			size,
			assignment: seeds,
			governmentType,
			nationColonizer,
		},
		techLevel,
		leadingTechLevel: 7.8,
		seed: SEEDS[0],
		habitability: new Float32Array(seeds.length).fill(1),
		waterAccess,
	})
	expect(governmentType[5]).toBe(crownColony)
	expect(GOVERNMENT_CATALOG.familyOfIndex(governmentType[6])).not.toBe(
		"colonial",
	)
	expect(governmentType[7]).toBe(crownColony)
})

it("exchanges compatible governments without changing type counts", () => {
	const seeds = Int32Array.of(0, 1, 2, 3, 4, 5, 6, 7)
	const chiefdom = GOVERNMENT_CATALOG.indexOf("chiefdom")
	const monarchy = GOVERNMENT_CATALOG.indexOf("absolute_monarchy")
	const colony = GOVERNMENT_CATALOG.indexOf("crown_colony")
	const governmentType = Uint8Array.of(
		monarchy,
		chiefdom,
		monarchy,
		chiefdom,
		monarchy,
		chiefdom,
		colony,
		monarchy,
	)
	const nationColonizer = Int32Array.of(-1, -1, -1, -1, -1, -1, 7, -1)
	GOVERNMENT.fix({
		nations: {
			seeds,
			size: new Int32Array(seeds.length).fill(1),
			assignment: seeds,
			governmentType,
			nationColonizer,
		},
		techLevel: Float32Array.of(1, 4, 1, 3, 2, 4, 0.5, 0.5),
		leadingTechLevel: 4.66,
		seed: SEEDS[0],
		habitability: new Float32Array(seeds.length).fill(1),
		waterAccess: new Uint8Array(seeds.length).fill(2),
	})
	expect(Array.from(governmentType)).toEqual([
		chiefdom,
		monarchy,
		chiefdom,
		chiefdom,
		monarchy,
		monarchy,
		colony,
		monarchy,
	])
})

it("rerolls governments below their subtype minimum using the capital's tech level", () => {
	const constitutional = GOVERNMENT_CATALOG.indexOf("constitutional_monarchy")
	const parliamentary = GOVERNMENT_CATALOG.indexOf("parliamentary_republic")
	const company = GOVERNMENT_CATALOG.indexOf("trading_company")
	const governmentType = Uint8Array.of(
		constitutional,
		constitutional,
		parliamentary,
		parliamentary,
		company,
		company,
		constitutional,
	)
	GOVERNMENT.fix({
		nations: {
			seeds: Int32Array.of(0, 1, 2, 3, 4, 5),
			size: Int32Array.of(2, 1, 1, 1, 1, 1),
			assignment: Int32Array.of(0, 1, 2, 3, 4, 5, 0),
			governmentType,
			nationColonizer: Int32Array.of(-1, -1, -1, -1, 0, 0),
		},
		techLevel: Float32Array.of(3.5, 4.66, 4, 5.64, 1, 4.66, 7.8),
		leadingTechLevel: 7.8,
		seed: SEEDS[0],
		habitability: new Float32Array(7).fill(1),
		waterAccess: new Uint8Array(7).fill(2),
	})
	expect(governmentType[0]).not.toBe(constitutional)
	expect(GOVERNMENT_CATALOG.familyOfIndex(governmentType[0])).toBe("monarchy")
	expect(governmentType[1]).toBe(constitutional)
	expect(governmentType[2]).not.toBe(parliamentary)
	expect(GOVERNMENT_CATALOG.familyOfIndex(governmentType[2])).toBe("republic")
	expect(governmentType[3]).toBe(parliamentary)
	expect(governmentType[4]).toBe(GOVERNMENT_CATALOG.indexOf("crown_colony"))
	expect(governmentType[5]).toBe(company)
	expect(governmentType[6]).toBe(governmentType[0])
})

it("keeps government through succession and inherits it on release", () => {
	const fixture = DISTRICT_FIXTURE.create({
		count: 3,
		root: 0,
		titles: [],
		edges: [
			[0, 1],
			[0, 2],
		],
	})
	const { state, rng } = fixture
	state.events.length = 0
	state.militaryReady = false
	const elected = GOVERNMENT_CATALOG.indexOf("oligarchic_republic")
	state.governmentType[0] = elected
	DISTRICT_FIXTURE.ruler({
		fixture,
		p: 0,
		dynasty: -1,
		age: "elected",
		claim: 2,
	})
	STATE.releaseProvince({ state, p: 1, rng })
	expect(state.governmentType[1]).toBe(elected)
	for (let election = 0; election < 5; election++) {
		for (const realm of [0, 1])
			SUCCESSION.runSuccession({
				state,
				realm,
				leaderIdx: state.leaderRuntime.idx[realm],
				rng,
			})
		SUCCESSION.runYear({ state, rng })
	}
	expect(
		state.events.filter(({ tag }) => tag === "succession").length,
	).toBeGreaterThan(0)
	expect(state.governmentType[0]).toBe(elected)
	expect(state.governmentType[1]).toBe(elected)
	expect(
		state.events
			.filter(({ tag }) => tag === "government change")
			.map(({ data }) => data.cause),
	).toEqual(["inherited"])
})

it("enforces the capital tech bounds across generated worlds", () => {
	const cases = []
	for (const seed of SEEDS) {
		for (const targetTechLevel of TARGETS) {
			const { mesh, nations, population, provinces, waterAccess } =
				GENERATE_WORLD.generateGenesisWorld({
					params: {
						...DEFAULT_WORLD_PARAMS,
						seed,
						numPoints: 30000,
						targetTechLevel,
						tideLock: null,
					},
				})
			if (!nations || !population || !provinces || !waterAccess)
				throw new Error("Missing generated society")
			expect(nations.count).toBeGreaterThan(0)
			const initialColonizer = new Int32Array(nations.count).fill(-1)
			COLONIAL.assignColonialRelations({
				nationColonizer: initialColonizer,
				assignment: nations.assignment,
				seeds: nations.seeds,
				size: nations.size,
				colonialFraction: GOVERNMENT_TABLES.colonialFraction({
					leadingTechLevel: targetTechLevel,
				}),
				waterAccess,
				provinceSeeds: provinces.seeds,
				r_xyz: mesh.r_xyz,
				maxSpreadRad: PLACEMENT.maxSpreadRad(
					DEFAULT_WORLD_PARAMS.planetRadiusKm,
				),
			})
			const first = GOVERNMENT.assign({
				leadingTechLevel: targetTechLevel,
				seed,
				seeds: nations.seeds,
				size: nations.size,
				habitability: population.habitability,
				waterAccess,
				nationColonizer: initialColonizer,
				migrationWave: population.migrationWave,
			})
			const final = Uint8Array.from(
				nations.seeds,
				(capital) => nations.governmentType[capital],
			)
			const colonizers = new Set(nations.nationColonizer)
			for (const [nation, capital] of nations.seeds.entries()) {
				const type = GOVERNMENT_CATALOG.types[final[nation]]
				expect(type).toBeDefined()
				const family = GOVERNMENT_CATALOG.entries[type].family
				const tech = population.techLevel[capital]
				expect(tech).toBeGreaterThanOrEqual(
					Math.fround(GOVERNMENT_TABLES.minimumCapitalTechLevel[type]),
				)
				if (family === "republic" || family === "theocracy")
					expect(tech >= 5 || nations.size[nation] <= 40).toBe(true)
				const overlord = nations.nationColonizer[nation]
				if (overlord >= 0) {
					expect(family).toBe("colonial")
					expect(population.techLevel[nations.seeds[overlord]]).toBeGreaterThan(
						tech,
					)
				} else if (colonizers.has(nation) || tech >= 4)
					expect(family).not.toBe("tribal")
				else if (tech < 1.33) expect(family).toBe("tribal")
			}
			const summarize = (assigned: Uint8Array) => {
				const typeCounts: Record<string, number> = {}
				const familyCounts: Record<string, number> = {}
				let colonialProvinces = 0
				for (const [nation, index] of assigned.entries()) {
					const type = GOVERNMENT_CATALOG.types[index]
					const family = GOVERNMENT_CATALOG.entries[type].family
					typeCounts[type] = (typeCounts[type] ?? 0) + 1
					familyCounts[family] = (familyCounts[family] ?? 0) + 1
					if (family === "colonial") colonialProvinces += nations.size[nation]
				}
				return {
					typeCounts,
					familyCounts,
					colonialProvinces,
					colonialLandShare:
						colonialProvinces /
						nations.size.reduce((sum, size) => sum + size, 0),
				}
			}
			cases.push({
				seed,
				targetTechLevel,
				realms: nations.count,
				first: summarize(first),
				final: summarize(final),
			})
		}
	}
	mkdirSync("stats/government-types", { recursive: true })
	writeFileSync(
		"stats/government-types/distribution.json",
		JSON.stringify(cases, null, 2),
	)
})
