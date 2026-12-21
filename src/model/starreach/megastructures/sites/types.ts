import type { GameState } from "@/model/starreach/state/types"
import type { SiteRule } from "@/model/starreach/tables/types"

export type SiteQuery = {
	state: GameState
	empire: number
	family: string
	system: number
	body: number
}

export type FamilyQuery = {
	state: GameState
	system: number
	family: string
}

export type RuleQuery = SiteQuery & {
	rule: SiteRule
}

export type SiteVerdict = { ok: true } | { ok: false; reason: "unknown-system" | "invalid-body" | "site-rule-failed" }
