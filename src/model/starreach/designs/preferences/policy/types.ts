import type { ShipPreferences } from "@/model/starreach/designs/preferences/types"

export type PolicyChoice = {
	group: string
	option: string
}

export type PreferencesRef = {
	preferences: ShipPreferences
}

export type HeldRef = {
	held: Record<string, string>
}
