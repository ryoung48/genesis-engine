import { ARMY } from "@/model/history/army"
import type { ArmyUnit } from "@/model/history/army/types"
import { FRAME } from "@/model/history/world-frame"
import { uiPalette } from "@/ui/components/tokens"
import { displayYear, getWayOfLife } from "@/ui/genesis/shared/farming-display"
import type { DescribeNationArmyParams } from "@/ui/genesis/wiki-bridge/nation-army/types"
import type {
	NationArmyRow,
	NationArmyService,
} from "@/ui/wiki/stats/nation/types"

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
	const row = ({ key, name, soldiers, reason }: ArmyUnit): NationArmyRow => {
		const percent = Math.round((100 * soldiers) / makeup.soldiers)
		return { key, name, reason, share: percent > 0 ? `${percent}%` : "<1%" }
	}
	return makeup.services.map((service) => ({
		...row(service),
		color: uiPalette.army[service.key],
		units: service.units.map(row),
	}))
}

export const NATION_ARMY = { describe }
