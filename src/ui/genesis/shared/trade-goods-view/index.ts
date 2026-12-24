import { GOODS } from "@/model/society/economy/goods"
import type {
	TradeGoodsView,
	TradeGoodsViewOption,
} from "@/ui/genesis/shared/trade-goods-view/types"

const PREFIX = "good:"

function isView(value: unknown): value is TradeGoodsView {
	if (value === "all") return true
	return (
		typeof value === "string" &&
		value.startsWith(PREFIX) &&
		GOODS.byKey(value.slice(PREFIX.length)) >= 0
	)
}

function filterIndex(view: TradeGoodsView): number | null {
	if (view === "all") return null
	return GOODS.byKey(view.slice(PREFIX.length))
}

function options(): TradeGoodsViewOption[] {
	return [
		{ value: "all", label: "All", rgb: null },
		...GOODS.all.map((good) => ({
			value: `${PREFIX}${good.key}` as const,
			label: good.name,
			rgb: good.color,
		})),
	]
}

export const TRADE_GOODS_VIEW = {
	defaultView: "all" as TradeGoodsView,
	isView,
	filterIndex,
	options,
}
