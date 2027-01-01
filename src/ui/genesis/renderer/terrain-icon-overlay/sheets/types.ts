import type * as THREE from "three"
import type { GlyphSheet } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"

export interface GlyphAtlas extends Record<GlyphSheet, THREE.Texture> {
	/** Settles once the drawings seen from afar are painted, which is enough to show icons. */
	farPainted: Promise<void>
	/** Settles once the close-up drawings are painted too. */
	painted: Promise<void>
	closeUpPainted: () => boolean
	dispose: () => void
}

export interface PaintedSheet {
	sheet: GlyphSheet
	bitmap: ImageBitmap
}
