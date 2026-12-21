import { readdirSync, readFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_RIGHTS } from "@/model/starreach/ai/rights"
import { CONDITIONS } from "@/model/starreach/conditions"
import { ECONOMY } from "@/model/starreach/economy"
import { JOB_VARIANTS } from "@/model/starreach/economy/job-variants"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { LIVING } from "@/model/starreach/pops/living"
import { STABILITY } from "@/model/starreach/stability"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { buildBase, clone, resetRegistry } from "./economy-fixture"

const EMPIRE = 0
const HEDONIST = TABLES.economy().constants[0].civilianJob.hedonist
const AMENITIES = TABLES.economy().constants[0].civilianJob.amenities

let base: ArrayBuffer

function withCivics(civics: string[]): GameState {
	const state = clone(base)
	state.governments[EMPIRE]!.civics = civics
	return state
}

function unemployedOf(state: GameState): number {
	return state.colonies[EMPIRE]!.report.unemployed.reduce((sum, count) => sum + count, 0)
}

describe("starreach civic effects through scripted triggers", () => {
	beforeAll(() => {
		REGISTRY.install({ domains: [REGISTRY.REGISTRATIONS.stability, REGISTRY.REGISTRATIONS.economy, REGISTRY.REGISTRATIONS.pops] })
		base = buildBase({ seed: "m20e", withSources: false })
		REGISTRY.install({ domains: [REGISTRY.REGISTRATIONS.stability, REGISTRY.REGISTRATIONS.economy, REGISTRY.REGISTRATIONS.pops] })
	})

	afterAll(resetRegistry)

	it("valid civics follow the held civics in every empire context", () => {
		const context = CONDITIONS.empire({ civics: ["technocracy"] })
		expect(context.validCivics).toEqual(["technocracy"])
	})

	it("pleasure seekers turn idle civilians into hedonists: unity from each, consumer goods upkeep, no amenities", () => {
		const plain = withCivics([])
		ECONOMY.month({ state: plain })
		STABILITY.month({ state: plain })
		const hedonist = withCivics(["pleasure-seekers"])
		ECONOMY.month({ state: hedonist })
		STABILITY.month({ state: hedonist })
		const jobs = unemployedOf(plain) / 100
		expect(jobs).toBeGreaterThan(0)
		expect(hedonist.stockpiles[EMPIRE]!.net.unity - plain.stockpiles[EMPIRE]!.net.unity).toBeCloseTo(jobs * HEDONIST.unity, 6)
		expect(hedonist.stockpiles[EMPIRE]!.net["consumer-goods"] - plain.stockpiles[EMPIRE]!.net["consumer-goods"]).toBeCloseTo(-jobs * HEDONIST.consumerGoods, 6)
		expect(plain.colonies[EMPIRE]!.stability.amenities - hedonist.colonies[EMPIRE]!.stability.amenities).toBeCloseTo(jobs * AMENITIES, 6)
	})

	it("corporate hedonism is the same hedonist job; dystopian civilians also house no amenities", () => {
		const corporate = withCivics(["corporate-hedonism"])
		ECONOMY.month({ state: corporate })
		const plain = withCivics([])
		ECONOMY.month({ state: plain })
		expect(corporate.stockpiles[EMPIRE]!.net.unity).toBeGreaterThan(plain.stockpiles[EMPIRE]!.net.unity)
		const dystopian = withCivics(["dystopian-society"])
		STABILITY.month({ state: dystopian })
		STABILITY.month({ state: plain })
		expect(dystopian.colonies[EMPIRE]!.stability.amenities).toBeLessThan(plain.colonies[EMPIRE]!.stability.amenities)
	})

	it("the decadent living standard is open only to pleasure seekers and the AI picks it", () => {
		const plain = withCivics([])
		const rights = plain.rights.find((row) => row.empire === EMPIRE && row.species === EMPIRE)!
		expect(LIVING.permits({ state: plain, rights, id: "decadent" })).toBe(false)
		const hedonist = withCivics(["pleasure-seekers"])
		const own = hedonist.rights.find((row) => row.empire === EMPIRE && row.species === EMPIRE)!
		expect(LIVING.permits({ state: hedonist, rights: own, id: "decadent" })).toBe(true)
		expect(LIVING.permits({ state: hedonist, rights: { ...own, citizenship: "slave" }, id: "decadent" })).toBe(false)
		AI_RIGHTS.step({ state: hedonist })
		expect(own.livingStandard).toBe("decadent")
		MODIFIERS.invalidate()
		const mods = MODIFIERS.of({ state: hedonist, scope: { kind: "group", empire: EMPIRE, colony: 0, species: EMPIRE, ethic: hedonist.colonies[0]!.groups[0]!.ethic } }) as Record<string, number>
		expect(mods["pop-consumer-goods:ruler"]).toBeCloseTo(1.33, 6)
		expect(mods["happiness:civilian"]).toBeCloseTo(0.2, 6)
	})

	it("shared burden, worker coops and dystopian societies are held to their own living standard", () => {
		for (const [civic, standard] of [["shared-burden", "shared-burden"], ["dystopian-society", "dystopian-society"], ["worker-coop", "worker-ownership"]] as const) {
			const state = withCivics([civic])
			const rights = state.rights.find((row) => row.empire === EMPIRE && row.species === EMPIRE)!
			expect(LIVING.permits({ state, rights, id: "normal" }), civic).toBe(false)
			expect(LIVING.permits({ state, rights, id: standard }), civic).toBe(true)
			AI_RIGHTS.step({ state })
			expect(rights.livingStandard, civic).toBe(standard)
		}
	})

	it("job variants add the file's produces blocks for technocracy and merchant guilds", () => {
		const technocracy = JOB_VARIANTS.amounts({ state: withCivics(["technocracy"]), colony: clone(base).colonies[EMPIRE]! })
		expect(technocracy.get("politician")?.produces.physics).toBe(1)
		const guilds = withCivics(["merchant-guilds"])
		expect(JOB_VARIANTS.amounts({ state: guilds, colony: guilds.colonies[EMPIRE]! }).get("politician")?.produces.trade).toBe(6)
		const none = withCivics([])
		expect(JOB_VARIANTS.amounts({ state: none, colony: none.colonies[EMPIRE]! }).get("politician")?.produces.trade).toBeUndefined()
	})

	it("a technocracy capital's politicians make research the plain capital does not", () => {
		const plain = withCivics([])
		ECONOMY.month({ state: plain })
		const technocracy = withCivics(["technocracy"])
		ECONOMY.month({ state: technocracy })
		expect(technocracy.stockpiles[EMPIRE]!.net.physics).toBeGreaterThan(plain.stockpiles[EMPIRE]!.net.physics)
	})

	it("every kept civic has a mapped modifier, a conditional block or a built row gated on it", () => {
		const folder = "src/model/starreach/tables/generated"
		const gated = readdirSync(folder)
			.filter((name) => name.endsWith(".json") && name !== "civics.json" && name !== "origins.json")
			.map((name) => readFileSync(`${folder}/${name}`, "utf8"))
			.join("")
		for (const civic of TABLES.civics().civics) {
			const effect = civic.modifiers.length > 0 || civic.conditional.length > 0 || gated.includes(`"${civic.id}"`) || civic.id === "machine-assimilator" || civic.id === "deep-sleep" || civic.id === "corporate-deep-sleep" // M37 alternates of the hive and machine forms, content is a start effect
			expect(effect, civic.id).toBe(true)
		}
	})
})
