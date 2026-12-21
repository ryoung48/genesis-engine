import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ARCHAEOLOGY } from "@/model/starreach/archaeology"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { DISCOVERY } from "@/model/starreach/events/discovery"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import type {
	BodyRollParams,
	ChanceParams,
	CreateSiteParams,
	MeetingPlaceParams,
	NewChainParams,
	OpenSiteParams,
	PairParams,
	PityParams,
	PlaceSitesParams,
	RolledParams,
} from "@/model/starreach/events/spawn/types"
import { EVENT_TEMPLATES } from "@/model/starreach/events/templates"
import { EVENT_TEXT } from "@/model/starreach/events/text"
import type {
	Chain,
	StateRef,
	SurveyedParams,
} from "@/model/starreach/events/types"
import { FLEETS } from "@/model/starreach/fleets"
import { BODIES } from "@/model/starreach/generation/bodies"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TABLES } from "@/model/starreach/tables"

const RULES = TABLES.eventRules()
const CONSTANTS = RULES.constants[0]
const REMOVED_CLASS = "removed"
const NO_INDEX = -1

function isRolled({ state, body }: RolledParams): boolean {
	return state.events.rolled[body] === 1
}

function markRolled({ state, body }: RolledParams): void {
	const { rolled } = state.events
	if (rolled.length <= body) {
		const grown = new Uint8Array(state.worlds.bodies.count)
		grown.set(rolled)
		state.events.rolled = grown
	}
	state.events.rolled[body] = 1
}

function blank({
	state,
	kind,
	empire,
	other,
	system,
	body,
	rng,
}: NewChainParams): Chain {
	const chain: Chain = {
		id: state.events.nextChain,
		kind,
		template:
			kind === "anomaly" || kind === "archaeology"
				? ""
				: rng.choice(EVENT_TEMPLATES.ofKind({ kind })).id,
		empire,
		other,
		system,
		body,
		level: 1,
		phase: "found",
		step: 0,
		stages: 1,
		difficulties: [],
		progress: 0,
		timer: 0,
		clues: 0,
		leader: NO_INDEX,
		ship: NO_INDEX,
		stance: "",
		lines: [],
		rewards: [],
	}
	state.events.nextChain += 1
	return chain
}

function pityOf({ state, empire }: PityParams): number {
	return state.events.pity[String(empire)] ?? 0
}

function anomalyChance({ state, empire, system, ship }: ChanceParams): number {
	const base =
		CONSTANTS.spawnChance + pityOf({ state, empire }) * CONSTANTS.spawnIncrement
	const surveyor =
		ship !== undefined
			? FLEETS.find({ state, id: ship })
			: FLEETS.ofRole({ state, empire, role: "survey" }).find(
					(fleet) => fleet.system === system,
				)
	const mods =
		surveyor === undefined
			? MODIFIERS.of({ state, scope: { kind: "empire", empire } })
			: FLEETS.modifiersOf({ state, fleet: surveyor })
	const mult = Math.max(0, 1 + (mods["anomaly-chance"] ?? 0))
	return Math.min(1, base * mult)
}

function rollAnomaly(params: BodyRollParams): void {
	const { state, empire, system, body, rng } = params
	if (rng.random() >= anomalyChance(params)) {
		state.events.pity[String(empire)] = pityOf({ state, empire }) + 1
		return
	}
	const category = DISCOVERY.select(params)
	if (!category) return
	state.events.pity[String(empire)] = 0
	const chain = blank({
		state,
		kind: "anomaly",
		empire,
		other: NO_INDEX,
		system,
		body,
		rng,
	})
	chain.level = category.level
	chain.template = category.id
	DISCOVERY.spawn({ state, chain })
	state.events.chains.push(chain)
}

function studyChain({
	state,
	empire,
	system,
	body,
	rng,
}: BodyRollParams): boolean {
	const ops = state.worlds.systems.specialOps[body]
	if (ops === undefined) return false
	if (ops.anomaly === "") return ops.noAnomaly
	const chain = blank({
		state,
		kind: "anomaly",
		empire,
		other: NO_INDEX,
		system,
		body,
		rng,
	})
	chain.template = ops.anomaly
	chain.level = Math.min(
		EVENT_TEMPLATES.MAX_LEVEL,
		Math.max(1, ops.anomalyLevel),
	)
	DISCOVERY.spawn({ state, chain })
	state.events.chains.push(chain)
	return true
}

function openSite({
	state,
	empire,
	system,
	body,
	row,
	rng,
}: OpenSiteParams): Chain {
	const chain = blank({
		state,
		kind: "archaeology",
		empire,
		other: NO_INDEX,
		system,
		body,
		rng,
	})
	chain.template = row.id
	DISCOVERY.generate({ state, empire, system, body, row, rng, chain })
	state.events.chains.push(chain)
	return chain
}

