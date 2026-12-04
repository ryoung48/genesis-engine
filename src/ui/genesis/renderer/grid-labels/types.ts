import type { ScreenPoint } from "@/ui/genesis/renderer/screen-overlay/types"

export type GridLineParams = {
	latitude: number | null
	longitude: number | null
}

export type LabelParams = ScreenPoint & { text: string }
