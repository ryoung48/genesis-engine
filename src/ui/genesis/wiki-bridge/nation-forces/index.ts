import { ARMY } from "@/model/history/army"
import { FLEET } from "@/model/history/fleet"
import { FRAME } from "@/model/history/world-frame"
import { MATH } from "@/model/shared/math/core"
import { formatCount } from "@/ui/components/format-count"
import { uiPalette } from "@/ui/components/tokens"
import { displayYear, getWayOfLife } from "@/ui/genesis/shared/farming-display"
import type {
	DescribeNationForcesParams,
	GroupsParams,
	PercentsParams,
} from "@/ui/genesis/wiki-bridge/nation-forces/types"
import type {
	NationForceGroup,
	NationForces,
} from "@/ui/wiki/stats/nation/types"

function percents({ rows, total }: PercentsParams): number[] {
	return MATH.apportion({ shares: rows.map(({ count }) => count), total })
}

function groupsByShare<Service extends string>({
	services,
	colors,
}: GroupsParams<Service>): NationForceGroup[] {
	const shares = percents({ rows: services, total: 100 })
	return services.map(({ key, name, units }, index) => {
		const unitShares = percents({ rows: units, total: shares[index] })
		return {
			key,
			name,
			size: `${shares[index]}%`,
			color: colors[key],
			units: units.map((unit, line) => ({
				name: unit.name,
				size: unitShares[line] > 0 ? `${unitShares[line]}%` : "<1%",
			})),
		}
	})
}

function groupsByCount<Service extends string>({
	services,
	colors,
}: GroupsParams<Service>): NationForceGroup[] {
	return services.map(({ key, name, count, units }) => ({
		key,
		name,
		size: formatCount(count),
		color: colors[key],
		units: units.map((unit) => ({
			name: unit.name,
			size: formatCount(unit.count),
		})),
	}))
}

function describe({
	world,
	frame,
	nationId,
	provinces,
}: DescribeNationForcesParams): NationForces {
	const nation = frame.nations.get(nationId)
	const economy = FRAME.nationEconomy({ frame, nationId })
	if (!nation || !economy) return { army: null, fleet: null }
	const year = displayYear({ timeMs: frame.timeMs, world })
	const realm = {
		world,
		frame,
		nation,
		economy,
		provinces,
		wayOfLife: getWayOfLife({ world, year }) ?? null,
		year,
	}
	const army = ARMY.makeup(realm)
	const fleet = FLEET.makeup(realm)
	return {
		army:
			army &&
			groupsByShare({ services: army.services, colors: uiPalette.army }),
		// Most fleets hold a handful of ships, where shares would only blur the count.
		fleet:
			fleet &&
			groupsByCount({ services: fleet.services, colors: uiPalette.fleet }),
	}
}

export const NATION_FORCES = { describe }
