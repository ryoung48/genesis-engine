import { ARMY } from "@/model/history/army"
import { FRAME } from "@/model/history/world-frame"
import { MATH } from "@/model/shared/math/core"
import { uiPalette } from "@/ui/components/tokens"
import { displayYear, getWayOfLife } from "@/ui/genesis/shared/farming-display"
import type {
	DescribeNationArmyParams,
	PercentsParams,
} from "@/ui/genesis/wiki-bridge/nation-army/types"
import type { NationArmyService } from "@/ui/wiki/stats/nation/types"

function percents({ rows, total }: PercentsParams): number[] {
	return MATH.apportion({
		shares: rows.map(({ soldiers }) => soldiers),
		total,
	})
}

function describe({
	world,
	frame,
	nationId,
	provinces,
}: DescribeNationArmyParams): NationArmyService[] | null {
	const nation = frame.nations.get(nationId)
	const economy = FRAME.nationEconomy({ frame, nationId })
	if (!nation || !economy) return null
	const year = displayYear({ timeMs: frame.timeMs, world })
	const makeup = ARMY.makeup({
		world,
		frame,
		nation,
		economy,
		provinces,
		wayOfLife: getWayOfLife({ world, year }) ?? null,
		year,
	})
	if (!makeup) return null
	const shares = percents({ rows: makeup.services, total: 100 })
	return makeup.services.map(({ key, name, units }, index) => {
		const unitShares = percents({ rows: units, total: shares[index] })
		return {
			key,
			name,
			share: `${shares[index]}%`,
			color: uiPalette.army[key],
			units: units.map((unit, line) => ({
				name: unit.name,
				share: unitShares[line] > 0 ? `${unitShares[line]}%` : "<1%",
			})),
		}
	})
}

export const NATION_ARMY = { describe }
