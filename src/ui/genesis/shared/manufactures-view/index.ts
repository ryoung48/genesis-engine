import { GOODS } from "@/model/society/economy/goods"
import { TRADE_PROFILE } from "@/model/society/economy/trade-profile"
import type { TradeProfiles } from "@/model/society/economy/trade-profile/types"
import type {
	ManufacturesView,
	ManufacturesViewOption,
	ProvinceCraftsParams,
	ProvinceGoodParams,
	TownLocationCheckParams,
} from "@/ui/genesis/shared/manufactures-view/types"

const PREFIX = "good:"
const MADE_KEYS = GOODS.all
	.filter((good) => good.recipes.length > 0)
	.map((good) => good.key)

function isView(value: unknown): value is ManufacturesView {
	if (value === "all") return true
	return (
		typeof value === "string" &&
		value.startsWith(PREFIX) &&
		MADE_KEYS.includes(value.slice(PREFIX.length))
	)
}

function filterIndex(view: ManufacturesView): number | null {
	if (view === "all") return null
	return GOODS.all.findIndex((good) => good.key === view.slice(PREFIX.length))
}

function crafts({ profiles, province }: ProvinceCraftsParams): number[] {
	return TRADE_PROFILE.crafts({ profiles, province })
}

function provinceGood({
	profiles,
	province,
	filter,
}: ProvinceGoodParams): number {
	const made = crafts({ profiles, province })
	if (filter === null) return made[0] ?? -1
	return made.includes(filter) ? filter : -1
}

function isTown({
	world,
	province,
	location,
}: TownLocationCheckParams): boolean {
	const region = world.settlementRegions?.[province] ?? -1
	return (
		location >= 0 &&
		region >= 0 &&
		world.locations?.regionLocation[region] === location
	)
}

function options(
	profiles: TradeProfiles | undefined,
): ManufacturesViewOption[] {
	const made = new Set<number>()
	if (profiles) for (const g of profiles.craftGood) made.add(g)
	return [
		{ value: "all", label: "All", rgb: null },
		...[...made]
			.sort((a, b) => GOODS.all[a].name.localeCompare(GOODS.all[b].name))
			.map((g) => ({
				value: `${PREFIX}${GOODS.all[g].key}` as const,
				label: GOODS.all[g].name,
				rgb: GOODS.all[g].color,
			})),
	]
}

export const MANUFACTURES_VIEW = {
	defaultView: "all" as ManufacturesView,
	isView,
	filterIndex,
	crafts,
	provinceGood,
	isTown,
	options,
}
