import type { GlobalFlagRef, RaiseGlobalRef } from "@/model/starreach/crisis-paths/hyperthermia/global-flags/types"
import { FLAGS } from "@/model/starreach/flags"

function has({ state, flag }: GlobalFlagRef): boolean {
	return state.flags.some((ledger) => (ledger?.[flag] ?? 0) > 0)
}

function raise({ state, empire, flag }: RaiseGlobalRef): void {
	FLAGS.raise({ state, empire, flag })
}

function drop({ state, flag }: GlobalFlagRef): void {
	for (const ledger of state.flags) if (ledger !== undefined) delete ledger[flag]
}

export const HYPER_GLOBAL_FLAGS = { has, raise, drop }
