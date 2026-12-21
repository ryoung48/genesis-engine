import type { RecordParams } from "@/model/starreach/voidworms/kills/types"

function record({ state, victim, system, units }: RecordParams): void {
	state.voidworms.victims.push({ empire: victim, system, units })
	state.voidworms.stats.bombardments += 1
}

export const VOIDWORM_KILLS = { record }
