import { describe, expect, it } from "vitest"
import { GOVERNMENT } from "@/model/history/sim/nations/government"
import type { PlaceTheocraciesParams } from "@/model/history/sim/nations/government/types"
import { HOLY_SITES } from "@/model/history/sim/religion/holy-sites"
import type { HolySites } from "@/model/history/sim/religion/holy-sites/types"
import { MATH } from "@/model/shared/math/core"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { GOVERNMENT_TABLES } from "@/model/society/government/tables"
import type { GovernmentType } from "@/model/society/types"

const TOP_TECH = 7.8
const SECULAR: GovernmentType = "feudal_monarchy"
const THEOCRACY_FAMILY = "theocracy"

interface RealmSpec {
	size: number
	type: GovernmentType
	pending?: boolean
	colony?: boolean
}

function build(specs: RealmSpec[]): PlaceTheocraciesParams {
	const count = specs.length
	return {
		nations: {
			seeds: Int32Array.from({ length: count }, (_, nation) => nation),
			size: Int32Array.from(specs, (spec) => spec.size),
			nationColonizer: Int32Array.from(specs, (spec) => (spec.colony ? 0 : -1)),
			governmentType: Uint8Array.from(specs, (spec) =>
				GOVERNMENT_CATALOG.indexOf(spec.type),
			),
			assignment: Int32Array.from({ length: count }, (_, nation) => nation),
			pendingTheocracy: Uint8Array.from(specs, (spec) =>
				spec.pending ? 1 : 0,
			),
		},
		techLevel: new Float32Array(count).fill(TOP_TECH),
		waterAccess: new Uint8Array(count),
		leadingTechLevel: TOP_TECH,
		seatProvinces: [],
	}
}

function types(inputs: PlaceTheocraciesParams): GovernmentType[] {
	return Array.from(
		inputs.nations.governmentType,
		(index) => GOVERNMENT_CATALOG.types[index],
	)
}

function isTheocracy(type: GovernmentType): boolean {
	return GOVERNMENT_CATALOG.entries[type].family === THEOCRACY_FAMILY
}

