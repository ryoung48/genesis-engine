import type { Text } from "troika-three-text"
import { LABEL_SYMBOL_OVERLAY } from "@/ui/genesis/renderer/label-symbol-overlay"
import { renderSigilTexture } from "@/ui/genesis/renderer/sigil-overlay/texture"
import type { SigilOverlayUpdate } from "@/ui/genesis/renderer/sigil-overlay/types"

const HEIGHT_IN_FONT_SIZES = 2
const GAP_IN_FONT_SIZES = 0.35

function create() {
	const symbols = LABEL_SYMBOL_OVERLAY.create()
	function update({ groups, names, families, visible }: SigilOverlayUpdate) {
		const keyFor = (index: number) =>
			JSON.stringify([families[index] ?? null, names[index]])
		symbols.prepare(new Set(visible ? Array.from(names.keys(), keyFor) : []))
		if (!visible) return
		for (const group of groups) {
			if (!group) continue
			for (const child of group.children) {
				const index = child.userData.partitionIdx
				if (typeof index !== "number") continue
				const name = names[index]
				if (!name) continue
				const label = child as Text
				const height = label.fontSize * HEIGHT_IN_FONT_SIZES
				symbols.attach({
					label,
					key: keyFor(index),
					render: () =>
						renderSigilTexture({
							religion: name,
							family: families[index] ?? null,
						}),
					width: height,
					height,
					y: -height / 2 - label.fontSize * GAP_IN_FONT_SIZES,
				})
			}
		}
	}
	return { update, dispose: symbols.dispose }
}

export const SIGIL_OVERLAY = { create }
