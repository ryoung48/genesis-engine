/// <reference lib="webworker" />

import { TERRAIN_GLYPHS } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs"
import type { GlyphSheet } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"
import type { PaintedSheet } from "@/ui/genesis/renderer/terrain-icon-overlay/sheets/types"

declare const self: DedicatedWorkerGlobalScope

/** Those seen from afar come first, because icons show as soon as they are ready. */
const ORDER: readonly GlyphSheet[] = ["far", "near", "peaks", "lush"]

for (const sheet of ORDER) {
	const bitmap = await createImageBitmap(TERRAIN_GLYPHS.paint(sheet), {
		premultiplyAlpha: "none",
	})
	const painted: PaintedSheet = { sheet, bitmap }
	self.postMessage(painted, [bitmap])
}
