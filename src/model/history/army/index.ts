import { ARMY_CATALOG } from "@/model/history/army/catalog"
import type { Service } from "@/model/history/army/catalog/types"
import { ARMY_CONDITIONS } from "@/model/history/army/conditions"
import type { ArmyRealmParams } from "@/model/history/army/conditions/types"
import type { ComposeArmyParams } from "@/model/history/army/types"
import { FORCE } from "@/model/history/force"
import type { ForceMakeup } from "@/model/history/force/types"

function compose({
	conditions,
	soldiers,
}: ComposeArmyParams): ForceMakeup<Service> {
	return FORCE.compose({
		catalog: ARMY_CATALOG,
		conditions,
		total: soldiers,
	})
}

function makeup(realm: ArmyRealmParams): ForceMakeup<Service> | null {
	const soldiers = Math.round(realm.economy.army)
	if (soldiers <= 0 || realm.provinces.length === 0) return null
	return compose({ conditions: ARMY_CONDITIONS.of(realm), soldiers })
}

export const ARMY = { makeup, compose }
