import { CONDITIONS } from "@/model/starreach/conditions"
import { COHESION } from "@/model/starreach/diplomacy/federations/cohesion"
import { FEDERATION_FLEET } from "@/model/starreach/diplomacy/federations/fleet"
import { LAWS } from "@/model/starreach/diplomacy/federations/laws"
import { FEDERATION_PERKS } from "@/model/starreach/diplomacy/federations/perks"
import type {
	CreateRef,
	DepartureRef,
	EmpireRef,
	Federation,
	MemberRef,
	PairRef,
	WarRef,
} from "@/model/starreach/diplomacy/federations/types"
import { SUCCESSION } from "@/model/starreach/diplomacy/federations/succession"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { OFFERS } from "@/model/starreach/research/offers"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.federations()
const CONSTANTS = TABLE.constants[0]
const BROKE_FEDERATION = "broke-federation"
const JOIN_MALUS_KEY = "join-malus"

function of({ state, empire }: EmpireRef): Federation | undefined {
	return state.federations.list.find((federation) => federation.members.includes(empire))
}

function sameFederation({ state, a, b }: PairRef): boolean {
	return of({ state, empire: a })?.members.includes(b) ?? false
}

function canDeclareWar({ state, attacker, defender }: WarRef): boolean {
	return !sameFederation({ state, a: attacker, b: defender })
}

function allowedTypes({ state, empire }: EmpireRef): string[] {
	const context = OFFERS.context({ state, empire })
	return TABLE.types.filter((row) => !row.eventOnly && CONDITIONS.evaluate({ predicate: row.potential, context })).map((row) => row.id)
}

function linkTo({ state, federation, empire }: MemberRef): void {
	for (const member of federation.members) RELATIONS.add({ state, kind: "federation", from: empire, to: member })
}

function unlink({ state, federation, empire }: MemberRef): void {
	for (const member of federation.members) RELATIONS.remove({ state, kind: "federation", from: empire, to: member })
}

function create({ state, type, founder, partner }: CreateRef): Federation {
	const federation: Federation = {
		id: state.federations.nextId,
		type,
		members: [founder],
		president: founder,
		presidentSince: state.day,
		served: [founder],
		cohesion: 0,
		experience: 0,
		founded: state.day,
		laws: {},
		cooldowns: {},
		flags: {},
		rules: {},
		blocked: {},
	}
	LAWS.setUp({ state, federation })
	state.federations.nextId += 1
	state.federations.list.push(federation)
	join({ state, federation, empire: partner })
	return federation
}

function join({ state, federation, empire }: MemberRef): void {
	if (federation.members.length >= CONSTANTS.freeMembers) {
		const malus = 1 + FEDERATION_PERKS.federationValue({ federation, key: JOIN_MALUS_KEY })
		COHESION.add({ federation, amount: CONSTANTS.federationJoinCohesionPenalty * malus })
	}
	linkTo({ state, federation, empire })
	federation.members.push(empire)
}

function depart({ state, federation, empire, how }: DepartureRef): void {
	FEDERATION_FLEET.release({ state, federation, empire })
	federation.members = federation.members.filter((member) => member !== empire)
	unlink({ state, federation, empire })
	federation.served = federation.served.filter((member) => member !== empire)
	if (how === "left") for (const member of federation.members) OPINION.add({ state, holder: member, target: empire, modifier: BROKE_FEDERATION })
	COHESION.add({ federation, amount: CONSTANTS.federationLeaveCohesionPenalty })
	if (federation.members.length < CONSTANTS.minMembers) {
		for (const member of federation.members) FEDERATION_FLEET.release({ state, federation, empire: member })
		state.federations.list = state.federations.list.filter((candidate) => candidate !== federation)
	} else if (federation.president === empire) SUCCESSION.elect({ state, federation })
}

function month({ state }: StepParams): void {
	for (const federation of [...state.federations.list]) {
		COHESION.step({ state, federation })
		SUCCESSION.step({ state, federation })
	}
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Federation perks", source: FEDERATION_PERKS.modifierSource }],
	aiSteps: [],
	monthlySteps: [month, FEDERATION_FLEET.month],
	generationSteps: [],
}

export const FEDERATIONS = {
	registration,
	setPowerRule: SUCCESSION.setPowerRule,
	of,
	canDeclareWar,
	allowedTypes,
	create,
	join,
	depart,
}
