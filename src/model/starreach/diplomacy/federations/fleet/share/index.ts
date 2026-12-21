import { LAW_RULES } from "@/model/starreach/diplomacy/federations/laws/rules"
import { FEDERATION_PERKS } from "@/model/starreach/diplomacy/federations/perks"
import type { ControlRef, DeductionRef, EmpireRef, FleetFederationRef, SpeedRef } from "@/model/starreach/diplomacy/federations/fleet/share/types"
import type { Federation } from "@/model/starreach/diplomacy/federations/types"

const KEEPS_NAVY_KEY = "keeps-navy"
const TERRITORY_SPEED_KEY = "territory-speed"
const NO_FEDERATION = -1

function of({ state, empire }: EmpireRef): Federation | undefined {
	return state.federations.list.find((federation) => federation.members.includes(empire))
}

function byId({ state, id }: FleetFederationRef): Federation | undefined {
	return state.federations.list.find((federation) => federation.id === id)
}

function keepsNavy({ federation, empire }: { federation: Federation; empire: number }): boolean {
	return federation.president === empire && FEDERATION_PERKS.federationValue({ federation, key: KEEPS_NAVY_KEY }) > 0
}

function contribution({ state, empire, raw }: DeductionRef): number {
	const federation = of({ state, empire })
	return federation === undefined ? 0 : Math.max(0, raw) * LAW_RULES.fleetFactor({ federation })
}

function deduction({ state, empire, raw }: DeductionRef): number {
	const federation = of({ state, empire })
	if (federation === undefined || keepsNavy({ federation, empire })) return 0
	return contribution({ state, empire, raw })
}

function controls({ state, empire, fleet }: ControlRef): boolean {
	return fleet.ships.some((ship) => ship.federation !== NO_FEDERATION && byId({ state, id: ship.federation })?.president === empire)
}

function territorySpeed({ state, ship, system }: SpeedRef): number {
	if (ship.federation === NO_FEDERATION) return 0
	const federation = byId({ state, id: ship.federation })
	if (federation === undefined || !federation.members.includes(state.galaxy.systemOwner[system]!)) return 0
	return FEDERATION_PERKS.federationValue({ federation, key: TERRITORY_SPEED_KEY })
}

export const FLEET_SHARE = { of, byId, contribution, deduction, controls, territorySpeed }
