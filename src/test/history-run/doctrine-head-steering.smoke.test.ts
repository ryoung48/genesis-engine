import { describe, expect, it } from "vitest"
import { RELIGION_DOCTRINE } from "@/model/people/doctrine"

const HEAD_SHARE = 0.22
const TYPE_COUNT = 5
const HEAD = RELIGION_DOCTRINE.groups.findIndex(
	(group) => group.name === "head_of_faith",
)
const CLERGY = RELIGION_DOCTRINE.groups.findIndex(
	(group) => group.name === "theocracy",
)
const WIDTH = RELIGION_DOCTRINE.groups.length
const LAY_CLERGY = 1
const TEMPORAL = 2

function synthetic(count: number) {
	return {
		religionTypes: Uint8Array.from(
			{ length: count },
			(_, religion) => (religion * 7 + (religion >> 2)) % TYPE_COUNT,
		),
		religionFamilies: Int32Array.from({ length: count }, (_, religion) =>
			Math.floor(religion / 2),
		),
		forager: new Uint8Array(count),
	}
}

function headWeight(type: number): number {
	const [, spiritual, temporal] = RELIGION_DOCTRINE.probabilities({
		group: HEAD,
		type,
	})
	return spiritual + temporal
}

describe("head of faith steering", () => {
	it.each([
		1, 3, 7, 40, 101, 400,
	])("gives exactly round(0.22 n) of %i religions a head", (count) => {
		for (const seed of [1, 9, 12345]) {
			const doctrine = RELIGION_DOCTRINE.of({
				...synthetic(count),
				seed,
			})
			let headed = 0
			for (let religion = 0; religion < count; religion++)
				if (doctrine.options[religion * WIDTH + HEAD] !== 0) headed++
			expect(headed).toBe(Math.round(HEAD_SHARE * count))
		}
	})

	it("is deterministic for a seed", () => {
		const inputs = synthetic(120)
		const first = RELIGION_DOCTRINE.assign({ ...inputs, seed: 4 })
		const second = RELIGION_DOCTRINE.assign({ ...inputs, seed: 4 })
		expect(Array.from(second.options)).toEqual(Array.from(first.options))
	})

	it("never takes a head from a religion with a higher head weight to keep one for a lower", () => {
		for (const seed of [2, 77, 4096]) {
			const inputs = synthetic(300)
			const doctrine = RELIGION_DOCTRINE.assign({ ...inputs, seed })
			const headed = (religion: number) =>
				doctrine.options[religion * WIDTH + HEAD] !== 0
			for (let a = 0; a < 300; a++)
				for (let b = 0; b < 300; b++)
					if (
						headWeight(inputs.religionTypes[a]) >
							headWeight(inputs.religionTypes[b]) &&
						headed(b)
					)
						expect(headed(a)).toBe(true)
		}
	})

	it("gives forager religions no monasticism and leaves the others as drawn", () => {
		const monasticism = RELIGION_DOCTRINE.groups.findIndex(
			({ name }) => name === "monasticism",
		)
		const absent =
			RELIGION_DOCTRINE.groups[monasticism].options.indexOf("absent")
		for (const seed of [6, 21]) {
			const inputs = synthetic(200)
			const forager = Uint8Array.from(inputs.forager.keys(), (religion) =>
				Number(religion % 3 === 0),
			)
			const plain = RELIGION_DOCTRINE.assign({ ...inputs, seed })
			const doctrine = RELIGION_DOCTRINE.assign({ ...inputs, forager, seed })
			let drawnOther = 0
			for (let religion = 0; religion < 200; religion++) {
				const at = religion * WIDTH + monasticism
				if (forager[religion]) {
					expect(doctrine.options[at]).toBe(absent)
					expect(doctrine.baselineOptions[at]).toBe(absent)
					drawnOther += Number(plain.options[at] !== absent)
				} else expect(doctrine.options[at]).toBe(plain.options[at])
			}
			expect(drawnOther).toBeGreaterThan(0)
		}
	})

	it("keeps temporal heads on lay clergy", () => {
		for (const seed of [3, 5, 8]) {
			const doctrine = RELIGION_DOCTRINE.assign({ ...synthetic(400), seed })
			for (let religion = 0; religion < 400; religion++)
				if (doctrine.options[religion * WIDTH + HEAD] === TEMPORAL)
					expect(doctrine.options[religion * WIDTH + CLERGY]).toBe(LAY_CLERGY)
		}
	})
})
