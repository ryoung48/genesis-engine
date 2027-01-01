import { GLYPH_PART } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/parts"
import { PEAKS } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/peaks"
import type {
	Glyph,
	PeakParams,
	SnowPeakParams,
} from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"
import type { TerrainIconKind } from "@/ui/genesis/shared/terrain-icons/types"

const { line, fine, silhouette, shadow } = GLYPH_PART

function peak({ ridge, face }: PeakParams, detail: string): Glyph {
	return [
		silhouette(`${ridge}Z`),
		shadow(face, GLYPH_PART.cliff),
		line(ridge),
		fine(detail),
	]
}

function snowPeak({ ridge, face, cap }: SnowPeakParams, detail: string): Glyph {
	return [
		silhouette(`${ridge}Z`),
		shadow(face, GLYPH_PART.cliff),
		line(cap),
		line(ridge),
		fine(detail),
	]
}

const HIGH_DETAIL =
	"M58 30L54 42L56 50L50 60L51 68M47 45L42 55L43 62L36 70M32 57L29 66L22 72M68 44L66 56L72 64M56 50L64 60M43 62L50 70M10 78q4-5 9 0M21 80q3-3 6 0M84 78q4-5 9 0"
const LOW_DETAIL =
	"M54 43L50 53L52 60L45 68L47 74M46 50L40 60L32 68M36 60L34 70L26 76M66 56L64 66L70 72M52 60L60 68M12 79q4-4 8 0M84 79q4-5 9 0M93 80q2-3 4 0"
const SHOULDER_DETAIL =
	"M62 36L58 48L60 56L54 66L56 72M31 54L34 64L28 71M46 55L44 64L36 72M71 50L70 62L78 70M60 56L68 66M10 79q4-5 9 0M21 81q3-3 6 0M88 80q3-4 7 0"
const LEANING_DETAIL =
	"M46 33L42 46L45 54L38 64L40 71M36 48L32 60L22 68M57 48L54 60L62 70M45 54L52 64M28 55L30 62M10 78q4-4 8 0M83 78q4-5 9 0M93 79q2-3 4 0"

const HIGH_SNOW =
	"M56 58L52 68M60 47L62 60L68 70M42 55L36 68M32 57L28 68L18 74M53 36l4 5M63 40l-3 6M10 79q4-5 9 0M84 79q4-5 9 0"
const LEANING_SNOW =
	"M44 55L40 66M49 49L52 62L60 70M30 55L24 66L14 72M44 40l4 5M53 42l-3 6M10 79q4-4 8 0M84 78q4-5 9 0"

/** In the order of the plain drawings, so each peak keeps its outline as the detail fades in. */
const DETAIL: Partial<Record<TerrainIconKind, readonly Glyph[]>> = {
	mountain: [
		peak(PEAKS.high, HIGH_DETAIL),
		peak(PEAKS.low, LOW_DETAIL),
		peak(PEAKS.shoulder, SHOULDER_DETAIL),
		peak(PEAKS.leaning, LEANING_DETAIL),
	],
	snowPeak: [
		snowPeak(PEAKS.highSnow, HIGH_SNOW),
		snowPeak(PEAKS.leaningSnow, LEANING_SNOW),
	],
}

/** Peaks alone are drawn more fully up close. */
export const DETAIL_GLYPHS = {
	of: (kind: TerrainIconKind): readonly Glyph[] | null => DETAIL[kind] ?? null,
}
