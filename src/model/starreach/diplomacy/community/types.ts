import type { Stance } from "@/model/starreach/diplomacy/community/resolutions/types"
import type { GameState } from "@/model/starreach/state/types"

export type ActiveResolution = {
	id: string
	proposer: number
	day: number
	target: number
}

export type FavorCall = {
	from: number
	count: number
}

export type Favor = {
	holder: number
	from: number
	amount: number
}

export type CastVote = {
	empire: number
	stance: Stance
	day: number
	favors: FavorCall[]
}

export type Proposal = {
	id: string
	proposer: number
	day: number
	target: number
	frozenUntil: number
	votes: CastVote[]
}

export type Floor = {
	id: string
	proposer: number
	day: number
	endDay: number
	vetoer: number
	target: number
	votes: CastVote[]
}

export type EmergencyUse = {
	empire: number
	day: number
}

export type GlobalFlag = {
	flag: string
	until: number
}

export type Formation = {
	begun: boolean
	failed: boolean
	voteDay: number
	retryDay: number
	inviteDay: number
	ayes: number[]
	nays: number[]
}

export type Custodian = {
	empire: number
	since: number
	termEnd: number
	extended: boolean
}

export type GovernmentBackup = {
	name: string
	ethics: string[]
	authority: string
	civics: string[]
}

export type Emperor = {
	empire: number
	since: number
	authority: number
	charter: number
	backup: GovernmentBackup | null
	exitsDone: boolean
}

export type Stalled = {
	empire: number
	from: number
	until: number
}

export type Denunciation = {
	empire: number
	until: number
}

export type ResolutionOutcome = "passed" | "failed" | "vetoed"

export type ResolutionRecord = {
	id: string
	proposer: number
	day: number
	outcome: ResolutionOutcome
	target: number
	support: number
	oppose: number
	abstain: number
	vetoer: number
}

export type ResolutionFlag = {
	empire: number
	flag: string
	until: number
}

export type WeightEffect = {
	empire: number
	value: number
	until: number
}

export type Departure = {
	empire: number
	day: number
}

export type VetoUse = {
	empire: number
	day: number
}

export type CategoryUse = {
	category: string
	day: number
}

export type CrisisDeclaration = {
	target: number
	kind: "declare" | "repeal" | "crusade"
}

export type Breach = {
	empire: number
	ids: string[]
}

export type CommunityState = {
	formed: boolean
	formedDay: number
	members: number[]
	council: number[]
	active: ActiveResolution[]
	queue: Proposal[]
	floor: Floor | null
	nextSessionDay: number
	emergencies: EmergencyUse[]
	sessions: number
	vetoed: number[]
	history: ResolutionRecord[]
	flags: ResolutionFlag[]
	weightEffects: WeightEffect[]
	departures: Departure[]
	vetoes: VetoUse[]
	categoryUses: CategoryUse[]
	breaches: Breach[]
	declarations: CrisisDeclaration[]
	globalFlags: GlobalFlag[] // M51
	councilSize: number
	councilVeto: boolean
	permanent: number[]
	ranking: number[]
	denounced: Denunciation[]
	immune: number
	custodian: Custodian
	emperor: Emperor
	favors: Favor[]
	stalled: Stalled[]
	warCursor: number
	paxPending: boolean
	warsSeen: number
	formation: Formation
	focusActive: string[]
	focusDone: string[]
	revision: number
}

export type StateRef = {
	state: GameState
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type ResolutionRef = {
	state: GameState
	id: string
}

export type ProposalRef = {
	state: GameState
	empire: number
	id: string
}

export type CommunityRejection =
	| "invalid-empire"
	| "not-formed"
	| "already-member"
	| "not-member"
	| "unwilling"
	| "is-subject"
	| "left-recently"
	| "no-contact"
	| "unaffordable"
	| "already-pending"
	| "already-proposed"
	| "session-in-progress"
	| "session-not-running"
	| "no-recess"
	| "not-queued"
	| "not-proposer"
	| "own-resolution"
	| "frozen"
	| "emergency-cooldown"
	| "too-early"
	| "cannot-change-vote"
	| "no-custodian"
	| "unknown-resolution"
	| "resolution-unavailable"
	| "category-cooldown"
	| "no-floor"
	| "not-councilor"
	| "own-proposal"
	| "already-vetoed"
	| "veto-used"
	| "veto-cooldown"
	| "invalid-target"
	| "no-stand"
	| "no-favors"
	| "favor-cap"

export type JoinCommunityCommand = {
	kind: "join-community"
	empire: number
}

export type LeaveCommunityCommand = {
	kind: "leave-community"
	empire: number
}

export type ProposeResolutionCommand = {
	kind: "propose-resolution"
	empire: number
	resolution: string
	target: number
}

export type VetoResolutionCommand = {
	kind: "veto-resolution"
	empire: number
}

export type VoteResolutionCommand = {
	kind: "vote-resolution"
	empire: number
	resolution: string
	stance: Stance
}

export type WithdrawResolutionCommand = {
	kind: "withdraw-resolution"
	empire: number
}

export type EmergencyMeasureCommand = {
	kind: "emergency-measure"
	empire: number
	resolution: string
}

export type FreezeResolutionCommand = {
	kind: "freeze-resolution"
	empire: number
	resolution: string
}

export type EndSessionCommand = {
	kind: "end-session"
	empire: number
}

export type CallInFavorCommand = {
	kind: "call-in-favor"
	empire: number
	resolution: string
	from: number
	count: number
}

export type CommunityCommand =
	| JoinCommunityCommand
	| LeaveCommunityCommand
	| ProposeResolutionCommand
	| VetoResolutionCommand
	| VoteResolutionCommand
	| WithdrawResolutionCommand
	| EmergencyMeasureCommand
	| FreezeResolutionCommand
	| EndSessionCommand
	| CallInFavorCommand

export type CommunityResult = { accepted: true } | { accepted: false; reason: CommunityRejection }

export type CommunityParams = {
	state: GameState
	command: CommunityCommand
}
