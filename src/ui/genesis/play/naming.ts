import { RULER_NAMES } from "@/model/history/record/rulers"
import type { HistoryState } from "@/model/history/record/types"
import type { PlayNaming } from "@/ui/genesis/play/types"

function of(state: HistoryState): PlayNaming {
	return {
		// Named from the capital, not the map: while a revolt runs, the map
		// still shows the rebel's land under the crown.
		realm: (capital) => RULER_NAMES.generator(state.record).nation(capital),
		ruler: ({ ruler }) => {
			if (!ruler) return "No ruler"
			const { name, house } = RULER_NAMES.names({
				record: state.record,
				ref: ruler,
			})
			return house ? `${name} ${house}` : name
		},
	}
}

export const PLAY_NAMING = { of }
