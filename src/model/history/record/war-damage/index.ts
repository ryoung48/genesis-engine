import type { SiegeRecord } from "@/model/history/record/types"
import type {
	Harm,
	Recovery,
	WarDamage,
	WarDamageParams,
} from "@/model/history/record/war-damage/types"
import { STATE_CLOCK } from "@/model/history/sim/engine/state/clock"

const STORMED: Recovery = { burning: 2, whole: 8 }
const TAKEN: Recovery = { burning: 1, whole: 3 }
const HELD: Recovery = { burning: 1, whole: 2 }
const PLUNDERED: Recovery = { burning: 1, whole: 3 }
const DRIVEN_OFF: Recovery = { burning: 0.5, whole: 1 }

function breachedBy({
	siege,
	timeMs,
}: {
	siege: SiegeRecord
	timeMs: number
}): boolean {
	return siege.beats.some(
		(beat) => beat.beat === "breach" && beat.timeMs <= timeMs,
	)
}

/** What each province still shows of the sieges and raids it has been through. */
function at({
	wars,
	raids,
	timeMs,
}: WarDamageParams): ReadonlyMap<number, WarDamage> {
	const found = new Map<number, WarDamage>()
	function mark({
		province,
		since,
		harm,
		recovery,
	}: {
		province: number
		since: number
		harm: Harm
		recovery: Recovery
	}) {
		const years = (timeMs - since) / STATE_CLOCK.yearMs
		if (years < 0 || years >= recovery.whole) return
		const stage = years < recovery.burning ? "burning" : "mending"
		const known = found.get(province)
		found.set(province, {
			harm: known && known.harm > harm ? known.harm : harm,
			stage: known?.stage === "burning" ? "burning" : stage,
		})
	}

	for (const war of wars)
		for (const siege of war.sieges) {
			if (siege.timeMs > timeMs) continue
			const harm: Harm = breachedBy({ siege, timeMs }) ? 2 : 1
			const { province, endTimeMs, outcome } = siege
			if (endTimeMs === null || timeMs < endTimeMs) {
				mark({ province, since: timeMs, harm, recovery: HELD })
				continue
			}
			const taken =
				outcome === "surrendered" ||
				outcome === "starved out" ||
				outcome === "betrayed"
			mark({
				province,
				since: endTimeMs,
				harm: outcome === "stormed" ? 3 : harm,
				recovery: outcome === "stormed" ? STORMED : taken ? TAKEN : HELD,
			})
		}
	for (const raid of raids)
		mark({
			province: raid.provinceId,
			since: raid.timeMs,
			harm: raid.success ? 2 : 1,
			recovery: raid.success ? PLUNDERED : DRIVEN_OFF,
		})
	return found
}

export const WAR_DAMAGE = { at }
