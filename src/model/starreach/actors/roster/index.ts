import { TEXT } from "@/model/shared/text"
import type { ActorKind, ActorRecord } from "@/model/starreach/actors/types"
import type { EmpireRef, KindSet, NameParams, PairRef, RecordRef } from "@/model/starreach/actors/roster/types"

const AI_KINDS: readonly ActorKind[] = ["awakened", "nomad"] // M37b
const ALWAYS_HOSTILE: readonly ActorKind[] = ["guardian", "crisis"]
const PEACELESS: readonly ActorKind[] = ["crisis", "guardian", "horde"] // M52

const TAGS: Record<ActorKind, string> = {
	fallen: "Fallen empire",
	awakened: "Awakened empire",
	marauder: "Marauders",
	horde: "Horde",
	nomad: "Nomads",
	guardian: "Guardian",
	caravaneer: "Caravaneers",
	fauna: "Space fauna",
	crisis: "Crisis",
	enclave: "Enclave",
}
const TYPED: readonly ActorKind[] = ["fauna", "crisis", "enclave"]
const FAUNA_GROUPS: Record<string, string> = { tiyanki: "pod", crystal: "cluster", drone: "swarm", cloud: "drift" }
const NAMED: readonly ActorKind[] = ["fallen", "awakened", "nomad"]

function recordOf({ state, empire }: EmpireRef): ActorRecord | undefined {
	return state.actors.records.find((record) => record.empire === empire)
}

function kindOf({ state, empire }: EmpireRef): ActorKind | "regular" {
	return recordOf({ state, empire })?.kind ?? "regular"
}

function isActor({ state, empire }: EmpireRef): boolean {
	return recordOf({ state, empire }) !== undefined
}

function runsAi({ state, empire }: EmpireRef): boolean {
	const kind = kindOf({ state, empire })
	return kind === "regular" || AI_KINDS.includes(kind)
}

function oneOf({ state, empire, kinds }: KindSet): boolean {
	const kind = kindOf({ state, empire })
	return kind !== "regular" && kinds.includes(kind)
}

function alwaysHostile({ state, empire }: EmpireRef): boolean {
	return oneOf({ state, empire, kinds: ALWAYS_HOSTILE })
}

function refusesPeace({ state, a, b }: PairRef): boolean {
	return oneOf({ state, empire: a, kinds: PEACELESS }) || oneOf({ state, empire: b, kinds: PEACELESS })
}

function ofKind({ state, kind }: RecordRef): ActorRecord[] {
	return state.actors.records.filter((record) => record.kind === kind)
}

function hasBorders({ state, empire }: EmpireRef): boolean {
	return state.governments[empire]?.nomadic !== true
}

function label({ state, empire }: EmpireRef): string {
	const record = recordOf({ state, empire })
	const name = state.galaxy.empireNames[empire] ?? ""
	return record !== undefined && NAMED.includes(record.kind) ? name + " · " + TAGS[record.kind] : name
}

function name({ kind, type, generated }: NameParams): string {
	if (NAMED.includes(kind)) return generated
	return TYPED.includes(kind) ? TEXT.titleCase(type.replaceAll(/[-_]/g, " ")) : TAGS[kind]
}

function fleetName({ state, empire }: EmpireRef): string | null {
	const record = recordOf({ state, empire })
	if (record === undefined || NAMED.includes(record.kind)) return null
	if (record.kind === "guardian") return TAGS.guardian
	const base = TYPED.includes(record.kind) ? TEXT.titleCase(record.type.replaceAll(/[-_]/g, " ")) : TAGS[record.kind]
	const singular = base.replace(/s$/, "")
	const group = record.kind === "fauna" ? FAUNA_GROUPS[record.type] ?? "pack" : record.kind === "marauder" ? "raiders" : record.kind === "enclave" ? "patrol" : "fleet"
	return singular + " " + group
}

function listed({ state, empire }: EmpireRef): boolean {
	const kind = kindOf({ state, empire })
	return kind === "regular" || NAMED.includes(kind)
}

function holdsNoTerritory({ state, empire }: EmpireRef): boolean {
	const kind = kindOf({ state, empire })
	if (kind === "nomad") return state.actors.nomads.arkships.some((arkship) => arkship.empire === empire) // M37b: a nomad lives on its arkships
	if (kind === "crisis" || kind === "fauna" || kind === "guardian") return state.fleets.fleets.some((fleet) => fleet.empire === empire)
	return false
}

export const ACTOR_ROSTER = { recordOf, kindOf, isActor, runsAi, oneOf, alwaysHostile, refusesPeace, ofKind, holdsNoTerritory, hasBorders, label, name, listed, fleetName }
