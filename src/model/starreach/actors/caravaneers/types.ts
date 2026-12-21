import type { GameState } from "@/model/starreach/state/types"

export type CaravanIndex = 1 | 2 | 3

export type CaravanPhase = "docked" | "touring" | "returning"

export type CaravanFleet = {
	index: CaravanIndex
	fleet: number
	launchDay: number
	phase: CaravanPhase
	queue: number[]
	nextTour: number
}

export type CaravanVisit = { empire: number; fleet: CaravanIndex; day: number }

export type CaravanOffer = {
	empire: number
	fleet: CaravanIndex
	deal: string
	cost: string
	product: string
	until: number
	handled: boolean
}

export type CaravanTimed = { empire: number; modifier: string; until: number }

export type CaravanFlag = { empire: number; flag: string }

export type CaravanWallet = {
	empire: number
	coinz: number
	boxes: number
	buying: boolean
	boxCost: number
	boxReadyDay: number
}

export type CaravaneersState = {
	home: number
	fleets: CaravanFleet[]
	contacted: { empire: number; fleet: CaravanIndex }[]
	visits: CaravanVisit[]
	offers: CaravanOffer[]
	timed: CaravanTimed[]
	flags: CaravanFlag[]
	wallets: CaravanWallet[]
	galatronOwner: number
	stats: { visits: number; contacts: number; deals: number; boxes: number; spins: number }
}

export type CaravanOp =
	| { op: "take"; fleet: CaravanIndex }
	| { op: "decline"; fleet: CaravanIndex }
	| { op: "deploy"; decision: string }
	| { op: "coinz"; package: number }
	| { op: "slots" }
	| { op: "lootbox" }

export type CaravanCommand = {
	kind: "caravan"
	empire: number
	op: CaravanOp
}

export type CaravanRejection =
	| "invalid-empire"
	| "no-home"
	| "no-contact"
	| "no-offer"
	| "unaffordable"
	| "not-allowed"
	| "unknown-decision"
	| "not-ready"
	| "box-cooldown"

export type CaravanResult = { accepted: true } | { accepted: false; reason: CaravanRejection }

export type CaravanParams = {
	state: GameState
	command: CaravanCommand
}

export type StateRef = { state: GameState }

export type EmpireRef = StateRef & { empire: number }

export type FleetRef = StateRef & { caravan: CaravanFleet }

export type VisitRef = EmpireRef & { fleet: CaravanIndex }
