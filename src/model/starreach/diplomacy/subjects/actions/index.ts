import { SUBJECTS } from "@/model/starreach/diplomacy/subjects"
import { EVOPRED } from "@/model/starreach/evolutionary-predators" // M36
import { SUBJECT_AGREEMENTS } from "@/model/starreach/diplomacy/subjects/agreements"
import { HOLDINGS } from "@/model/starreach/diplomacy/subjects/holdings"
import type { SubjectParams } from "@/model/starreach/diplomacy/subjects/actions/types"
import { SUBJECT_INTEGRATION } from "@/model/starreach/diplomacy/subjects/integration"
import { SUBJECT_OFFERS } from "@/model/starreach/diplomacy/subjects/offers"
import type { SubjectResult } from "@/model/starreach/diplomacy/subjects/types"

function validate({ state, command }: SubjectParams): SubjectResult {
	switch (command.kind) {
		case "offer-subjugation": {
			const { reason } = SUBJECT_OFFERS.evaluate({ state, overlord: command.empire, target: command.target, preset: command.preset })
			return reason === null ? { accepted: true } : { accepted: false, reason }
		}
		case "integrate-subject":
			return SUBJECT_INTEGRATION.validate({ state, overlord: command.empire, subject: command.target })
		case "renegotiate-subject":
			return SUBJECT_AGREEMENTS.validate({ state, overlord: command.empire, subject: command.target, preset: command.preset })
		case "build-holding":
			return HOLDINGS.validate({ state, overlord: command.empire, subject: command.target, colony: command.colony, holding: command.holding })
		case "set-subject-tithe":
			return EVOPRED.validateTithe({ state, overlord: command.empire, subject: command.target, gives: command.gives })
	}
}

function apply({ state, command }: SubjectParams): void {
	switch (command.kind) {
		case "offer-subjugation":
			SUBJECTS.create({ state, overlord: command.empire, subject: command.target, preset: command.preset })
			return
		case "integrate-subject":
			SUBJECT_INTEGRATION.start({ state, subject: command.target })
			return
		case "renegotiate-subject":
			SUBJECT_AGREEMENTS.apply({ state, subject: command.target, preset: command.preset })
			return
		case "build-holding":
			HOLDINGS.build({ state, overlord: command.empire, subject: command.target, colony: command.colony, holding: command.holding })
			return
		case "set-subject-tithe":
			EVOPRED.setTithe({ state, subject: command.target, gives: command.gives })
			return
	}
}

export const SUBJECT_ACTIONS = { validate, apply }
