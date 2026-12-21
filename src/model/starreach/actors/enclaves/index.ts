import { ENCLAVE_FOUNDING } from "@/model/starreach/actors/enclaves/founding"
import { ENCLAVE_PLACEMENT } from "@/model/starreach/actors/enclaves/placement"
import { ENCLAVE_OFFERS } from "@/model/starreach/actors/enclaves/offers"
import { MERCENARIES } from "@/model/starreach/actors/enclaves/mercenaries"
import type { DealParams, EnclaveParams, EnclaveRejection, EnclaveResult, StateRef } from "@/model/starreach/actors/enclaves/types"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { FLEETS } from "@/model/starreach/fleets"
import type { EnclaveType } from "@/model/starreach/tables/types"

function accepted(reason: EnclaveRejection | null): EnclaveResult {
	return reason === null ? { accepted: true } : { accepted: false, reason }
}

function checkDeal({ state, empire, enclave, type, deal }: DealParams): EnclaveRejection | null {
	if (deal.kind === "offer") {
		const row = ENCLAVE_OFFERS.row({ id: deal.offer })
		if (row === undefined) return "unknown-offer"
		return row.enclave === type ? ENCLAVE_OFFERS.check({ state, empire, enclave, row }) : "wrong-enclave"
	}
	if (type !== "mercenary") return "wrong-enclave"
	if (deal.kind === "hire") {
		const fleet = FLEETS.find({ state, id: deal.fleet })
		return fleet === undefined ? "unknown-fleet" : MERCENARIES.checkHire({ state, empire, enclave, fleet })
	}
	const contract = state.actors.enclaves.contracts.find((entry) => entry.id === deal.contract && entry.enclave === enclave)
	return contract === undefined ? "unknown-contract" : MERCENARIES.checkExtend({ state, empire, contract })
}

function validate({ state, command }: EnclaveParams): EnclaveResult {
	const { empire, enclave, deal } = command
	if (state.stockpiles[empire] === undefined || !ACTOR_ROSTER.runsAi({ state, empire }) || state.wars.eliminated.includes(empire)) return { accepted: false, reason: "invalid-empire" }
	if (deal.kind === "found") {
		const fleet = FLEETS.find({ state, id: deal.fleet })
		return fleet === undefined ? { accepted: false, reason: "unknown-fleet" } : accepted(ENCLAVE_FOUNDING.check({ state, empire, fleet }))
	}
	const record = ACTOR_ROSTER.recordOf({ state, empire: enclave })
	if (record?.kind !== "enclave") return { accepted: false, reason: "unknown-enclave" }
	if (!RELATIONS.hasContact({ state, a: empire, b: enclave })) return { accepted: false, reason: "no-contact" }
	return accepted(checkDeal({ state, empire, enclave, type: record.type as EnclaveType, deal }))
}

function apply({ state, command }: EnclaveParams): void {
	const { empire, enclave, deal } = command
	if (deal.kind === "found") ENCLAVE_FOUNDING.found({ state, empire, fleet: FLEETS.find({ state, id: deal.fleet })! })
	else if (deal.kind === "offer") ENCLAVE_OFFERS.buy({ state, empire, enclave, row: ENCLAVE_OFFERS.row({ id: deal.offer })! })
	else if (deal.kind === "hire") MERCENARIES.hire({ state, empire, enclave, fleet: FLEETS.find({ state, id: deal.fleet })! })
	else MERCENARIES.extend({ state, empire, contract: state.actors.enclaves.contracts.find((entry) => entry.id === deal.contract)! })
}

function month({ state }: StateRef): void {
	ENCLAVE_OFFERS.month({ state })
	MERCENARIES.month({ state })
}

export const ENCLAVES = { validate, apply, place: ENCLAVE_PLACEMENT.place, month, modifierSource: ENCLAVE_OFFERS.modifierSource }
