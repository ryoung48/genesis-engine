import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import { CHAIN_OPS } from "@/model/starreach/origin-chains/ops" // M42b
import { ORIGIN_CHAINS } from "@/model/starreach/origin-chains"
import { RECRUIT } from "@/model/starreach/paragons/recruit"
import type { RenownedRef } from "@/model/starreach/paragons/renowned/types"
import { TIMERS } from "@/model/starreach/paragons/timers"
import { TABLES } from "@/model/starreach/tables"
import type { RenownedRow } from "@/model/starreach/tables/types"

const TABLE = TABLES.paragons()
const C = TABLE.constants[0]
const DRAW_EVENT = "paragon.40001"
const FANATIC = "fanatic-"
const OFFICE = "recruitment-office"
const XENO_LINGUISTICS_FLAG = "xeno_linguistics"

function contacted({ state, empire }: RenownedRef): boolean {
	for (let other = 0; other < state.galaxy.homes.length; other++) {
		if (other !== empire && ACTOR_ROSTER.kindOf({ state, empire: other }) === "regular" && RELATIONS.hasContact({ state, a: empire, b: other })) return true
	}
	return false
}

function eligible({ state, empire }: RenownedRef): RenownedRow[] {
	const ethics = (state.governments[empire]?.ethics ?? []).map((ethic) => ethic.replace(FANATIC, ""))
	return TABLE.renowned.filter((row) => ethics.includes(row.ethic) && !state.paragons.taken.includes(row.id) && !state.paragons.dismissed.includes(`${empire}:${row.id}`))
}

function officeWeight({ state, empire }: RenownedRef): number {
	return state.starbases.bases.some((base) => base.empire === empire && base.buildings.includes(OFFICE)) ? C.recruitmentOfficeWeight : 0
}

function hitChance({ state, empire }: RenownedRef): number {
	const lower = C.lowerChanceWeight * (state.paragons.negative[empire] ?? 0)
	const hit = C.baseWeight + officeWeight({ state, empire })
	return hit / (hit + lower)
}

function lottery({ state, empire }: RenownedRef): void {
	const next = state.paragons.nextLottery[empire] ?? C.pulseDays
	if (state.day < next) return
	state.paragons.nextLottery[empire] = next + C.pulseDays
	if (!contacted({ state, empire })) return
	FLAGS.raise({ state, empire, flag: XENO_LINGUISTICS_FLAG })
	if (state.day < (state.paragons.cooldownUntil[empire] ?? 0)) return
	if (EVENT_ROLLS.rng({ state, key: `paragon-lottery:${empire}:${state.day}` }).random() >= hitChance({ state, empire })) return
	TIMERS.schedule({ state, empire, event: DRAW_EVENT, delay: { days: C.delayDays, random: C.delayRandom } })
}

function hire({ state, empire, row }: RenownedRef & { row: RenownedRow }): void {
	RECRUIT.hire({ state, empire, preset: { id: row.id, name: row.name, class: row.class, level: row.level, ethic: row.ethic, age: row.age, traits: row.traits, immortal: row.immortal, tier: "renowned", pendingNegative: 1 } })
	state.paragons.taken.push(row.id)
	state.paragons.negative[empire] = (state.paragons.negative[empire] ?? 0) + 1
	state.paragons.cooldownUntil[empire] = state.day + C.cooldownDays
	FLAGS.raise({ state, empire, flag: row.flag })
	const rng = EVENT_ROLLS.rng({ state, key: `paragon-hire:${empire}:${row.id}` })
	CHAIN_OPS.run({ state, empire, ops: TABLE.hires[row.id] ?? [], rng, fire: ORIGIN_CHAINS.fire })
}

function dismiss({ state, empire, row }: RenownedRef & { row: RenownedRow }): void {
	state.paragons.negative[empire] = Math.max(0, (state.paragons.negative[empire] ?? 0) - 1)
	state.paragons.dismissed.push(`${empire}:${row.id}`)
}

function draw({ state, empire }: RenownedRef): void {
	const rows = eligible({ state, empire })
	if (rows.length === 0) return
	const rng = EVENT_ROLLS.rng({ state, key: `paragon-draw:${empire}:${state.day}` })
	const row = rows[rng.randint(0, rows.length - 1)]!
	if (rng.random() < 0.5) hire({ state, empire, row })
	else dismiss({ state, empire, row })
}

export const RENOWNED = { lottery, draw, eligible, hitChance, DRAW_EVENT }
