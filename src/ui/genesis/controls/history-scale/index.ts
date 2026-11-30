import type { StepParams } from "@/ui/genesis/controls/history-scale/types"

function step({
	timeMs,
	direction,
	stepMs,
	minTimeMs,
	maxTimeMs,
}: StepParams): number {
	return Math.max(minTimeMs, Math.min(maxTimeMs, timeMs + direction * stepMs))
}

export const HISTORY_SCALE = { step }
