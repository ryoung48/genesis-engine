import type { RecordParams } from "@/model/starreach/commands/log/types"

const LOG_KEEP = 4000
const LOG_TRIM = 500

function record({ state, entry }: RecordParams): void {
	state.log.push(entry)
	if (state.log.length > LOG_KEEP + LOG_TRIM) state.log.splice(0, LOG_TRIM)
}

export const COMMAND_LOG = { LOG_KEEP, record }
