import { MARCH } from "@/model/history/record/campaign/march"
import type {
	MusterParams,
	Outing,
	OutingParams,
	RaidFrame,
	RaidsAtParams,
} from "@/model/history/record/campaign/raids/types"
import { STATE_CLOCK } from "@/model/history/sim/engine/state/clock"
import { VEC3 } from "@/model/shared/math/vec3"

// Longest a party is drawn on the road; raids only reach neighbouring provinces.
const ROAD_MS = 90 * STATE_CLOCK.dayMs

// The raided realm's neighbouring province nearest its capital.
function muster({ raid, frame, geometry }: MusterParams): number {
	return MARCH.back({
		site: raid.provinceId,
		capital: frame.nations.get(raid.victimId)?.capitalProvince ?? -1,
		geometry,
		leave: true,
		open: (province) => frame.provinceController[province] === raid.victimId,
	})
}

// Arrives on the day of the raid, stays while the clash is shown and goes back
// the way it came; null before it sets out and once it is home.
function outing({
	raid,
	march,
	timeMs,
	geometry,
}: OutingParams): Outing | null {
	const elapsed = timeMs - raid.timeMs
	if (elapsed >= 0 && elapsed < MARCH.holdMs)
		return {
			state: "fighting",
			position: VEC3.at({
				xyz: geometry.mesh.r_xyz,
				cell: MARCH.seat({ geometry, province: raid.provinceId }),
			}),
			site: raid.provinceId,
		}
	const away = elapsed < 0 ? -elapsed : elapsed - MARCH.holdMs
	const day = march.days - away / STATE_CLOCK.dayMs
	if (away > ROAD_MS || day <= 0) return null
	const { position, afloat } = MARCH.locate({ geometry, march, day })
	return { state: afloat ? "sailing" : "marching", position, site: -1 }
}

function at({ raids, frame, timeMs, geometry }: RaidsAtParams): RaidFrame[] {
	return raids.flatMap((raid, raidId) => {
		if (
			raid.timeMs > timeMs + ROAD_MS ||
			raid.timeMs < timeMs - MARCH.holdMs - ROAD_MS
		)
			return []
		const from = muster({ raid, frame, geometry })
		return (
			[
				{
					nation: raid.raiderId,
					role: "attacking",
					from: raid.originId,
					ships: raid.ships,
					brought: raid.raiderParty,
					lost: raid.raiderLosses,
				},
				{
					nation: raid.victimId,
					role: "defending",
					from,
					ships: 0,
					brought: raid.response,
					lost: raid.victimLosses,
				},
			] as const
		).flatMap(({ nation, role, from, ships, brought, lost }) => {
			const march = MARCH.plan({
				geometry,
				from,
				to: raid.provinceId,
				aboard: false,
				crossing: ships > 0 ? { embark: from, landing: raid.provinceId } : null,
				offshore: false,
				techLevel: frame.provinceTechLevel[from],
			})
			const party = outing({ raid, march, timeMs, geometry })
			if (!party) return []
			return [
				{
					...party,
					raidId,
					nation,
					role,
					soldiers: brought - (timeMs >= raid.timeMs ? lost : 0),
					losses: party.state === "fighting" ? lost : 0,
					ships: party.state === "sailing" ? ships : 0,
					success: raid.success,
				},
			]
		})
	})
}

export const RAIDS = { at }
