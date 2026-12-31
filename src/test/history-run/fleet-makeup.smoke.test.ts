import { describe, expect, it } from "vitest"
import { FLEET } from "@/model/history/fleet"
import { FLEET_CATALOG } from "@/model/history/fleet/catalog"
import type { ForceConditions } from "@/model/history/force/types"
import { TRADITION_CATALOG } from "@/model/history/sim/culture/traditions/catalog"
import { TENET_CATALOG } from "@/model/history/sim/religion/tenets/catalog"
import { GOVERNMENT_CATALOG } from "@/model/society/government"

const FAMILIES = ["tribal", "monarchy", "republic", "theocracy", "colonial"]
const PLACE = [
	"sea:narrow",
	"sea:open",
	"sea:river",
	"sea:cold",
	"sea:warm",
	"land:urban",
	"land:woods",
	"land:jungle",
	"land:marsh",
	"land:snow",
	"land:desert",
	"land:horses",
	"land:petroleum",
]
const REALM = [
	"realm:large",
	"realm:small",
	"realm:rich",
	"realm:poor",
	"realm:debt",
	"realm:war",
	"realm:island",
	"abroad:fleet",
	"fleet:small",
	"fleet:large",
]
const STYLES = ["galley", "clinker", "junk", "outrigger"].map(
	(style) => `style:${style}`,
)
const LEVELS = Array.from({ length: 79 }, (_, step) => step / 10)
const STEAM = 5.1
const LATE_SHIPS =
	/steam|ironclad|battleship|destroyer|submarine|torpedo|missile|carrier|cruiser|tanker|oiler|mine|tug/i
const EARTH_NAMES =
	/liburn|viking|venetian|genoese|dutch|baltic|indiaman|chinese|turtle|trabaccolo|roman|greek|dreadnought|liberty|flower|barbary|nile|dromon|longship|junk|trireme|bireme|quinquereme|xebec|\bcogs?\b|carrack|caravel|galliot|galleass|balinger/i

const everywhere = Object.fromEntries(PLACE.map((key) => [key, 0.6]))

interface FleetParams {
	techLevel: number
	family: string
	signals: Record<string, number>
}

function realm({ techLevel, family, signals }: FleetParams): ForceConditions {
	return {
		techLevel,
		tribal: 0.2,
		mounted: 1,
		signals: new Map(
			Object.entries({ [`family:${family}`]: 1, "sea:open": 1, ...signals }),
		),
	}
}

const realms = FAMILIES.flatMap((family) =>
	LEVELS.flatMap((techLevel) =>
		[{}, { "fleet:small": 1, "realm:poor": 1 }, everywhere].flatMap((signals) =>
			STYLES.map((style) => ({
				techLevel,
				family,
				signals: { ...signals, [style]: 1 },
			})),
		),
	),
)

describe("fleet makeup", () => {
	it("lists every ship once, in fleets of any size", () => {
		for (const params of realms)
			for (const ships of [1, 2, 3, 7, 40, 655]) {
				const { services } = FLEET.compose({
					conditions: realm(params),
					ships,
				})
				const sum = (rows: Array<{ count: number }>) =>
					rows.reduce((total, row) => total + row.count, 0)
				expect(sum(services)).toBe(ships)
				for (const { count, units } of services) {
					expect(sum(units)).toBe(count)
					expect(new Set(units.map(({ name }) => name)).size).toBe(units.length)
				}
			}
	})

	it("sails no steamers or submarines before the age of steam", () => {
		for (const params of realms) {
			if (params.techLevel >= STEAM) continue
			const { services } = FLEET.compose({
				conditions: realm(params),
				ships: 300,
			})
			const names = services.flatMap(({ units }) =>
				units.map(({ name }) => name),
			)
			expect(names.filter((name) => LATE_SHIPS.test(name))).toEqual([])
		}
	})

	it("builds only the styles the realm knows", () => {
		const styleOf = new Map(
			FLEET_CATALOG.units.map(({ name, style }) => [name, style]),
		)
		for (const params of realms) {
			const { services } = FLEET.compose({
				conditions: realm(params),
				ships: 300,
			})
			for (const { units } of services)
				for (const { name } of units) {
					const style = styleOf.get(name)
					if (style) expect(params.signals).toHaveProperty([`style:${style}`])
				}
		}
	})

	it("reads only signals a realm can show", () => {
		const known = new Set([
			...PLACE,
			...REALM,
			...STYLES,
			...FAMILIES.map((key) => `family:${key}`),
			...Object.keys(GOVERNMENT_CATALOG.entries).map(
				(key) => `government:${key}`,
			),
			...TRADITION_CATALOG.entries.map(({ key }) => `tradition:${key}`),
			...TRADITION_CATALOG.ethoses.map(({ key }) => `ethos:${key}`),
			...TENET_CATALOG.entries.map(({ key }) => `tenet:${key}`),
		])
		const { services, arms, units } = FLEET_CATALOG
		const read = [
			...services.flatMap(({ drivers }) => Object.keys(drivers)),
			...arms.flatMap(({ drivers }) => Object.keys(drivers)),
			...units.flatMap(({ drivers, needs }) => [
				...Object.keys(drivers),
				...Object.keys(needs),
			]),
		]
		expect([...new Set(read.filter((key) => !known.has(key)))]).toEqual([])
	})

	it("names no ship after a people, a place or one region's own type", () => {
		expect(
			FLEET_CATALOG.units.filter(({ name }) => EARTH_NAMES.test(name)),
		).toEqual([])
	})
})
