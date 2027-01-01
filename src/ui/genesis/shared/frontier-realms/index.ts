import { GOVERNMENT } from "@/model/history/earth/government"
import type { NationFrame } from "@/model/history/world-frame/types"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import type { GovernmentType } from "@/model/society/types"
import type {
	FrontierRealms,
	FrontierRealmsParams,
} from "@/ui/genesis/shared/frontier-realms/types"

function isTribal({ government, governmentReform }: NationFrame): boolean {
	const family =
		GOVERNMENT_CATALOG.entries[government as GovernmentType]?.family ??
		GOVERNMENT.getEarthHistoryGovernmentFamily({
			governmentType: government,
			governmentReform,
		})
	return family === "tribal"
}

function of({ world, frame }: FrontierRealmsParams): FrontierRealms | null {
	const tribal = new Set<number>()
	if (frame) {
		const sovereignOf = (id: number) => {
			const seen = new Set<number>()
			let realm = id
			while (!seen.has(realm)) {
				seen.add(realm)
				const overlord = frame.nations.get(realm)?.relations.overlord ?? -1
				if (overlord < 0) break
				realm = overlord
			}
			return realm
		}
		for (const nation of frame.nations.values())
			if (isTribal(nation)) tribal.add(nation.id)
		return {
			owner: Int32Array.from(frame.provinceNation, (id) =>
				id < 0 ? -1 : sovereignOf(id),
			),
			tribal,
		}
	}
	const { nations } = world
	if (!nations) return null
	nations.governmentType?.forEach((type, nation) => {
		if (GOVERNMENT_CATALOG.familyOfIndex(type) === "tribal") tribal.add(nation)
	})
	return { owner: nations.sovereign, tribal }
}

export const FRONTIER_REALMS = { of }
