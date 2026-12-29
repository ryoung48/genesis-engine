import { ARMY } from "@/model/history/army"
import { FRAME } from "@/model/history/world-frame"
import { uiPalette } from "@/ui/components/tokens"
import { displayYear, getWayOfLife } from "@/ui/genesis/shared/farming-display"
import type { DescribeNationArmyParams } from "@/ui/genesis/wiki-bridge/nation-army/types"
import type { NationArmyService } from "@/ui/wiki/stats/nation/types"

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
	return makeup.services.map(({ key, name, soldiers, units }) => ({
		key,
		name,
		share: `${Math.round((100 * soldiers) / makeup.soldiers)}%`,
		color: uiPalette.army[key],
		units: units.join(", ").toLowerCase(),
	}))
}

export const NATION_ARMY = { describe }
