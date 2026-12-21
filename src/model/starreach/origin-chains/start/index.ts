import { BODIES } from "@/model/starreach/generation/bodies"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import type { StateRef } from "@/model/starreach/origin-chains/types"
import type { FlagBodyParams, SectionParams, StartRef } from "@/model/starreach/origin-chains/start/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.originChains()
const RING = "shattered-ring"
const DOORSTEP = "galactic-doorstep"
const FEAR_OF_THE_DARK = "fear-of-the-dark"
const RUINED_RING_STAGE = "ring-world-ruined"
const DIVIDER_FLAG = "divider_flag"
const DEG = Math.PI / 180
const NO_OWNER = -1
const NATIVES = TABLES.natives()
const HAVEN_POPS = NATIVES.ages[NATIVES.ages.length - 1]!.pops
const RING_CLASSES = new Map(TABLES.planetClasses().classes.map((row) => [row.id, row]))

function bodyWithFlag({ state, system, flag }: FlagBodyParams): number {
	const { specialOps } = state.worlds.systems
	return BODIES.ofSystem({ state, system }).find((body) => specialOps[body]?.flags.includes(flag)) ?? -1
}

function section({ state, empire, system, slot }: SectionParams): void {
	const row = TABLE.ringSections.find((entry) => entry.slot === slot)!
	const rng = STATE.rng({ state })
	const { deposits } = state.worlds
	for (const planet of row.planets) {
		const colonizable = RING_CLASSES.get(planet.class)!.colonizable
		const blockers: string[] = []
		if (planet.colonize) {
			for (const entry of TABLE.ringBlockers) {
				for (let index = 0; index < entry.count; index++) blockers.push(entry.deposit === "" ? rng.choice(entry.pool) : entry.deposit)
			}
		}
		const size = RING_CLASSES.get(planet.class)!.planetSize.min
		const body = BODIES.add({
			state,
			draft: { system, parent: -1, classId: planet.class, size, orbit: planet.orbit, angle: planet.angle * DEG, districtSlots: 0, generatorCap: 0, miningCap: 0, farmingCap: 0 },
		})
		if (!colonizable) continue
		deposits.blockers[body] = blockers
		deposits.districtSlots[body] = DEPOSITS.slots({ size, blockers })
		deposits.generatorCap[body] = deposits.districtSlots[body]!
		deposits.miningCap[body] = deposits.districtSlots[body]!
		deposits.farmingCap[body] = deposits.districtSlots[body]!
		state.originChains.ringColonies.push({ empire, body, day: planet.colonizeDays })
	}
}

function ring({ state, empire, system }: StartRef): void {
	const guaranteed = TABLES.galaxySize().constants[0].guaranteedColoniesDefault
	const { sites } = state.megastructures
	for (let slot = 1; slot <= guaranteed; slot++) {
		const index = sites.findIndex((site) => site.system === system && site.stage === RUINED_RING_STAGE && site.empire === NO_OWNER)
		if (index >= 0) sites.splice(index, 1)
		section({ state, empire, system, slot })
	}
}

function fearOfTheDark({ state, empire, system }: StartRef): void {
	const divider = bodyWithFlag({ state, system, flag: DIVIDER_FLAG })
	if (divider >= 0) state.territory.stations.push({ empire, body: divider })
	state.originChains.holdings.find((holding) => holding.empire === empire)!.havenPops = HAVEN_POPS
}

function apply({ state }: StateRef): void {
	state.empireTypes.forEach((type, empire) => {
		const system = state.galaxy.homes[empire]
		if (system === undefined || ![RING, DOORSTEP, FEAR_OF_THE_DARK].includes(type.origin)) return
		state.originChains.holdings.push({ empire, origin: type.origin, system, offered: null, offerLevel: 1, hired: -1, crash: -1, havenPops: 0, nextPulse: TABLE.constants[0].yearDays, started: false })
		if (type.origin === RING) ring({ state, empire, system })
		else if (type.origin === FEAR_OF_THE_DARK) fearOfTheDark({ state, empire, system })
	})
}

export const CHAIN_START = { apply, bodyWithFlag, RING, DOORSTEP, FEAR_OF_THE_DARK }
