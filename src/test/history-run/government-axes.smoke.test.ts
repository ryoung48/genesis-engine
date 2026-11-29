import { mkdirSync, writeFileSync } from "node:fs"
import { expect, it } from "vitest"
import { SUCCESSION } from "@/model/history/sim/engine/events/succession"
import { STATE } from "@/model/history/sim/engine/state"
import { COLONIAL } from "@/model/history/sim/nations/colonial"
import { GOVERNMENT } from "@/model/history/sim/nations/government"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import { MATH } from "@/model/shared/math/core"
import { GOVERNMENT_AXES } from "@/model/society/government"
import { GOVERNMENT_TABLES } from "@/model/society/government/tables"
import { DISTRICT_FIXTURE } from "@/test/history-run/fixtures/district-tiers"
import { GOVERNMENT_FIXTURES } from "@/test/history-run/fixtures/government"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { GOVERNMENT_COLORS } from "@/ui/genesis/political/government-colors"

const TARGETS = [1.4, 3.15, 4.66, 6.2, 7.8]
const SEEDS = [14963991, 777]

it("uses the revised authority weights across leading tech levels", () => {
	for (const leadingTechLevel of [
		0.5, 2, 2.5, 2.85, 3.15, 3.3, 4, 4.66, 5.9, 6.2, 7.8,
	]) {
		const tribal = GOVERNMENT_TABLES.authorityShares({
			form: "tribal",
			leadingTechLevel,
		})
		expect(tribal.map(({ share }) => share)).toEqual([20, 20, 15, 45])
		const republic = GOVERNMENT_TABLES.authorityShares({
			form: "republic",
			leadingTechLevel,
		})
		expect(
			republic.find(({ column }) => column === "confederate")?.share,
		).toBeLessThanOrEqual(5)
		const theocracy = GOVERNMENT_TABLES.authorityShares({
			form: "theocracy",
			leadingTechLevel,
		})
		expect(theocracy.find(({ column }) => column === "assembly")?.share).toBe(5)
		const colonial = GOVERNMENT_TABLES.authorityShares({
			form: "colonial",
			leadingTechLevel,
		})
		expect(colonial.find(({ column }) => column === "confederate")?.share).toBe(
			5,
		)
	}
})

it("round-trips the axes and routes succession through the existing systems", () => {
	const { governments, encode, decode, key, parse } = GOVERNMENT_AXES
	expect(governments).toHaveLength(80)
	expect(GOVERNMENT_COLORS.size).toBe(80)
	expect(
		new Set(
			[...GOVERNMENT_COLORS.values()].map((rgb) =>
				rgb.map((channel) => Math.round(channel * 255)).join(","),
			),
		).size,
	).toBe(80)
	expect(decode(80)).toBeNull()
	expect(parse("monarchy/unknown/elected")).toBeNull()
	expect(decode(79)).toEqual({
		form: "colonial",
		authority: "confederate",
		succession: "appointment",
	})
	for (const government of governments) {
		const code = encode(government)
		expect(decode(code)).toEqual(government)
		expect(parse(key(code))).toEqual(government)
		const { succession, form } = government
		const system =
			succession === "partition"
				? "single_heir"
				: succession === "elected"
					? "election"
					: succession
		expect(GOVERNMENT_AXES.system(code)).toBe(system)
		expect(GOVERNMENT_AXES.partitions(code)).toBe(succession === "partition")
		expect(GOVERNMENT_AXES.marriageAlliances(code)).toBe(
			system === "single_heir" ||
				(system === "election" && form !== "republic"),
		)
	}
})

it("fills form, authority and succession quotas when every realm is eligible", () => {
	const count = 1200
	const seeds = Int32Array.from({ length: count }, (_, index) => index)
	const quota = (params: { shares: { share: number }[]; total: number }) => {
		expect(
			params.shares.reduce((sum, entry) => sum + entry.share, 0),
		).toBeCloseTo(100)
		return MATH.apportion({
			shares: params.shares.map(({ share }) => share),
			total: params.total,
		})
	}
	for (const leadingTechLevel of TARGETS) {
		const assigned = Array.from(
			GOVERNMENT.assign({
				leadingTechLevel,
				seed: SEEDS[0],
				seeds,
				size: new Int32Array(count).fill(2),
				waterAccess: new Uint8Array(count),
				migrationWave: undefined,
			}),
			(code) => GOVERNMENT_AXES.decode(code),
		)
		const forms = GOVERNMENT_TABLES.formShares({ leadingTechLevel })
		const formQuota = quota({ shares: forms, total: count })
		for (const [i, { column: form }] of forms.entries()) {
			const group = assigned.filter((axes) => axes?.form === form)
			expect(group).toHaveLength(formQuota[i])
			const authorities = GOVERNMENT_TABLES.authorityShares({
				form,
				leadingTechLevel,
			})
			const authorityQuota = quota({ shares: authorities, total: group.length })
			for (const [j, { column: authority }] of authorities.entries()) {
				const subgroup = group.filter((axes) => axes?.authority === authority)
				expect(subgroup).toHaveLength(authorityQuota[j])
				const successions = GOVERNMENT_TABLES.successionShares({
					form,
					authority,
					leadingTechLevel,
				})
				expect(
					successions.map(
						({ column }) =>
							subgroup.filter((axes) => axes?.succession === column).length,
					),
				).toEqual(quota({ shares: successions, total: subgroup.length }))
			}
		}
	}
})