function createSite({
	state,
	empire,
	site,
	system,
	body,
	rng,
}: CreateSiteParams): boolean {
	const row = ARCHAEOLOGY.row({ id: site })
	if (
		row === undefined ||
		state.events.chains.some(
			(chain) => chain.kind === "archaeology" && chain.body === body,
		)
	)
		return false
	openSite({ state, empire, system, body, row, rng })
	return true
}

function rollSite(params: BodyRollParams): boolean {
	const { state, body, rng, empire } = params
	const flags = state.worlds.systems.specialOps[body]?.flags ?? []
	if (
		BODIES.isStar({ state, body }) ||
		flags.some(
			(flag) => flag.replaceAll("_", "-") === "suppress-archaeological-sites",
		) ||
		state.worlds.deposits.deposits[body]?.some((id) =>
			/^trade-value-([1-9]|10)$/.test(id),
		)
	)
		return false
	if (rng.random() >= ARCHAEOLOGY.surveyChance(params)) return false
	const row = ARCHAEOLOGY.pick(params)
	if (row) {
		openSite({ ...params, row })
		ARCHAEOLOGY.markFound({ state, empire })
	}
	return true
}

function placeSites({ state, empire, system, rng }: PlaceSitesParams): void {
	for (const placed of ARCHAEOLOGY.placed({ state, system }))
		createSite({
			state,
			empire,
			site: placed.row.id,
			system,
			body: placed.body,
			rng,
		})
}

function surveyBody(params: BodyRollParams) {
	const { state, body } = params
	if (state.worlds.bodies.classId[body] === REMOVED_CLASS || isRolled(params))
		return
	markRolled(params)
	if (
		state.events.chains.some(
			(c) =>
				c.body === body && (c.kind === "archaeology" || c.kind === "anomaly"),
		)
	)
		return
	if (studyChain(params) || rollSite(params)) return
	rollAnomaly(params)
}

function surveyed({ state, surveyed: completed }: SurveyedParams) {
	const start = (item: Pick<BodyRollParams, "system" | "empire">) => {
		const { system, empire } = item
		const key = "placed:" + system
		if (state.events.claims[key]) return
		state.events.claims[key] = true
		placeSites({ state, empire, system, rng: EVENT_ROLLS.rng({ state, key }) })
	}
	for (const item of state.events.surveys) {
		start(item)
		surveyBody({
			...item,
			state,
			rng: EVENT_ROLLS.rng({ state, key: "spawn:" + item.body }),
		})
	}
	state.events.surveys.length = 0
	for (const item of completed) {
		start(item)
		for (const body of BODIES.ofSystem({ state, system: item.system })) {
			if (!isRolled({ state, body }))
				surveyBody({
					...item,
					state,
					body,
					rng: EVENT_ROLLS.rng({ state, key: "spawn:" + body }),
				})
		}
	}
}

function meetingPlace({ state, empire, other }: MeetingPlaceParams): number {
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		if (
			state.galaxy.systemOwner[system] === other &&
			KNOWLEDGE.isSurveyed({ state, empire, system })
		)
			return system
	}
	return state.galaxy.homes[other]!
}

function startContact({ state, empire, other }: MeetingPlaceParams): void {
	const rng = EVENT_ROLLS.rng({ state, key: `contact:${empire}:${other}` })
	const chain = blank({
		state,
		kind: "first-contact",
		empire,
		other,
		system: meetingPlace({ state, empire, other }),
		body: NO_INDEX,
		rng,
	})
	chain.level = CONSTANTS.firstContactLevel
	chain.stages = 2
	chain.phase = "awaiting"
	chain.lines = EVENT_TEXT.presentation({ state, chain })
	state.events.chains.push(chain)
}

function meet({ state, a, b }: PairParams): void {
	state.events.contacted.push(`${a}:${b}`)
	startContact({ state, empire: a, other: b })
	startContact({ state, empire: b, other: a })
}

function firstContacts({ state }: StateRef): void {
	const known = new Set(state.events.contacted)
	const count = state.galaxy.homes.length
	for (let a = 0; a < count; a++) {
		for (let b = a + 1; b < count; b++) {
			if (
				RELATIONS.hasContact({ state, a, b }) &&
				!known.has(`${a}:${b}`) &&
				ACTOR_ROSTER.runsAi({ state, empire: a }) &&
				ACTOR_ROSTER.runsAi({ state, empire: b })
			)
				meet({ state, a, b })
		}
	}
}

export const SPAWN = { surveyed, firstContacts, blank, createSite }
