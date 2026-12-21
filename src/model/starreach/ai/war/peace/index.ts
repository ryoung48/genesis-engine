import { COMMANDS } from "@/model/starreach/commands"
import type { WarParams } from "@/model/starreach/ai/war/peace/types"
import { WAR } from "@/model/starreach/war"
import { WAR_PEACE } from "@/model/starreach/war/peace"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import type { OfferPeaceCommand } from "@/model/starreach/war/types"

function terms({ state, war, empire }: WarParams): OfferPeaceCommand["terms"][] {
	const side = WAR_RECORDS.sideOf({ war, empire })!
	const holdsOut = war.attackerGoal === "independence" && side === "defenders"
	const willing = !holdsOut && WAR_PEACE.acceptance({ state, war, side, terms: "status-quo" }) >= 0
	return willing ? ["demand", "status-quo"] : ["demand"]
}

function negotiate({ state, empire, war }: WarParams): void {
	const side = WAR_RECORDS.sideOf({ war, empire })!
	if (WAR_RECORDS.leaderOf({ war, side }) !== empire) return
	const target = WAR_RECORDS.leaderOf({ war, side: WAR_RECORDS.opposite(side) })
	for (const offer of terms({ state, empire, war })) {
		const command: OfferPeaceCommand = { kind: "offer-peace", empire, target, terms: offer }
		if (!WAR.validate({ state, command }).accepted) continue
		COMMANDS.apply({ state, command })
		return
	}
}

export const AI_WAR_PEACE = { negotiate }
