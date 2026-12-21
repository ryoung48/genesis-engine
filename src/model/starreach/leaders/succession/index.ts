import { GOVERNMENT } from "@/model/starreach/government"
import { POOL } from "@/model/starreach/leaders/pool"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import type {
	Candidate,
	CandidatesParams,
	CrownParams,
	ElectParams,
	ElectionWeightParams,
	FreshParams,
	KindParams,
	SuccessionKind,
	SuccessionParams,
} from "@/model/starreach/leaders/succession/types"
import type { Leader } from "@/model/starreach/leaders/types"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.leaderClasses().constants[0]
const NO_TERM = -1
const NO_LIMIT = -1

function authorityRow({ authority }: KindParams) {
	return TABLES.authorities().authorities.find((row) => row.id === authority)
}

function kind({ authority }: KindParams): SuccessionKind {
	const row = authorityRow({ authority })
	if (row?.hasHeir) return "heir"
	return row !== undefined && row.electionType !== "none" && row.electionTermYears !== undefined ? "election" : "life"
}

function fresh({ state, empire, rng, isHeir }: FreshParams): Leader {
	const params = { state, empire, class: "official" as const, rng }
	return POOL.enlist({ state, empire, candidate: isHeir ? POOL.drawHeir(params) : POOL.draw(params), isHeir })
}

function crown({ state, empire, rng, leader, afterElection }: CrownParams): void {
	const government = state.governments[empire]!
	const previous = state.leaders[empire]!.roster.find((candidate) => candidate.isRuler)
	if (previous !== undefined) previous.isRuler = false
	leader.isRuler = true
	leader.isHeir = false
	leader.assignment = { kind: "none" }
	leader.council = ""
	government.rulerId = leader.id
	const years = authorityRow({ authority: government.authority })?.electionTermYears
	government.termEndsDay = NO_TERM
	if (kind({ authority: government.authority }) !== "election" || years === undefined) return
	const mods = GOVERNMENT.modifiers({ government })
	const variance = mods["election-variance"] ?? 0
	const offset = variance ? Math.floor(rng.random() * (2 * variance + 1)) - variance : 0
	const term = Math.max(1, years * (1 + (mods["election-term"] ?? 0)) + offset)
	const window = afterElection ? CONSTANTS.nextElectionMessageDays : 0 // observed: elections are term + 180 days apart, a ruler dying resets the clock to the exact term
	government.termEndsDay = state.day + Math.round(term * PROGRESSION.DAYS_PER_YEAR) + window
}

function ensureHeir({ state, empire, rng }: SuccessionParams): void {
	const government = state.governments[empire]!
	if (kind({ authority: government.authority }) !== "heir") return
	const heir = fresh({ state, empire, rng, isHeir: true })
	government.heirId = heir.id
}

function electionWeight({ leader, support }: ElectionWeightParams): number {
	return support * (1 + CONSTANTS.electionSkillEffect) ** leader.level
}

function eligible({ state, empire, incumbent }: CandidatesParams): Leader[] {
	const government = state.governments[empire]!
	const allowReelection = authorityRow({ authority: government.authority })?.reElectionAllowed ?? false
	return state.leaders[empire]!.roster.filter((leader) => !leader.isHeir && !leader.isNode && (leader.id !== incumbent?.id || allowReelection))
}

function candidates({ state, empire, incumbent }: CandidatesParams): Candidate[] {
	const pool = eligible({ state, empire, incumbent })
	const max = authorityRow({ authority: state.governments[empire]!.authority })?.maxElectionCandidates ?? NO_LIMIT
	const factions = state.factions[empire]?.list ?? []
	const nominated: Candidate[] = []
	for (const faction of factions) {
		const leader = pool.find((entry) => entry.id === faction.leader)
		if (leader !== undefined && !nominated.some((entry) => entry.leader.id === leader.id)) nominated.push({ leader, support: Math.max(CONSTANTS.electionBaseSupport, faction.support) })
	}
	const independents = pool
		.filter((leader) => leader.class === "official" && !nominated.some((entry) => entry.leader.id === leader.id))
		.sort((a, b) => b.level - a.level || a.id - b.id)
		.slice(0, Math.max(0, CONSTANTS.minElectionCandidates - nominated.length))
		.map((leader) => ({ leader, support: CONSTANTS.electionIndependentSupport }))
	const all = [...nominated, ...independents]
	return max > 0 ? all.map((entry, index) => ({ entry, index })).sort((a, b) => b.entry.support - a.entry.support || a.index - b.index).slice(0, max).map(({ entry }) => entry) : all
}

function elect({ state, empire, rng, incumbent }: ElectParams): Leader {
	const pool = candidates({ state, empire, incumbent })
	const winner = rng.weightedChoice(pool.map((entry) => ({ v: entry.leader, w: electionWeight(entry) })))
	return winner ?? fresh({ state, empire, rng, isHeir: false })
}

function lifeSuccessor({ state, empire, rng }: SuccessionParams): Leader {
	const officials = state.leaders[empire]!.roster.filter((leader) => leader.class === "official" && !leader.isHeir && !leader.isRuler && !leader.isNode)
	const top = Math.max(0, ...officials.map((leader) => leader.level))
	const tied = officials.filter((leader) => leader.level === top)
	return tied.length > 0 ? rng.choice(tied) : fresh({ state, empire, rng, isHeir: false })
}

function heirSuccessor({ state, empire, rng }: SuccessionParams): Leader {
	const heir = state.leaders[empire]!.roster.find((leader) => leader.isHeir)
	return heir ?? fresh({ state, empire, rng, isHeir: false })
}

function successor({ state, empire, rng, incumbent }: ElectParams): Leader {
	const { authority } = state.governments[empire]!
	switch (kind({ authority })) {
		case "heir":
			return heirSuccessor({ state, empire, rng })
		case "election":
			return elect({ state, empire, rng, incumbent })
		default:
			return lifeSuccessor({ state, empire, rng })
	}
}

function rulerDied({ state, empire, rng }: SuccessionParams): void {
	const government = state.governments[empire]!
	const heirSuccession = kind({ authority: government.authority }) === "heir"
	const next = successor({ state, empire, rng, incumbent: null })
	crown({ state, empire, rng, leader: next, afterElection: false })
	if (heirSuccession) ensureHeir({ state, empire, rng })
}

function termEnded({ state, empire, rng }: SuccessionParams): void {
	const government = state.governments[empire]!
	if (government.termEndsDay < 0 || state.day < government.termEndsDay) return
	const incumbent = state.leaders[empire]!.roster.find((leader) => leader.id === government.rulerId) ?? null
	crown({ state, empire, rng, leader: elect({ state, empire, rng, incumbent }), afterElection: true })
}

function seed({ state, empire, rng }: SuccessionParams): void {
	const ruler = fresh({ state, empire, rng, isHeir: false })
	crown({ state, empire, rng, leader: ruler, afterElection: false })
	ensureHeir({ state, empire, rng })
}

export const SUCCESSION = { kind, rulerDied, termEnded, seed, ensureHeir, candidates, electionWeight }
