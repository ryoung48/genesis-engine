import { GOODS } from "@/model/society/economy/goods"
import type { Manufactures } from "@/model/society/economy/manufactures/types"
import type {
	ManufacturesView,
	ManufacturesViewOption,
	ProvinceGoodParams,
	TownLocationCheckParams,
} from "@/ui/genesis/shared/manufactures-view/types"

const PREFIX = "good:"
const EMPTY_GOOD = 255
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

function provinceGood({
	manufactures,
	province,
	filter,
}: ProvinceGoodParams): number {
	const { maxSlots, slotGood, slotWorkers } = manufactures
	let best = -1
	let bestWorkers = 0
	for (let s = province * maxSlots; s < (province + 1) * maxSlots; s++) {
		const g = slotGood[s]
		if (g === EMPTY_GOOD) continue
		if (filter !== null) {
			if (g === filter) return g
			continue
		}
		if (slotWorkers[s] > bestWorkers) {
			bestWorkers = slotWorkers[s]
			best = g
		}
	}
	return best
}

function isTown({
	manufactures,
	province,
	location,
}: TownLocationCheckParams): boolean {
	return location >= 0 && manufactures.settlementLocation[province] === location
}

function options(
	manufactures: Manufactures | undefined,
): ManufacturesViewOption[] {
	const made = new Set<number>()
	if (manufactures)
		for (const g of manufactures.slotGood) if (g !== EMPTY_GOOD) made.add(g)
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
	provinceGood,
	isTown,
	options,
}