describe("deferred theocracy placement", () => {
	it("gives the theocracy quota a provisional monarchy type and a pending flag", () => {
		const count = 600
		for (const leadingTechLevel of [3.15, 5.64, TOP_TECH]) {
			const { types: assigned, pending } = GOVERNMENT.assign({
				leadingTechLevel,
				seed: 7,
				seeds: Int32Array.from({ length: count }, (_, index) => index),
				size: new Int32Array(count).fill(3),
				waterAccess: new Uint8Array(count).fill(2),
				migrationWave: undefined,
			})
			const shares = GOVERNMENT_TABLES.familyShares({ leadingTechLevel })
			const quota = MATH.apportion({
				shares: shares.map(({ share }) => share),
				total: count,
			})[shares.findIndex(({ column }) => column === THEOCRACY_FAMILY)]
			expect(pending.reduce((sum, flag) => sum + flag, 0)).toBe(quota)
			expect(
				assigned.filter(
					(index) => GOVERNMENT_CATALOG.familyOfIndex(index) === "theocracy",
				),
			).toHaveLength(0)
			for (const [nation, flag] of pending.entries())
				if (flag)
					expect(GOVERNMENT_CATALOG.familyOfIndex(assigned[nation])).toBe(
						"monarchy",
					)
		}
	})

	it("swaps the target's old type onto the pending realm and clears its flag", () => {
		const inputs = build([
			{ size: 5, type: "dynastic_signoria" },
			{ size: 8, type: SECULAR, pending: true },
			{ size: 3, type: SECULAR },
		])
		const result = GOVERNMENT.placeTheocracies({
			...inputs,
			seatProvinces: [0],
		})
		const after = types(inputs)
		expect(isTheocracy(after[0])).toBe(true)
		expect(after.slice(1)).toEqual(["dynastic_signoria", SECULAR])
		expect(Array.from(inputs.nations.pendingTheocracy)).toEqual([0, 0, 0])
		expect(Array.from(result.matched)).toEqual([0])
	})

	it("puts theocracy only on capitals of the given seats", () => {
		const inputs = build([
			{ size: 5, type: SECULAR },
			{ size: 5, type: SECULAR },
			{ size: 8, type: SECULAR, pending: true },
			{ size: 9, type: SECULAR, pending: true },
		])
		GOVERNMENT.placeTheocracies({ ...inputs, seatProvinces: [1] })
		const after = types(inputs)
		expect(after.map(isTheocracy)).toEqual([false, true, false, false])
		expect(Array.from(inputs.nations.pendingTheocracy)).toEqual([0, 0, 0, 1])
	})

	it("skips a target larger than every pending realm and leaves pending realms secular", () => {
		const inputs = build([
			{ size: 20, type: SECULAR },
			{ size: 8, type: SECULAR, pending: true },
		])
		const result = GOVERNMENT.placeTheocracies({
			...inputs,
			seatProvinces: [0],
		})
		expect(types(inputs).some(isTheocracy)).toBe(false)
		expect(Array.from(result.skipped)).toEqual([0])
		expect(Array.from(result.unmatched)).toEqual([1])
		expect(Array.from(inputs.nations.pendingTheocracy)).toEqual([0, 1])
	})

	it("pairs each target with the closest-sized pending realm, the smaller on ties", () => {
		const inputs = build([
			{ size: 5, type: SECULAR },
			{ size: 8, type: SECULAR, pending: true },
			{ size: 6, type: SECULAR, pending: true },
			{ size: 12, type: SECULAR, pending: true },
			{ size: 4, type: SECULAR, pending: true },
		])
		GOVERNMENT.placeTheocracies({ ...inputs, seatProvinces: [0] })
		expect(Array.from(inputs.nations.pendingTheocracy)).toEqual([0, 1, 1, 1, 0])
	})

	it("lets a target up to the largest pending realm pair with a smaller pending realm", () => {
		const inputs = build([
			{ size: 10, type: SECULAR },
			{ size: 3, type: SECULAR, pending: true },
			{ size: 10, type: SECULAR, pending: true },
			{ size: 2, type: SECULAR },
		])
		const result = GOVERNMENT.placeTheocracies({
			...inputs,
			seatProvinces: [0, 3],
		})
		expect(types(inputs).map(isTheocracy)).toEqual([true, false, false, true])
		expect(Array.from(result.skipped)).toEqual([])
	})

	it("treats a pending target as theocracy without a swap", () => {
		const inputs = build([
			{ size: 5, type: SECULAR, pending: true },
			{ size: 3, type: SECULAR, pending: true },
		])
		const result = GOVERNMENT.placeTheocracies({
			...inputs,
			seatProvinces: [0],
		})
		expect(isTheocracy(types(inputs)[0])).toBe(true)
		expect(types(inputs)[1]).toBe(SECULAR)
		expect(Array.from(inputs.nations.pendingTheocracy)).toEqual([0, 1])
		expect(Array.from(result.matched)).toEqual([0])
	})

	it("never pairs a target with a pending realm that is itself becoming a theocracy", () => {
		const inputs = build([
			{ size: 5, type: SECULAR, pending: true },
			{ size: 3, type: SECULAR },
		])
		const result = GOVERNMENT.placeTheocracies({
			...inputs,
			seatProvinces: [1, 0],
		})
		const after = types(inputs)
		expect(after.map(isTheocracy)).toEqual([true, false])
		expect(Array.from(result.skipped)).toEqual([1])
	})

	it("never targets a colony and drops a colony's pending flag", () => {
		const inputs = build([
			{ size: 5, type: SECULAR, colony: true },
			{ size: 8, type: SECULAR, pending: true, colony: true },
			{ size: 9, type: SECULAR, pending: true },
		])
		const result = GOVERNMENT.placeTheocracies({
			...inputs,
			seatProvinces: [0],
		})
		expect(types(inputs).some(isTheocracy)).toBe(false)
		expect(result.matched).toHaveLength(0)
		expect(Array.from(inputs.nations.pendingTheocracy)).toEqual([0, 0, 1])
	})

	it("places min(pending, matched targets) theocracies and splits the types by table", () => {
		const specs: RealmSpec[] = [
			...Array.from({ length: 30 }, () => ({ size: 5, type: SECULAR })),
			...Array.from({ length: 20 }, () => ({
				size: 8,
				type: SECULAR,
				pending: true,
			})),
		]
		const inputs = build(specs)
		const result = GOVERNMENT.placeTheocracies({
			...inputs,
			seatProvinces: Array.from({ length: 30 }, (_, nation) => nation),
		})
		expect(result.matched).toHaveLength(20)
		expect(result.skipped).toHaveLength(10)
		const after = types(inputs)
		expect(after.filter(isTheocracy)).toHaveLength(20)
		const shares = GOVERNMENT_TABLES.typeShares({
			family: THEOCRACY_FAMILY,
			leadingTechLevel: TOP_TECH,
		})
		const expected = MATH.apportion({
			shares: shares.map(({ share }) => share),
			total: 20,
		})
		expect(
			shares.map(
				({ column }) => after.filter((type) => type === column).length,
			),
		).toEqual(expected)
	})
})

describe("landed spiritual seats", () => {
	it("marks a spiritual head landed only when its seat is a theocracy capital", () => {
		const inputs = build([
			{ size: 5, type: "monastic_state" },
			{ size: 5, type: SECULAR },
			{ size: 5, type: "monastic_state" },
			{ size: 5, type: SECULAR },
		])
		const holySites = {
			headKind: Uint8Array.of(
				HOLY_SITES.headKind.spiritual,
				HOLY_SITES.headKind.spiritual,
				HOLY_SITES.headKind.temporal,
				HOLY_SITES.headKind.none,
			),
			religiousSeat: Int32Array.of(0, 1, 2, -1),
		} as HolySites
		expect(
			Array.from(HOLY_SITES.landed({ holySites, nations: inputs.nations })),
		).toEqual([1, 0, 0, 0])
	})
})
