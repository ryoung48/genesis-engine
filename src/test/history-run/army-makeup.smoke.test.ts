import { describe, expect, it } from "vitest"
import { ARMY } from "@/model/history/army"
import { ARMY_CATALOG } from "@/model/history/army/catalog"
import type { ArmyConditions } from "@/model/history/army/conditions/types"
import type { ArmyMakeup } from "@/model/history/army/types"
import { TRADITION_CATALOG } from "@/model/history/sim/culture/traditions/catalog"
import { TENET_CATALOG } from "@/model/history/sim/religion/tenets/catalog"
import { GOVERNMENT_CATALOG } from "@/model/society/government"

const FAMILIES = ["tribal", "monarchy", "republic", "theocracy", "colonial"]
const LAND = [
	"open",
	"woods",
	"jungle",
	"desert",
	"hills",
	"high",
	"mountains",
	"marsh",
	"snow",
	"coast",
	"urban",
	"farmers",
	"herders",
	"foragers",
	"horses",
	"camels",
	"iron",
	"petroleum",
	"elephants",
]
const REALM = [
	"large",
	"small",
	"rich",
	"poor",
	"debt",
	"war",
	"ships",
	"mixed",
]
const LEVELS = Array.from({ length: 79 }, (_, step) => step / 10)
const GUNPOWDER = 3.23
const POWDER_UNITS =
	/gun|musket|arquebus|bombard|cannon|fire lancer|pistol|rifle|grenadier|artillery|howitzer|culverin|falconet|mortar|organ|rocket|missile/i
const RIDERS =
	/cavalry|horse|lancers|knights|chariot|cuirassier|dragoon|(?<!truck-)mounted|camel/i
const EARTH_NAMES =
	/samurai|janissar|hussar|cossack|uhlan|zouave|sepoy|gurkha|legionar|hoplite|cataphract|mamluk|varangian|viking|berserk|huscarl|landsknecht|swiss|mongol|roman|ninja|ronin|sipahi|streltsy|condottier|highlander|jaguar|eagle/i

interface RealmParams {
	techLevel: number
	family: string
	signals: Record<string, number>
}

function realm({ techLevel, family, signals }: RealmParams): ArmyConditions {
	const shown = { [`family:${family}`]: 1, ...signals }
	return {
		techLevel,
		tribal: 0.2,
		mounted: (signals["land:horses"] ?? 0) / 0.35,
		signals: new Map(Object.entries(shown)),
	}
}

function names(makeup: ArmyMakeup): string[] {
	return makeup.services.flatMap(({ units }) => units.map(({ name }) => name))
}

const realms = FAMILIES.flatMap((family) =>
	LEVELS.flatMap((techLevel) =>
		[{}, { "land:horses": 0.5, "land:herders": 0.4, "land:camels": 0.2 }].map(
			(signals) => ({ techLevel, family, signals }),
		),
	),
)

describe("army makeup", () => {
	it("splits every army without losing a soldier", () => {
		for (const params of realms)
			for (const soldiers of [1, 7, 350, 22_019, 1_400_003]) {
				const { services } = ARMY.compose({
					conditions: realm(params),
					soldiers,
				})
				const sum = (rows: Array<{ soldiers: number }>) =>
					rows.reduce((total, row) => total + row.soldiers, 0)
				expect(sum(services)).toBe(soldiers)
				for (const service of services)
					expect(sum(service.units)).toBe(service.soldiers)
			}
	})

	it("gives the same answer twice", () => {
		const params = {
			conditions: realm({
				techLevel: 3.4,
				family: "monarchy",
				signals: { "land:horses": 0.3 },
			}),
			soldiers: 40_000,
		}
		expect(ARMY.compose(params)).toEqual(ARMY.compose(params))
	})

	it("fields no riders without horses and no guns before gunpowder", () => {
		for (const params of realms) {
			const fielded = names(
				ARMY.compose({ conditions: realm(params), soldiers: 200_000 }),
			)
			if (!("land:horses" in params.signals))
				expect(fielded.filter((name) => RIDERS.test(name))).toEqual([])
			if (params.techLevel < GUNPOWDER)
				expect(fielded.filter((name) => POWDER_UNITS.test(name))).toEqual([])
		}
	})

	it("calls up only the levies its land can field", () => {
		const bound = ARMY_CATALOG.units.filter(
			({ service, needs }) =>
				service === "levies" && Object.keys(needs).length > 0,
		)
		for (const techLevel of LEVELS)
			for (const { name, needs } of bound) {
				const called = (signals: Record<string, number>) =>
					ARMY.compose({
						conditions: realm({ techLevel, family: "monarchy", signals }),
						soldiers: 200_000,
					})
						.services.filter(({ key }) => key === "levies")
						.flatMap(({ units }) => units.map((unit) => unit.name))
				const everywhere = Object.fromEntries(
					LAND.map((key) => [`land:${key}`, 1]),
				)
				for (const need of Object.keys(needs))
					expect(called({ ...everywhere, [need]: 0 })).not.toContain(name)
			}
	})

	it("reads only signals a realm can show", () => {
		const known = new Set([
			...FAMILIES.map((key) => `family:${key}`),
			...Object.keys(GOVERNMENT_CATALOG.entries).map(
				(key) => `government:${key}`,
			),
			...LAND.map((key) => `land:${key}`),
			...REALM.map((key) => `realm:${key}`),
			...["herders", "horses", "mountains"].map((key) => `abroad:${key}`),
			...TRADITION_CATALOG.entries.map(({ key }) => `tradition:${key}`),
			...TRADITION_CATALOG.ethoses.map(({ key }) => `ethos:${key}`),
			...TENET_CATALOG.entries.map(({ key }) => `tenet:${key}`),
		])
		const read = [
			...ARMY_CATALOG.services.flatMap(({ drivers }) => Object.keys(drivers)),
			...ARMY_CATALOG.arms.flatMap(({ drivers }) => Object.keys(drivers)),
			...ARMY_CATALOG.units.flatMap(({ drivers, needs }) => [
				...Object.keys(drivers),
				...Object.keys(needs),
			]),
		]
		expect(read.filter((key) => !known.has(key))).toEqual([])
	})

	it("names no unit after a people or place on Earth", () => {
		expect(
			ARMY_CATALOG.units.filter(({ name }) => EARTH_NAMES.test(name)),
		).toEqual([])
	})
})
