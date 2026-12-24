import { mkdirSync, writeFileSync } from "node:fs"
import { expect, it } from "vitest"
import { SUCCESSION } from "@/model/history/sim/engine/events/succession"
import { STATE } from "@/model/history/sim/engine/state"
import { COLONIAL } from "@/model/history/sim/nations/colonial"
import { GOVERNMENT } from "@/model/history/sim/nations/government"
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
	expect(types).toHaveLength(21)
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
	const seeds = Int32Array.from({ length: count }, (_, index) => index)
	const techLevels = new Set([
		...TARGETS,
		...families.anchors,
		...Object.values(types).flatMap((table) => table.anchors),
	])
	for (const leadingTechLevel of techLevels) {
		const { types: assigned, pending } = GOVERNMENT.assign({
			leadingTechLevel,
			seed: SEEDS[0],
			seeds,
			size: new Int32Array(count).fill(2),
			waterAccess: new Uint8Array(count).fill(2),
			migrationWave: undefined,
		})
		const familyShares = GOVERNMENT_TABLES.familyShares({ leadingTechLevel })
		const familyCounts = MATH.apportion({
			shares: familyShares.map(({ share }) => share),
			total: count,
		})
		const quotas = new Map<GovernmentFamily, number>(
			familyShares.map(({ column }, i) => [column, familyCounts[i]]),
		)
		expect(pending.reduce((sum, flag) => sum + flag, 0)).toBe(
			quotas.get("theocracy"),
		)
		expect(
			assigned.filter(
				(index) => GOVERNMENT_CATALOG.familyOfIndex(index) === "theocracy",
			),
		).toHaveLength(0)
		for (const [family, total] of quotas) {
			if (
				family === "tribal" ||
				family === "monarchy" ||
				family === "theocracy"
			)
				continue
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

it("colonises less advanced realms that share no land border", () => {
	const angles = [2.3, 1.4, 1.1, -1.8, 0.1, 0, 0.15, 0.4]
	const seeds = Int32Array.from(angles, (_, index) => index)
	const size = Int32Array.of(8, 8, 8, 8, 8, 2, 2, 2)
	const waterAccess = new Uint8Array(seeds.length).fill(2)
	const nationColonizer = new Int32Array(seeds.length).fill(-1)
	const techLevel = Float32Array.of(4, 4, 5, 6, 7, 4, 6.5, 4)
	const geography = {
		colonyRoot: new Int32Array(seeds.length).fill(-1),
		seeds,
		size,
		assignment: seeds,
		regionProvince: seeds,
		regionAdjOffset: new Int32Array(seeds.length + 1),
		regionAdjList: new Int32Array(0),
		colonialFraction: 1,
		olderColonyShare: 1,
		formerColonizer: new Int32Array(seeds.length).fill(-1),
		formerFraction: 0,
		olderFormerShare: 0,
		newestLandShare: 0,
		contactYear: new Int32Array(seeds.length),
		arrivalYear: new Int32Array(seeds.length),
		waterAccess,
		techLevel,
		provinceSeeds: seeds,
		r_xyz: Float32Array.from(
			angles.flatMap((angle) => [Math.cos(angle), Math.sin(angle), 0]),
		),
		maxSpreadRad: 0.3,
		governmentType: new Uint8Array(seeds.length).fill(
			GOVERNMENT_CATALOG.indexOf("absolute_monarchy"),
		),
	}
	COLONIAL.assignColonialRelations({ ...geography, nationColonizer })
	const bordered = new Int32Array(seeds.length).fill(-1)
	COLONIAL.assignColonialRelations({
		...geography,
		regionAdjOffset: Int32Array.of(0, 0, 0, 1, 1, 1, 2, 2, 2),
		regionAdjList: Int32Array.of(5, 2),
		nationColonizer: bordered,
	})
	expect(Array.from(bordered)).toEqual([-1, -1, -1, -1, -1, -1, -1, 2])
	expect(Array.from(nationColonizer)).toEqual([-1, -1, -1, -1, -1, 2, -1, 2])

	const firstBorderedColony = new Int32Array(seeds.length).fill(-1)
	COLONIAL.assignColonialRelations({
		...geography,
		regionAdjOffset: Int32Array.of(0, 0, 0, 1, 1, 1, 2, 2, 2),
		regionAdjList: Int32Array.of(5, 2),
		newestLandShare: 2 / 46,
		olderColonyShare: 0.5,
		contactYear: Int32Array.of(0, 0, 0, 0, 0, 100, 0, 0),
		nationColonizer: firstBorderedColony,
	})
	expect(firstBorderedColony[5]).toBe(3)
	expect(firstBorderedColony[7]).not.toBe(2)

	const colonised = (ages: {
		olderColonyShare: number
		contactYear: Int32Array
		arrivalYear: Int32Array
	}) => {
		const result = new Int32Array(seeds.length).fill(-1)
		COLONIAL.assignColonialRelations({
			...geography,
			...ages,
			colonialFraction: 2 / 46,
			newestLandShare: 2 / 46,
			nationColonizer: result,
		})
		return Array.from(result.keys()).filter((nation) => result[nation] >= 0)
	}
	const latest = (nation: number) =>
		Int32Array.from(seeds, (_, index) => (index === nation ? 100 : 0))
	const level = new Int32Array(seeds.length)
	for (const nation of [5, 7]) {
		const byContact = { contactYear: latest(nation), arrivalYear: level }
		expect(colonised({ ...byContact, olderColonyShare: 0 })).toEqual([nation])
		expect(colonised({ ...byContact, olderColonyShare: 1 })).toEqual([
			12 - nation,
		])
		expect(
			colonised({
				contactYear: level,
				arrivalYear: latest(nation),
				olderColonyShare: 0,
			}),
		).toEqual([nation])
	}

	const absolute = GOVERNMENT_CATALOG.indexOf("absolute_monarchy")
	const governmentType = new Uint8Array(seeds.length).fill(absolute)
	const government = {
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
		waterAccess,
	}
	GOVERNMENT.settle(government)
	GOVERNMENT.fix({
		...government,
		colonyRoot: new Int32Array(seeds.length).fill(-1),
	})
	expect(
		Array.from(governmentType, (index) =>
			GOVERNMENT_CATALOG.familyOfIndex(index),
		),
	).toEqual([
		"theocracy",
		"theocracy",
		"monarchy",
		"monarchy",
		"republic",
		"colonial",
		"monarchy",
		"colonial",
	])
})

it("bars tribal realms from colonising and lets them be colonised", () => {
	const seeds = Int32Array.of(0, 1, 2)
	const monarchy = GOVERNMENT_CATALOG.indexOf("absolute_monarchy")
	const chiefdom = GOVERNMENT_CATALOG.indexOf("chiefdom")
	const nationColonizer = new Int32Array(seeds.length).fill(-1)
	COLONIAL.assignColonialRelations({
		seeds,
		size: Int32Array.of(8, 8, 8),
		assignment: seeds,
		regionProvince: seeds,
		regionAdjOffset: new Int32Array(seeds.length + 1),
		regionAdjList: new Int32Array(0),
		colonialFraction: 1,
		olderColonyShare: 1,
		formerColonizer: new Int32Array(seeds.length).fill(-1),
		formerFraction: 0,
		olderFormerShare: 0,
		newestLandShare: 0,
		contactYear: new Int32Array(seeds.length),
		arrivalYear: new Int32Array(seeds.length),
		waterAccess: new Uint8Array(seeds.length).fill(2),
		techLevel: Float32Array.of(5, 3, 7),
		provinceSeeds: seeds,
		r_xyz: Float32Array.from(
			[0, 1, 2].flatMap((angle) => [Math.cos(angle), Math.sin(angle), 0]),
		),
		maxSpreadRad: 0.3,
		nationColonizer,
		colonyRoot: new Int32Array(seeds.length).fill(-1),
		governmentType: Uint8Array.of(monarchy, chiefdom, chiefdom),
	})
	expect(Array.from(nationColonizer)).toEqual([-1, 0, -1])
})

it("keeps the settlers' homes of former colonies that are now independent", () => {
	const seeds = Int32Array.from({ length: 8 }, (_, nation) => nation)
	const size = Int32Array.of(8, 8, 20, 4, 4, 4, 4, 8)
	const absolute = GOVERNMENT_CATALOG.indexOf("absolute_monarchy")
	const governmentType = new Uint8Array(seeds.length).fill(absolute)
	governmentType[6] = GOVERNMENT_CATALOG.indexOf("chiefdom")
	const relations = (shares: {
		colonialFraction: number
		olderFormerShare: number
	}) => {
		const colonyRoot = new Int32Array(seeds.length).fill(-1)
		const nationColonizer = colonyRoot.slice()
		const formerColonizer = colonyRoot.slice()
		COLONIAL.assignColonialRelations({
			seeds,
			size,
			assignment: seeds,
			regionProvince: seeds,
			// Realm 2 borders inland realm 3. Realms 4 and 7 border each other.
			regionAdjOffset: Int32Array.of(0, 0, 0, 1, 2, 3, 3, 3, 4),
			regionAdjList: Int32Array.of(3, 2, 7, 4),
			olderColonyShare: 1,
			formerFraction: 1,
			// Realms 2, 3 and 6 are the newest.
			newestLandShare: 28 / 60,
			contactYear: Int32Array.of(0, 0, 100, 100, 0, 0, 100, 0),
			arrivalYear: new Int32Array(seeds.length),
			waterAccess: Uint8Array.of(2, 2, 2, 0, 2, 2, 2, 2),
			// Realm 2 has overtaken every older realm.
			techLevel: Float32Array.of(7, 6, 7.5, 5, 5, 7, 4, 6.5),
			provinceSeeds: seeds,
			r_xyz: Float32Array.from(
				[0, 0.6, 2, 2.1, 1.1, 3, 2.5, 1.2].flatMap((angle) => [
					Math.cos(angle),
					Math.sin(angle),
					0,
				]),
			),
			maxSpreadRad: 0.3,
			governmentType,
			nationColonizer,
			formerColonizer,
			colonyRoot,
			...shares,
		})
		return { nationColonizer, formerColonizer, colonyRoot }
	}

	const newestOnly = relations({ colonialFraction: 0, olderFormerShare: 0 })
	expect(Array.from(newestOnly.nationColonizer)).toEqual(
		new Array(seeds.length).fill(-1),
	)
	expect(Array.from(newestOnly.formerColonizer)).toEqual([
		-1, -1, 7, 7, -1, -1, -1, -1,
	])
	expect(newestOnly.colonyRoot[3]).toBe(2)

	const government = {
		seeds,
		size,
		assignment: seeds,
		governmentType: governmentType.slice(),
		nationColonizer: newestOnly.nationColonizer,
	}
	GOVERNMENT.fix({
		nations: government,
		colonyRoot: newestOnly.colonyRoot,
		techLevel: new Float32Array(seeds.length).fill(7),
		leadingTechLevel: 7.8,
		seed: SEEDS[0],
		waterAccess: new Uint8Array(seeds.length).fill(2),
	})
	expect(government.governmentType).toEqual(governmentType)

	const older = relations({ colonialFraction: 0, olderFormerShare: 1 })
	expect(older.formerColonizer[2]).toBe(-1)
	for (const colonizer of older.formerColonizer)
		if (colonizer >= 0) expect(older.formerColonizer[colonizer]).toBe(-1)
	expect(older.formerColonizer.some((colonizer) => colonizer >= 0)).toBe(true)

	const both = relations({ colonialFraction: 0.05, olderFormerShare: 1 })
	expect(both.nationColonizer.some((colonizer) => colonizer >= 0)).toBe(true)
	for (const [nation, colonizer] of both.nationColonizer.entries()) {
		if (colonizer < 0) continue
		expect(both.formerColonizer[nation]).toBe(-1)
		expect(both.formerColonizer[colonizer]).toBe(-1)
	}
})

it("extends colonies inland under the same overlord and government", () => {
	const seeds = Int32Array.of(0, 1, 2, 3, 4)
	const size = Int32Array.of(8, 1, 1, 1, 1)
	const waterAccess = Uint8Array.of(2, 2, 0, 0, 0)
	const techLevel = Float32Array.of(7, 5, 5, 5, 5)
	const nationColonizer = new Int32Array(seeds.length).fill(-1)
	const colonyRoot = new Int32Array(seeds.length).fill(-1)
	COLONIAL.assignColonialRelations({
		seeds,
		size,
		assignment: seeds,
		regionProvince: seeds,
		regionAdjOffset: Int32Array.of(0, 0, 1, 3, 4, 4),
		regionAdjList: Int32Array.of(2, 1, 3, 2),
		colonialFraction: 1,
		olderColonyShare: 1,
		formerColonizer: new Int32Array(seeds.length).fill(-1),
		formerFraction: 0,
		olderFormerShare: 0,
		newestLandShare: 0,
		contactYear: new Int32Array(seeds.length),
		arrivalYear: new Int32Array(seeds.length),
		waterAccess,
		techLevel,
		provinceSeeds: seeds,
		r_xyz: Float32Array.from(
			[0, 1, 1.1, 1.2, 1.3].flatMap((angle) => [
				Math.cos(angle),
				Math.sin(angle),
				0,
			]),
		),
		maxSpreadRad: 0.3,
		nationColonizer,
		colonyRoot,
		governmentType: new Uint8Array(seeds.length).fill(
			GOVERNMENT_CATALOG.indexOf("absolute_monarchy"),
		),
	})
	expect(Array.from(nationColonizer)).toEqual([-1, 0, 0, 0, -1])
	expect(Array.from(colonyRoot)).toEqual([-1, -1, 1, 1, -1])

	const governmentType = new Uint8Array(seeds.length).fill(
		GOVERNMENT_CATALOG.indexOf("absolute_monarchy"),
	)
	GOVERNMENT.fix({
		nations: {
			seeds,
			size,
			assignment: seeds,
			governmentType,
			nationColonizer,
		},
		colonyRoot,
		techLevel,
		leadingTechLevel: 4.66,
		seed: SEEDS[0],
		waterAccess,
	})
	expect(GOVERNMENT_CATALOG.familyOfIndex(governmentType[1])).toBe("colonial")
	expect([governmentType[2], governmentType[3]]).toEqual([
		governmentType[1],
		governmentType[1],
	])
})

it("exchanges compatible governments without changing type counts", () => {
	const seeds = Int32Array.of(0, 1, 2, 3, 4, 5)
	const chiefdom = GOVERNMENT_CATALOG.indexOf("chiefdom")
	const monarchy = GOVERNMENT_CATALOG.indexOf("elective_monarchy")
	const governmentType = Uint8Array.of(
		monarchy,
		chiefdom,
		monarchy,
		chiefdom,
		monarchy,
		chiefdom,
	)
	GOVERNMENT.settle({
		nations: {
			seeds,
			size: new Int32Array(seeds.length).fill(1),
			assignment: seeds,
			governmentType,
			nationColonizer: new Int32Array(seeds.length).fill(-1),
		},
		techLevel: Float32Array.of(1, 4, 1, 3, 2, 4),
		leadingTechLevel: 4.66,
		seed: SEEDS[0],
		waterAccess: new Uint8Array(seeds.length).fill(2),
	})
	expect(Array.from(governmentType)).toEqual([
		chiefdom,
		monarchy,
		chiefdom,
		chiefdom,
		monarchy,
		monarchy,
	])
})

it("rerolls governments below their subtype minimum using the capital's tech level", () => {
	const constitutional = GOVERNMENT_CATALOG.indexOf("constitutional_monarchy")
	const parliamentary = GOVERNMENT_CATALOG.indexOf("parliamentary_republic")
	const company = GOVERNMENT_CATALOG.indexOf("chartered_company")
	const governmentType = Uint8Array.of(
		constitutional,
		constitutional,
		parliamentary,
		parliamentary,
		company,
		company,
		constitutional,
	)
	const government = {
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
		waterAccess: new Uint8Array(7).fill(2),
	}
	GOVERNMENT.settle(government)
	governmentType.fill(company, 4, 6)
	GOVERNMENT.fix({ ...government, colonyRoot: new Int32Array(6).fill(-1) })
	expect(governmentType[0]).not.toBe(constitutional)
	expect(
		GOVERNMENT_TABLES.minimumCapitalTechLevel[
			GOVERNMENT_CATALOG.types[governmentType[0]]
		],
	).toBeLessThanOrEqual(3.5)
	expect(governmentType[1]).toBe(constitutional)
	expect(governmentType[2]).not.toBe(parliamentary)
	expect(
		GOVERNMENT_TABLES.minimumCapitalTechLevel[
			GOVERNMENT_CATALOG.types[governmentType[2]]
		],
	).toBeLessThanOrEqual(4)
	expect(governmentType[3]).toBe(parliamentary)
	expect(governmentType[4]).toBe(company)
	expect(governmentType[5]).toBe(company)
	expect(governmentType[6]).toBe(governmentType[0])
})

it("makes tribal realms above 125 provinces federations", () => {
	const seeds = Int32Array.of(0, 1, 2)
	const tribal = GOVERNMENT_CATALOG.indexOf("tribal_monarchy")
	const monarchy = GOVERNMENT_CATALOG.indexOf("elective_monarchy")
	const governmentType = Uint8Array.of(tribal, tribal, monarchy)
	GOVERNMENT.settle({
		nations: {
			seeds,
			size: Int32Array.of(125, 126, 126),
			assignment: seeds,
			governmentType,
			nationColonizer: new Int32Array(3).fill(-1),
		},
		techLevel: Float32Array.of(2, 2, 2),
		leadingTechLevel: 4.66,
		seed: SEEDS[0],
		waterAccess: new Uint8Array(3),
	})
	expect(Array.from(governmentType)).toEqual([
		tribal,
		GOVERNMENT_CATALOG.indexOf("tribal_federation"),
		monarchy,
	])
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
			const { nations, population, waterAccess } =
				GENERATE_WORLD.generateGenesisWorld({
					params: {
						...DEFAULT_WORLD_PARAMS,
						seed,
						numPoints: 30000,
						targetTechLevel,
						tideLock: null,
					},
				})
			if (!nations || !population || !waterAccess)
				throw new Error("Missing generated society")
			expect(nations.count).toBeGreaterThan(0)
			const { types: first } = GOVERNMENT.assign({
				leadingTechLevel: targetTechLevel,
				seed,
				seeds: nations.seeds,
				size: nations.size,
				waterAccess,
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
				if (family === "tribal" && nations.size[nation] > 125)
					expect(type).toBe("tribal_federation")
				if (nations.nationColonizer[nation] < 0)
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