it("falls back to eligible authority and rechecks premodern limits at capital tech", () => {
	const seeds = Int32Array.of(0, 1, 2, 3)
	const governmentType = Uint8Array.of(
		GOVERNMENT_AXES.encode({
			form: "tribal",
			authority: "confederate",
			succession: "partition",
		}),
		GOVERNMENT_FIXTURES.republicElected,
		GOVERNMENT_FIXTURES.theocracyAppointment,
		GOVERNMENT_FIXTURES.republicElected,
	)
	GOVERNMENT.fix({
		nations: {
			seeds,
			size: Int32Array.of(1, 41, 41, 41),
			nationColonizer: new Int32Array(4).fill(-1),
			assignment: seeds,
			governmentType,
		},
		techLevel: Float32Array.of(3, 4.5, 4.5, 5),
		leadingTechLevel: 7.8,
		seed: SEEDS[0],
	})
	expect(GOVERNMENT_AXES.decode(governmentType[0])).toMatchObject({
		form: "tribal",
	})
	expect("confederate").not.toBe(
		GOVERNMENT_AXES.decode(governmentType[0])?.authority,
	)
	expect(GOVERNMENT_AXES.form(governmentType[1])).toBe("republic")
	expect(["autocratic", "confederate"]).toContain(
		GOVERNMENT_AXES.decode(governmentType[1])?.authority,
	)
	expect(GOVERNMENT_AXES.form(governmentType[2])).not.toBe("theocracy")
	expect(governmentType[3]).toBe(GOVERNMENT_FIXTURES.republicElected)
})

it("colonises less advanced realms that share no land border", () => {
	const angles = [2.3, 1.4, 1.1, -1.8, 0.1, 0, 0.15, 0.4]
	const seeds = Int32Array.from(angles, (_, index) => index)
	const size = Int32Array.of(8, 8, 8, 8, 8, 2, 2, 2)
	const waterAccess = new Uint8Array(seeds.length).fill(2)
	const nationColonizer = new Int32Array(seeds.length).fill(-1)
	const techLevel = Float32Array.of(4, 4, 5, 6, 7, 4, 6.5, 4)
	const geography = {
		seeds,
		size,
		assignment: seeds,
		regionProvince: seeds,
		regionAdjOffset: new Int32Array(seeds.length + 1),
		regionAdjList: new Int32Array(0),
		colonialFraction: 1,
		waterAccess,
		techLevel,
		provinceSeeds: seeds,
		r_xyz: Float32Array.from(
			angles.flatMap((angle) => [Math.cos(angle), Math.sin(angle), 0]),
		),
		maxSpreadRad: 0.3,
	}
	COLONIAL.assignColonialRelations({ ...geography, nationColonizer })
	const bordered = new Int32Array(seeds.length).fill(-1)
	COLONIAL.assignColonialRelations({
		...geography,
		regionAdjOffset: Int32Array.of(0, 0, 0, 1, 1, 1, 2, 2, 2),
		regionAdjList: Int32Array.of(5, 2),
		nationColonizer: bordered,
	})
	expect(Array.from(bordered)).toEqual([-1, -1, -1, -1, -1, 3, -1, 2])
	expect(Array.from(nationColonizer)).toEqual([-1, -1, -1, -1, -1, 2, -1, 2])

	const absolute = GOVERNMENT_FIXTURES.monarchySingleHeir
	const governmentType = new Uint8Array(seeds.length).fill(absolute)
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
	})
	expect(
		Array.from(governmentType, (code) => GOVERNMENT_AXES.form(code)),
	).toEqual([
		"monarchy",
		"monarchy",
		"monarchy",
		"monarchy",
		"monarchy",
		"colonial",
		"monarchy",
		"colonial",
	])
})

it("exchanges compatible governments without changing type counts", () => {
	const seeds = Int32Array.of(0, 1, 2, 3, 4, 5, 6, 7)
	const chiefdom = GOVERNMENT_FIXTURES.tribalAutocratic
	const monarchy = GOVERNMENT_FIXTURES.monarchySingleHeir
	const colony = GOVERNMENT_AXES.encode({
		form: "colonial",
		authority: "oligarchic",
		succession: "appointment",
	})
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
	const elected = GOVERNMENT_FIXTURES.republicElected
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
			const first = GOVERNMENT.assign({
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
				const axes = GOVERNMENT_AXES.decode(final[nation])
				if (!axes) throw new Error("Invalid generated government")
				const { form: family, authority } = axes
				const tech = population.techLevel[capital]
				const size = nations.size[nation]
				if (authority === "confederate") expect(size).toBeGreaterThanOrEqual(2)
				if (
					family === "theocracy" ||
					(family === "republic" &&
						(authority === "assembly" || authority === "oligarchic"))
				)
					expect(tech >= 5 || size <= 40).toBe(true)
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
					const type = GOVERNMENT_AXES.key(index)
					const family = GOVERNMENT_AXES.form(index)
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
	mkdirSync("stats/government-axes", { recursive: true })
	writeFileSync(
		"stats/government-axes/distribution.json",
		JSON.stringify(cases, null, 2),
	)
})
