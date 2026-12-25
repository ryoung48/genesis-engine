import type { ScreenPoint } from "@/ui/genesis/renderer/screen-overlay/types"
import type {
	TradeFlowDot,
	TradeFlowLine,
} from "@/ui/genesis/shared/trade-flows/types"

export interface TrimParams {
	points: readonly ScreenPoint[]
	distance: number
}

export interface PlacedLine {
	line: TradeFlowLine
	// Pieces of the route in view; the globe hides the far side.
	pieces: ScreenPoint[][]
	reachesEnd: boolean
}

export interface PlacedDot {
	dot: TradeFlowDot
	at: ScreenPoint
}

export interface TradeFlowScene {
	lines: PlacedLine[]
	dots: PlacedDot[]
	radii: Map<number, number>
	scale: number
}

export interface PaintParams {
	context: CanvasRenderingContext2D
	scene: TradeFlowScene
	shiftX: number
	parchment: boolean
}

export interface PlaceLineParams {
	line: TradeFlowLine
	project: (position: readonly number[]) => ScreenPoint | null
	repeatPx: number
}
