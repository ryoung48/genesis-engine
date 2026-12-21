import type { Species } from "@/model/starreach/species/types"
import type { CaravaneersState } from "@/model/starreach/actors/caravaneers/types" // M31
import type { NomadsState } from "@/model/starreach/nomads/types" // M37
import type { EnclavesState } from "@/model/starreach/actors/enclaves/types"
import type { FaunaState } from "@/model/starreach/actors/fauna/types"

export type ActorKind = "fallen" | "awakened" | "marauder" | "horde" | "guardian" | "crisis" | "fauna" | "enclave" | "caravaneer" | "nomad" // M31 M37

export type ActorRecord = {
	empire: number
	kind: ActorKind
	type: string
	cluster: number
	awakenedDay: number
	decadence: number
	nextDay: number
}

export type NativeKind = "pre-ftl" | "pre-sapient"

export type NativeStatus = "native" | "uplifted" | "integrated" | "invaded" | "empire"

export type NativeModifier = "none" | "breakthrough" | "setback"

export type NativePost = { empire: number; mission: string; months: number; insight: number }

export type NativeSituationType = "pre-ftl-plague" | "pre-ftl-singularity" | "pre-ftl-nwo"

export type NativeSituation = { type: NativeSituationType; empire: number; progress: number; approach: string }

export type Primitive = {
	id: number
	system: number
	body: number
	name: string
	kind: NativeKind
	template: string
	origin: string
	age: number
	progress: number
	modifier: NativeModifier
	modifierMonths: number
	awareness: number
	pops: number
	species: Species
	posts: NativePost[]
	situations: NativeSituation[]
	status: NativeStatus
	owner: number
	enlightened: number
	cooldown: number
	pulseCooldown: number
	disarmed: boolean
}

export type CrisisRecord = {
	empire: number
	type: string
	spawnDay: number
	nextReinforce: number
	defeated: boolean
	taken: { system: number; from: number }[]
	garrison: number[] // M52
	roamers: number[] // M52
	factory: number // M52
}

export type MercSlotStatus = "none" | "available" | "hired" | "rebuilding"

export type MercSlot = {
	status: MercSlotStatus
	until: number
}

export type ClanState = {
	empire: number
	cooldownUntil: number
	slots: MercSlot[]
}

export type RaidPhase = "approach" | "raiding" | "withdrawing"

export type RaidOffer = "first" | "second" | "closed"

export type Raid = {
	clan: number
	target: number
	fleet: number
	tier: number
	fleetRow: number
	hirer: number
	startDay: number
	withdrawDay: number
	system: number
	phase: RaidPhase
	offer: RaidOffer
}

export type MarauderFlagKind = "recently-raided" | "hired-raid-target" | "hired-mercs" | "planet-raided"

export type MarauderFlag = {
	holder: number
	kind: MarauderFlagKind
	until: number
}

export type Mercenary = {
	fleet: number
	clan: number
	slot: number
	hirer: number
	until: number
}

export type KhanStatus = "none" | "alive" | "exiled" | "dead" | "over"

export type KhanState = {
	status: KhanStatus
	record: CrisisRecord
	defeats: number
	fleet: number
	startDay: number
	diesDay: number
	returnDay: number
	splinterDay: number
	noDieUntil: number
	nextAuxiliary: number
	satraps: number[]
}

export type WarInHeavenStatus = "idle" | "rival-waking" | "ongoing" | "ended"

export type WarInHeavenSide = "first" | "rival" | "league"

export type WarInHeavenState = {
	status: WarInHeavenStatus
	first: number
	rival: number
	noWarsUntil: number
	timerUntil: number
	sides: { empire: number; side: WarInHeavenSide }[]
}

export type Bypass = {
	kind: "wormhole" | "gateway" | "relay" | "catapult" | "lgate" | "tunnel" | "entropy" // M25, M46; "entropy" is an unlinked entropy_wormhole end (b -1), M43e
	a: number
	b: number
	active: boolean
}

export type ClassDesign = {
	empire: number
	ship: string
	design: number
}

export type ActorsState = {
	midGameStart: number
	endGameStart: number
	records: ActorRecord[]
	primitives: Primitive[]
	classes: ClassDesign[]
	bypasses: Bypass[]
	crisis: CrisisRecord
	midCrises: CrisisRecord[] // M52
	clans: ClanState[] // M52
	raids: Raid[] // M52
	marauderFlags: MarauderFlag[] // M52
	mercenaries: Mercenary[] // M52
	khan: KhanState // M52
	warInHeaven: WarInHeavenState // M52
	fauna: FaunaState
	enclaves: EnclavesState
	caravaneers: CaravaneersState // M31
	nomads: NomadsState // M37
}
