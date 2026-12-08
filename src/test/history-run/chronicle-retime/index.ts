import type { StageNamesParams } from "@/test/history-run/chronicle-retime/types"

function stageNames({ timings }: StageNamesParams): string[] {
	return timings.flatMap((entry) => [
		entry.Stage,
		...stageNames({ timings: entry.children }),
	])
}

export const CHRONICLE_RETIME = { stageNames }
