import { FLEET_SHARE } from "@/model/starreach/diplomacy/federations/fleet/share"
import type { BuildRef, FederationRef, ReleaseRef } from "@/model/starreach/diplomacy/federations/fleet/types"
import { LAW_RULES } from "@/model/starreach/diplomacy/federations/laws/rules"
import { FEDERATION_PERKS } from "@/model/starreach/diplomacy/federations/perks"
import type { FederationResult } from "@/model/starreach/diplomacy/federations/types"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { NAVAL } from "@/model/starreach/starbases/naval"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const CAPACITY_MULT_KEY = "fleet-contribution-mult"
const LEADER_UNITY_KEY = "leader-fleet-unity"
const ONLY_LEADER_SETTING = "only-leader-builds-fleets"

function capacity({ state, federation }: FederationRef): number {
	const raw = federation.members.reduce((sum, empire) => sum + FLEET_SHARE.contribution({ state, empire, raw: NAVAL.rawCap({ state, empire }) }), 0)
	return Math.min(LAW_RULES.fleetCap({ federation }), raw * (1 + FEDERATION_PERKS.federationValue({ federation, key: CAPACITY_MULT_KEY })))
}

function fleetSize({ state, federation }: FederationRef): number {
	let total = 0
	for (const fleet of state.fleets.fleets) {
		for (const ship of fleet.ships) if (ship.federation === federation.id) total += SHIPS.navalSize({ state, empire: fleet.empire, ship })
	}
	return total
}

function queuedSize({ state, federation }: FederationRef): number {
	let total = 0
	for (const yard of state.fleets.yards) {
		for (const order of yard.orders) if (order.federation === federation.id) total += state.designs[yard.empire]!.designs[order.design]!.stats.navalSize
	}
	return total
}

function mayBuild({ federation, empire }: ReleaseRef): boolean {
	return !LAW_RULES.setting({ federation, name: ONLY_LEADER_SETTING }) || federation.president === empire
}

function validate({ state, command }: BuildRef): FederationResult {
	const federation = FLEET_SHARE.of({ state, empire: command.empire })
	if (federation === undefined) return { accepted: false, reason: "not-member" }
	if (LAW_RULES.fleetFactor({ federation }) <= 0 || SHIPS.isCivilian(command.ship)) return { accepted: false, reason: "no-federation-capacity" }
	if (!mayBuild({ state, federation, empire: command.empire })) return { accepted: false, reason: "no-build-right" }
	const built = SHIPYARDS.validate({ state, command: { kind: "build-ship", empire: command.empire, yard: command.yard, ship: command.ship } })
	if (!built.accepted) return built
	const design = state.designs[command.empire]!.designs[SHIPS.currentDesign({ state, empire: command.empire, kind: command.ship })]!
	const needed = fleetSize({ state, federation }) + queuedSize({ state, federation }) + design.stats.navalSize
	return needed <= capacity({ state, federation }) ? { accepted: true } : { accepted: false, reason: "no-federation-capacity" }
}

function apply({ state, command }: BuildRef): void {
	const federation = FLEET_SHARE.of({ state, empire: command.empire })!
	SHIPYARDS.apply({ state, command: { kind: "build-ship", empire: command.empire, yard: command.yard, ship: command.ship } })
	const orders = state.fleets.yards[command.yard]!.orders
	orders[orders.length - 1]!.federation = federation.id
}

function release({ state, federation, empire }: ReleaseRef): void {
	for (const fleet of state.fleets.fleets) {
		if (fleet.empire !== empire) continue
		for (const ship of fleet.ships) if (ship.federation === federation.id) ship.federation = SHIPS.NO_FEDERATION
	}
	for (const yard of state.fleets.yards) {
		if (yard.empire !== empire) continue
		for (const order of yard.orders) if (order.federation === federation.id) order.federation = SHIPS.NO_FEDERATION
	}
	SHIPS.refreshUpkeep({ state, empire })
}

function month({ state }: StepParams): void {
	for (const federation of state.federations.list) {
		const unity = FEDERATION_PERKS.federationValue({ federation, key: LEADER_UNITY_KEY })
		if (unity > 0) state.stockpiles[federation.president]!.resources.unity += unity * fleetSize({ state, federation })
	}
}

export const FEDERATION_FLEET = { capacity, fleetSize, queuedSize, mayBuild, validate, apply, release, month }
