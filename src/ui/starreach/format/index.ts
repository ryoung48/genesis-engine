import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { CELLS } from "@/model/starreach/panels/cells"
import { TEXT } from "@/model/shared/text"
import type { CalendarDate } from "@/model/starreach/tick/types"
import { rgbToCss } from "@/ui/genesis/shared/ui-format"
import type { ColorParams, ExplainLineParams, FleetTitleParams, LogLineParams, NameParams, NetTone, NetToneParams, WarNameParams } from "@/ui/starreach/format/types"

const NO_EMPIRE = -1

function date(value: CalendarDate): string {
	return CELLS.calendar(value)
}

function day(value: number): string {
	return CELLS.date({ day: value })
}

function empireColor({ map, empire }: ColorParams): string {
	const base = empire * 3
	return rgbToCss([map.empireColors[base]!, map.empireColors[base + 1]!, map.empireColors[base + 2]!])
}

function empireName({ map, empire }: NameParams): string {
	return empire === NO_EMPIRE ? "none" : (map.empireNames[empire] ?? `Empire ${empire}`)
}

function warName({ map, war }: WarNameParams): string {
	return `${empireName({ map, empire: war.attacker })} vs ${empireName({ map, empire: war.defender })} (${day(war.start).slice(0, 4)})`
}

function explainLine({ line }: ExplainLineParams): string {
	return CELLS.signed(line.value)
}

function logLine({ map, entry }: LogLineParams): string {
	const actor = empireName({ map, empire: entry.empire })
	const other = empireName({ map, empire: entry.other })
	const detail = entry.detail === "" ? "" : ` (${TEXT.words(entry.detail)})`
	switch (entry.kind) {
		case "war-declared":
			return `${actor} declared war on ${other}${detail}`
		case "war-ended":
			return `War ended: ${actor} against ${other}${detail}`
		case "colony-founded":
			return `${actor} founded a colony${detail}`
		case "colony-taken":
			return `${actor} took a colony from ${other}`
		case "ruler-changed":
			return `${actor} has a new ruler${detail}`
		case "federation-formed":
			return `${actor} formed a federation${detail}`
		case "federation-dissolved":
			return `A federation of ${actor} dissolved`
		case "pact-formed":
			return `${actor} and ${other} signed ${RELATIONS.pactName({ kind: entry.detail })}`
		case "pact-ended":
			return `${actor} and ${other} ended ${RELATIONS.pactName({ kind: entry.detail })}`
		case "megastructure-built":
			return `${actor} finished a megastructure${detail}`
		case "revolt-ended":
			return `A revolt in ${actor} ended${detail}`
		case "event-chain":
			return `${actor}: ${entry.detail}`
		case "resolution":
			return `${actor} proposed the resolution ${entry.detail}`
		case "awakening":
			return `${actor} awakened`
		case "crisis":
			return `Crisis: ${TEXT.words(entry.detail)}`
		case "victory":
			return `${actor} won the score race`
		case "relic-found":
			return `${actor} found a relic${detail}`
		case "relic-activated":
			return `${actor} activated a relic${detail}`
		case "relic-taken":
			return `${actor} took a relic from ${other}${detail}`
	}
}

function netTone({ value }: NetToneParams): NetTone {
	if (value > 0) return "good"
	if (value < 0) return "bad"
	return "flat"
}

const fleetNames = { military: "Military fleet", transport: "Army transport", colony: "Colony ship", survey: "Science ship", construction: "Construction ship" }

function fleetTitle({ role, title }: FleetTitleParams): string {
	return (role === "military" ? title : null) ?? fleetNames[role]
}

function workColor(role: import("@/model/starreach/fleets/types").FleetRole) {
	return role === "survey" ? "#67deff" : "#ffbd53"
}

export const FORMAT = { workColor, fleetTitle, date, day, empireColor, empireName, warName, explainLine, logLine, netTone }
