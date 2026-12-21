import { FLEET_SHARE } from "@/model/starreach/diplomacy/federations/fleet/share"
import { LAW_RULES } from "@/model/starreach/diplomacy/federations/laws/rules"
import type { FreePactKind, PairRef, PartnersRef, SharingRef } from "@/model/starreach/diplomacy/federations/pacts/types"
import { FEDERATION_PERKS } from "@/model/starreach/diplomacy/federations/perks"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"

const SETTINGS: Record<FreePactKind, string> = { commercial: "commercial-pact", research: "research-agreement", waystation: "waystation-pact" } // scripted_triggers/02_scripted_triggers_federations.txt:430-470
const SHARING_KEY = "research-sharing"

function free({ state, a, b, kind }: PairRef): boolean {
	const federation = FLEET_SHARE.of({ state, empire: a })
	return federation !== undefined && a !== b && federation.members.includes(b) && LAW_RULES.setting({ federation, name: SETTINGS[kind] })
}

function partners({ state, empire, kind }: PartnersRef): number[] {
	const held = RELATIONS.partners({ state, empire, kind })
	const federation = FLEET_SHARE.of({ state, empire })
	if (federation === undefined || !LAW_RULES.setting({ federation, name: SETTINGS[kind] })) return held
	return [...new Set([...held, ...federation.members.filter((member) => member !== empire)])]
}

function sharing({ state, empire, partner }: SharingRef): number {
	const federation = FLEET_SHARE.of({ state, empire })
	if (federation === undefined || !federation.members.includes(partner)) return 0
	return FEDERATION_PERKS.federationValue({ federation, key: SHARING_KEY })
}

export const FEDERATION_PACTS = { free, partners, sharing }
