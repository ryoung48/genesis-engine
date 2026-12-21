import { TEXT } from "@/model/shared/text"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import type {
	ArticleParams,
	BodyPhraseParams,
	FillParams,
	OptionLabelParams,
	OutcomeParams,
	PickParams,
	RecapParams,
	SentenceParams,
	SlotValues,
	SlotsParams,
	TextRef,
} from "@/model/starreach/events/text/types"
import { EVENT_TEMPLATES } from "@/model/starreach/events/templates"
import { BODIES } from "@/model/starreach/generation/bodies"
import { NAMES } from "@/model/starreach/names"
import { TABLES } from "@/model/starreach/tables"

const PHRASES = TABLES.eventPhrases()
const SUBJECTS = new Map(PHRASES.subjects.map((subject) => [subject.id, subject]))
const SLOT = /\{(\w+)\}/g
const VOWELS = "aeiou"
const CHOSEN_PREFIX = "Chosen: "
const SENTENCE_END = /[.!?]$/
const TEAM = "the survey team"
const SITE_DETAIL = "holds the remains of an older age"
const STAR_PREFIX = "star-"
const EXOTIC_STARS: readonly string[] = ["black-hole", "neutron-star", "pulsar"]

function fill({ text, slots }: FillParams): string {
	return text.replace(SLOT, (_match, name: string) => slots[name] ?? "")
}

function article({ word }: ArticleParams): string {
	return VOWELS.includes(word[0]!.toLowerCase()) ? "an" : "a"
}

function bodyPhrase({ state, body }: BodyPhraseParams): string {
	const classId = state.worlds.bodies.classId[body]!
	if (BODIES.isStar({ state, body })) {
		const kind = classId.replace(STAR_PREFIX, "")
		const name = PHRASES.starNames[kind] ?? kind.replaceAll("-", " ")
		return EXOTIC_STARS.includes(kind) ? name : `${name} star`
	}
	const words = classId.replaceAll("-", " ")
	return classId.includes("asteroid") || classId === "gas-giant" ? words : `${words} world`
}

function slotsOf({ state, chain }: SlotsParams): SlotValues {
	const subject = SUBJECTS.get(EVENT_TEMPLATES.of({ id: chain.template }).subject) ?? { id: chain.template, noun: TEXT.words(chain.template), detail: SITE_DETAIL }
	const starClass = state.worlds.systems.starClass[chain.system]!
	const body = chain.body >= 0 ? bodyPhrase({ state, body: chain.body }) : ""
	const leader = state.leaders[chain.empire]?.roster.find((entry) => entry.id === chain.leader)
	return {
		place: NAMES.system({ state, system: chain.system }),
		star: PHRASES.starNames[starClass] ?? starClass.replaceAll("-", " "),
		body,
		bodyArticle: body === "" ? "" : article({ word: body }),
		noun: subject.noun,
		detail: subject.detail,
		article: article({ word: subject.noun }),
		scientist: leader?.name ?? TEAM,
		empire: state.galaxy.empireNames[chain.empire]!,
		other: chain.other >= 0 ? state.galaxy.empireNames[chain.other]! : "",
		species: state.species[chain.empire]!.name,
	}
}

function pick({ state, chain, tag, pool }: PickParams): string {
	return EVENT_ROLLS.rng({ state, key: `text:${chain.id}:${chain.step}:${tag}` }).choice(pool)
}

function line({ state, chain, tag, pool }: PickParams): string {
	return fill({ text: pick({ state, chain, tag, pool }), slots: slotsOf({ state, chain }) })
}

function openingPool({ chain }: Pick<TextRef, "chain">): readonly string[] {
	switch (chain.kind) {
		case "anomaly":
			return PHRASES.anomalyOpenings
		case "archaeology":
			return PHRASES.siteOpenings
		case "first-contact":
			return PHRASES.contactOpenings
		case "project":
			return PHRASES.projectOpenings
	}
}

function notePool({ chain }: Pick<TextRef, "chain">): readonly string[] {
	if (chain.kind === "first-contact") return PHRASES.contactFollowUps
	if (chain.kind === "anomaly" || chain.kind === "project") return PHRASES.followUps
	return EVENT_TEMPLATES.isFinalStage({ chain }) ? PHRASES.finalNotes : PHRASES.stageNotes
}

function presentation({ state, chain }: TextRef): string[] {
	const first = chain.step === 0
	const lead = line({ state, chain, tag: first ? "open" : "note", pool: first ? openingPool({ chain }) : notePool({ chain }) })
	return [lead, line({ state, chain, tag: "ask", pool: PHRASES.questions })]
}

function optionLabel({ state, chain, stance }: OptionLabelParams): string {
	return `${CHOSEN_PREFIX}${pick({ state, chain, tag: `label:${stance}`, pool: PHRASES.stances[stance]! })}`
}

function sentence({ line }: SentenceParams): string {
	const trimmed = line.trim()
	return SENTENCE_END.test(trimmed) ? trimmed : `${trimmed}.`
}

function recap({ lines }: RecapParams): string {
	return lines.map((line) => sentence({ line })).join(" ")
}

function outcome({ state, chain, applied }: OutcomeParams): string {
	const slots = { ...slotsOf({ state, chain }), ...applied.slots }
	return fill({ text: pick({ state, chain, tag: `outcome:${applied.phrase}`, pool: PHRASES.rewards[applied.phrase]! }), slots })
}

function opinion({ state, chain, stance }: OptionLabelParams): string {
	const phrase = stance === "friendly" ? "opinion-warm" : stance === "hostile" ? "opinion-hostile" : "opinion-none"
	return line({ state, chain, tag: phrase, pool: PHRASES.rewards[phrase]! })
}

function failure({ state, chain }: TextRef): string {
	return line({ state, chain, tag: "failure", pool: PHRASES.failures })
}

export const EVENT_TEXT = { fill, presentation, optionLabel, outcome, opinion, failure, recap }
