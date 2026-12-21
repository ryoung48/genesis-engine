import type { Candidate, EmpireRef, Leader } from "@/model/starreach/leaders/types"
import type {
	BellParams,
	DrawAgedParams,
	DrawParams,
	EnlistParams,
	EthicParams,
	FillParams,
	NameParams,
	RefreshParams,
} from "@/model/starreach/leaders/pool/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { UNPLUGGED_IDENTITY } from "@/model/starreach/unplugged/identity"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { LeaderClassId } from "@/model/starreach/tables/types"
import { NEGATIVES } from "@/model/starreach/leaders/negatives"
import { PROGRESSION } from "@/model/starreach/leaders/progression"

const CLASSES: readonly LeaderClassId[] = ["commander", "official", "scientist"]
const CONSTANTS = TABLES.leaderClasses().constants[0]

function name({ rng }: NameParams): string {
	const text = TABLES.leaderText()
	const given = rng.choice(text.givenStarts) + rng.choice(text.givenEnds)
	const family = rng.choice(text.familyStarts) + rng.choice(text.familyEnds)
	return `${given} ${family}`
}

function ethic({ state, empire, rng }: EthicParams): string {
	const totals = new Map<string, number>()
	for (const colony of state.colonies) {
		if (colony.empire !== empire) continue
		for (const group of colony.groups.filter((entry) => entry.ethic !== "")) totals.set(group.ethic, (totals.get(group.ethic) ?? 0) + group.count)
	}
	const options = [...totals].map(([id, count]) => ({ v: id, w: count }))
	return rng.weightedChoice(options) ?? state.governments[empire]?.ethics[0] ?? ""
}

function bellAge({ rng, min, max }: BellParams): number {
	return (rng.uniform(min, max) + rng.uniform(min, max)) / 2
}

function drawAged({ state, empire, class: leaderClass, rng, minAge, maxAge }: DrawAgedParams): Candidate {
	const age = bellAge({ rng, min: minAge, max: maxAge })
	const leaderEthic = ethic({ state, empire, rng })
	const subject = { class: leaderClass, ethic: leaderEthic, traits: [] as string[], level: 1, assignment: { kind: "none" } as const, council: "", isRuler: false, isHeir: false, isNode: false }
	return {
		name: name({ rng }),
		class: leaderClass,
		ethic: leaderEthic,
		birthDay: state.day - Math.round(age * PROGRESSION.DAYS_PER_YEAR),
		traits: PROGRESSION.drawTraits({ state, empire, subject, tier: "basic", rng, count: TABLES.leaderClasses().classes.find((row) => row.id === leaderClass)!.maxTraitPoints }),
		pendingNegative: NEGATIVES.roll({ rng }),
	}
}

function draw(params: DrawParams): Candidate {
	return drawAged({ ...params, minAge: CONSTANTS.leaderAgeMin, maxAge: CONSTANTS.leaderAgeMax })
}

function drawHeir(params: DrawParams): Candidate {
	return drawAged({ ...params, minAge: CONSTANTS.leaderAgeHeirMin, maxAge: CONSTANTS.leaderAgeHeirMax })
}

function enlist({ state, empire, candidate, isHeir }: EnlistParams): Leader {
	const leaders = state.leaders[empire]!
	const leader: Leader = {
		...candidate,
		id: leaders.nextId,
		level: 1,
		xp: 0,
		offer: [],
		assignment: { kind: "none" },
		council: "",
		isRuler: false,
		isHeir,
		isNode: false,
		engaged: false,
		battleKills: 0,
	}
	leaders.nextId += 1
	const unplugged = leader.class === "commander" ? UNPLUGGED_IDENTITY.commanderTrait({ state, empire }) : undefined
	if (unplugged !== undefined) leader.traits = [...leader.traits, unplugged]
	leaders.roster.push(leader)
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	const skill = Math.round((mods["leader-initial-skill"] ?? 0) + (leader.class === "scientist" ? 0 : (mods[`leader-initial-skill:${leader.class}`] ?? 0)))
	if (skill > 0) PROGRESSION.award({ state, empire, leader, amount: PROGRESSION.XP_THRESHOLDS[Math.min(skill, PROGRESSION.XP_THRESHOLDS.length) - 1]!, choices: PROGRESSION.choices({ state, empire }), rng: STATE.rng({ state }) })
	return leader
}

function size({ state, empire }: EmpireRef): number {
	const bonus = MODIFIERS.of({ state, scope: { kind: "empire", empire } })["leader-pool"] ?? 0
	return Math.max(0, CONSTANTS.leaderPoolSize + bonus)
}

function fill({ state, empire, rng }: FillParams): void {
	const pools = state.leaders[empire]!.pools
	const target = size({ state, empire })
	for (const leaderClass of CLASSES) {
		while (pools[leaderClass].length < target) pools[leaderClass].push(draw({ state, empire, class: leaderClass, rng }))
	}
}

function refresh({ state, empire, rng }: RefreshParams): void {
	const leaders = state.leaders[empire]!
	for (const leaderClass of CLASSES) leaders.pools[leaderClass] = []
	fill({ state, empire, rng })
	leaders.poolRefreshDay = state.day + CONSTANTS.leaderPoolRefreshTime
}

export const POOL = { CLASSES, draw, drawHeir, enlist, fill, refresh, size }
