import { CLOAK } from "@/model/starreach/detection/cloak"
import type { StrengthQuery, VisibleQuery } from "@/model/starreach/detection/types"
import { MODIFIERS } from "@/model/starreach/modifiers"

function strength({ state, empire, system }: StrengthQuery): number {
	const base = state.starbases.bases.find((row) => row.system === system && row.empire === empire)
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	return (base?.derived.detection ?? 0) + (mods["detection-strength"] ?? 0)
}

function visible({ state, viewer, fleet }: VisibleQuery): boolean {
	if (viewer === fleet.empire) return true
	const cloak = CLOAK.fleetStrength({ state, fleet })
	if (cloak <= 0) return true
	return strength({ state, empire: viewer, system: fleet.system }) >= cloak
}

export const DETECTION = { strength, visible }
