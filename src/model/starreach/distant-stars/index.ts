import { CONDITIONS } from "@/model/starreach/conditions"
import type {
	ChainParams,
	EventOption,
	FireParams,
	PickParams,
	StoryParams,
} from "@/model/starreach/distant-stars/types"
import { EVENT_MODIFIERS } from "@/model/starreach/events/modifiers"
import { EVENT_PROJECTS } from "@/model/starreach/events/projects"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { EVENT_TEMPLATES } from "@/model/starreach/events/templates"
import { LCLUSTER } from "@/model/starreach/lcluster"
import { SITUATION } from "@/model/starreach/situations"
import type { SituationHandlers } from "@/model/starreach/situations/types"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.distantStars()
const CONSTANTS = TABLE.constants[0]
const EVENTS = new Map(TABLE.events.map((row) => [row.id, row]))
const PROJECTS = new Map(TABLE.projects.map((row) => [row.id, row]))
const MODIFIERS = new Map(TABLE.modifiers.map((row) => [row.id, row]))
const MAX_DEPTH = 6
const OPENING = "lcluster"
const ACTIVATION = "lgate-activation"
const CLUE = "lcluster-clue"
let depth = 0

function handlers({ state, empire }: StoryParams): SituationHandlers {
	const scripted: Record<string, () => void> = {
		"lcluster-clue": () => LCLUSTER.addClue({ state, empire }),
		"lcluster-pop": () => {
			if (
				EVENT_ROLLS.rng({
					state,
					key: `lcluster:pop:${state.day}:${empire}`,
				}).random() < CONSTANTS.popChance
			)
				LCLUSTER.addClue({ state, empire })
		},
	}
	for (const id of PROJECTS.keys())
		scripted[`project:${id}`] = () =>
			EVENT_PROJECTS.startStory({
				state,
				empire,
				id,
				clues: 0,
				system: state.galaxy.homes[empire]!,
				body: -1,
			})
	const events: Record<string, () => void> = {}
	for (const id of EVENTS.keys())
		events[id] = () => fire({ state, empire, event: id })
	const modifiers: Record<string, (days: number) => void> = {}
	for (const [id, row] of MODIFIERS) {
		modifiers[id] = (days) => {
			for (const entry of row.modifiers)
				EVENT_MODIFIERS.add({
					state,
					modifier: {
						empire,
						key: entry.key,
						value: entry.value,
						until: days > 0 ? state.day + days : Number.POSITIVE_INFINITY,
						chain: -1,
					},
				})
		}
	}
	return {
		scripted,
		events,
		flags: {},
		modifiers,
		owner: null,
		scope: null,
		destroy: null,
	}
}

function pick({ state, empire, event, options }: PickParams): EventOption {
	const top = Math.max(...options.map((option) => option.aiWeight))
	const best = options.filter((option) => option.aiWeight === top)
	return best.length === 1
		? best[0]!
		: EVENT_ROLLS.rng({
				state,
				key: `distar:option:${event}:${state.day}:${empire}`,
			}).choice(best)
}

function fire({ state, empire, event }: FireParams): void {
	const entry = EVENTS.get(event)
	if (entry === undefined || depth >= MAX_DEPTH) return
	const scope = SITUATION.context({ state, empire })
	if (!CONDITIONS.evaluate({ predicate: entry.when, context: scope })) return
	const bound = handlers({ state, empire })
	depth += 1
	try {
		SITUATION.run({
			state,
			ops: entry.immediate,
			empire,
			scale: 1,
			handlers: bound,
		})
		const options = entry.options.filter((option) =>
			CONDITIONS.evaluate({ predicate: option.when, context: scope }),
		)
		if (options.length > 0)
			SITUATION.run({
				state,
				ops: pick({ state, empire, event, options }).ops,
				empire,
				scale: 1,
				handlers: bound,
			})
		SITUATION.run({
			state,
			ops: entry.after,
			empire,
			scale: 1,
			handlers: bound,
		})
	} finally {
		depth -= 1
	}
}

function categoryOf({ state, chain }: ChainParams): string {
	return chain.body < 0
		? ""
		: state.worlds.systems.specialOps[chain.body]?.anomaly || chain.template
}

function resolved({ state, chain }: ChainParams): void {
	if (chain.empire < 0 || !EVENT_TEMPLATES.lastStep({ chain })) return
	if (chain.kind === "project") {
		if (chain.template === CLUE)
			LCLUSTER.addClue({ state, empire: chain.empire })
		else if (chain.template === ACTIVATION)
			LCLUSTER.researched({ state, empire: chain.empire })
		else if (chain.template === OPENING)
			LCLUSTER.open({ state, empire: chain.empire })
		else
			for (const event of PROJECTS.get(chain.template)?.success ?? [])
				fire({ state, empire: chain.empire, event })
		return
	}
	if (chain.kind !== "anomaly") return
	const category = TABLES.distantCategory(categoryOf({ state, chain }))
	if (category !== undefined)
		fire({ state, empire: chain.empire, event: category.event })
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [],
	generationSteps: [],
}

export const DISTANT_STARS = { registration, resolved }
