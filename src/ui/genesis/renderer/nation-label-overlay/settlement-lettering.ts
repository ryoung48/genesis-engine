import almendraFontUrl from "@/ui/assets/fonts/AlmendraSC.ttf"
import jedarFontUrl from "@/ui/assets/fonts/Jedar.otf"
import { uiParchment } from "@/ui/components/tokens"
import {
	LABEL_OUTLINE_WIDTH,
	LABEL_TEXT_COLOR,
} from "@/ui/genesis/renderer/nation-label-overlay/constants"
import type { LetterParams } from "@/ui/genesis/renderer/types"

const { ink, halo, haloWidth } = uiParchment.settlement

/** Writes settlement names in brown ink with a pale edge on parchment, and in the usual map lettering elsewhere. */
function apply({ group, parchment }: LetterParams): void {
	for (const label of group?.children ?? []) {
		if (!("fontSize" in label)) continue
		Object.assign(
			label,
			parchment
				? {
						font: almendraFontUrl,
						color: ink,
						strokeWidth: 0,
						outlineWidth: haloWidth,
						outlineBlur: haloWidth,
						outlineColor: halo,
					}
				: {
						font: jedarFontUrl,
						color: LABEL_TEXT_COLOR,
						strokeWidth: LABEL_OUTLINE_WIDTH,
						outlineWidth: 0,
						outlineBlur: 0,
					},
		)
	}
}

export const SETTLEMENT_LETTERING = { apply }
