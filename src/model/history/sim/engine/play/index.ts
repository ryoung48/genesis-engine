import { ROYAL_MARRIAGE } from "@/model/history/sim/engine/events/diplomacy/marriage"
import { VASSALAGE } from "@/model/history/sim/engine/events/diplomacy/vassalage"
import { PEACE } from "@/model/history/sim/engine/events/peace"
import { TRUCE } from "@/model/history/sim/engine/events/peace/truce"
import { SUCCESSION } from "@/model/history/sim/engine/events/succession"
import { SUCCESSION_SYSTEMS } from "@/model/history/sim/engine/events/succession/systems"
import { WAR } from "@/model/history/sim/engine/events/war"
import { WAR_SCORE } from "@/model/history/sim/engine/events/war/score"
import { FIELDS } from "@/model/history/sim/engine/fields"
import { MILITARY } from "@/model/history/sim/engine/military"
import { DILEMMAS } from "@/model/history/sim/engine/play/dilemmas"
import type {
	PlayActParams,
	PlayAlert,
	PlayFollowParams,
	PlayNeighbor,
	PlayOption,
	PlayRealm,
	PlayRealmParams,
	PlaySchemeParams,
	PlayShareParams,
	PlayStateParams,
	PlayTargetParams,
	PlayView,
	PlayViewParams,
	PlayWar,
	PlayWarParams,
} from "@/model/history/sim/engine/play/types"
import { STATE } from "@/model/history/sim/engine/state"
import { STATE_CLOCK } from "@/model/history/sim/engine/state/clock"
import { STATE_RULERS } from "@/model/history/sim/engine/state/rulers"
import { HEIR_PLAN } from "@/model/history/sim/engine/state/rulers/heirs"

// Game rules, chosen for play and not calibrated against history. A proposal
// can be repeated after a year, attitude scales a marriage's chance, a gift
// costs a quarter of a year's revenue, and a peace offer starts from the
// simulation's own even odds and gets surer the more one-sided the war is.
const RETRY_YEARS = 1
const MARRIAGE_ATTITUDE = {
	RIVAL: 0,
	SUSPICIOUS: 0.2,
	NEUTRAL: 0.5,
	FRIENDLY: 0.8,
	TRUSTED: 1,
}
const GIFT_REVENUE_SHARE = 0.25
const MURDER = { cost: 0.5, chance: 0.3, caught: 0.5 }
const INCITE = { cost: 0.25, chance: 0.5, caught: 0.3, laxity: 0.5 }
const PEACE_EVEN_ODDS = 0.5
const NEXT_ATTITUDE = {
	RIVAL: "SUSPICIOUS",
	SUSPICIOUS: "NEUTRAL",
	NEUTRAL: "FRIENDLY",
	FRIENDLY: "TRUSTED",
	TRUSTED: "TRUSTED",
} as const

const OPEN: PlayOption = { blocked: "", chance: 1 }

function blocked(reason: string): PlayOption {
	return { blocked: reason, chance: 0 }
}

function activeWars({ state, realm }: PlayRealmParams) {
	return [...state.activeWarIds]
		.map((idx) => state.wars[idx])
		.filter((war) => war.attacker === realm || war.defender === realm)
}

function overlordOf({ state, realm }: PlayRealmParams): number {
	return STATE.getRulerRelation({ state, nation: realm })?.ruler ?? -1
}

function describe({ state, realm }: PlayRealmParams): PlayRealm {
	const ruler = STATE_RULERS.has({ state, p: realm })
		? STATE_RULERS.read({ state, p: realm })
		: null
	return {
		realm,
		ruler: ruler && {
			rulerId: ruler.rulerId,
			nameSeed: ruler.nameSeed,
			nameOrigin: ruler.nameOrigin,
			sex: ruler.sex,
			dynasty: ruler.dynasty,
			dynastyOrigin: state.dynastyOrigin.get(ruler.dynasty) ?? ruler.nameOrigin,
		},
		age: ruler
			? Math.floor((state.time - ruler.birthMs) / STATE_CLOCK.yearMs)
			: 0,
		provinces: STATE.getNationProvinces({ state, root: realm }).length,
		soldiers: Math.round(MILITARY.armySize({ state, nation: realm })),
		treasury: Math.round(FIELDS.prov.treasury.get({ state, p: realm })),
		overlord: overlordOf({ state, realm }),
	}
}

function waiting({ state, target }: PlayTargetParams): boolean {
	return (state.player?.retryAt.get(target) ?? 0) > state.time
}

function giftCost({ state }: PlayStateParams): number {
	const realm = state.player?.realm ?? -1
	return Math.round(state.revenueCurrent[realm] * GIFT_REVENUE_SHARE)
}

function warOption({ state, target }: PlayTargetParams): PlayOption {
	const realm = state.player?.realm ?? -1
	if (overlordOf({ state, realm }) >= 0) return blocked("You answer to a liege")
	if (state.regency[realm]) return blocked("Your regents will not go to war")
	const relation = STATE.getRelation({ state, a: realm, b: target })
	if (relation === STATE.rel.WAR) return blocked("Already at war")
	if (relation !== STATE.rel.NONE) return blocked("Bound to you by treaty")
	if (TRUCE.active({ state, a: realm, b: target }))
		return blocked("A truce holds")
	if (activeWars({ state, realm }).some((war) => war.defender === realm))
		return blocked("You are defending your own lands")
	const candidate = WAR.candidates({ state, nation: realm }).find(
		(found) => found.n === target,
	)
	return candidate ? OPEN : blocked("Your armies cannot reach them")
}

function marriageOption({ state, target }: PlayTargetParams): PlayOption {
	const realm = state.player?.realm ?? -1
	if (ROYAL_MARRIAGE.bound({ state, a: realm, b: target }))
		return blocked("Already married into")
	if (!ROYAL_MARRIAGE.eligible({ state, a: realm, b: target }))
		return blocked("No match is possible")
	if (waiting({ state, target })) return blocked("Wait before asking again")
	const attitude = STATE.getDisposition({ state, a: realm, b: target })
	return {
		blocked: "",
		chance:
			MARRIAGE_ATTITUDE[attitude] *
			ROYAL_MARRIAGE.acceptance({ state, realm: target }),
	}
}

function giftOption({ state, target }: PlayTargetParams): PlayOption {
	const realm = state.player?.realm ?? -1
	if (STATE.getRelation({ state, a: realm, b: target }) === STATE.rel.WAR)
		return blocked("You are at war")
	if (STATE.getDisposition({ state, a: realm, b: target }) === "TRUSTED")
		return blocked("They already trust you")
	if (waiting({ state, target })) return blocked("Wait before sending more")
	if (FIELDS.prov.treasury.get({ state, p: realm }) < giftCost({ state }))
		return blocked("Your treasury is too low")
	return OPEN
}

function schemeCost({ state, share }: PlayShareParams): number {
	const realm = state.player?.realm ?? -1
	return Math.round(state.revenueCurrent[realm] * share)
}

function schemeOption({ state, target, share, chance }: PlaySchemeParams) {
	const realm = state.player?.realm ?? -1
	if (waiting({ state, target })) return blocked("Your agents must lie low")
	if (
		FIELDS.prov.treasury.get({ state, p: realm }) < schemeCost({ state, share })
	)
		return blocked("Your treasury is too low")
	return { blocked: "", chance }
}

function murderOption({ state, target }: PlayTargetParams): PlayOption {
	const rulerId = state.leaderRuntime.rulerId[target]
	if (rulerId < 0 || STATE.isUnionJunior({ state, p: target }))
		return blocked("They are beyond your reach")
	// The succession can only run once every planned child has been born.
	const plan = HEIR_PLAN.read({ state, rulerId })
	const unborn = [plan?.primary, ...(plan?.juniors ?? [])].some(
		(child) => child && child.birthMs > state.time,
	)
	if (!plan || unborn) return blocked("Their household is too well guarded")
	return schemeOption({
		state,
		target,
		share: MURDER.cost,
		chance: MURDER.chance,
	})
}

function inciteOption({ state, target }: PlayTargetParams): PlayOption {
	if (SUCCESSION_SYSTEMS.districts({ state, realm: target }).length === 0)
		return blocked("They have no great vassals")
	return schemeOption({
		state,
		target,
		share: INCITE.cost,
		chance: INCITE.chance,
	})
}

function neighbor({ state, target }: PlayTargetParams): PlayNeighbor {
	const realm = state.player?.realm ?? target
	const acting = !!state.player && target !== realm
	const closed = blocked("")
	return {
		...describe({ state, realm: target }),
		attitude: STATE.getDisposition({ state, a: realm, b: target }),
		relation: STATE.getRelation({ state, a: realm, b: target }),
		married: ROYAL_MARRIAGE.bound({ state, a: realm, b: target }),
		war: acting ? warOption({ state, target }) : closed,
		marriage: acting ? marriageOption({ state, target }) : closed,
		gift: acting ? giftOption({ state, target }) : closed,
		giftCost: acting ? giftCost({ state }) : 0,
		murder: acting ? murderOption({ state, target }) : closed,
		incite: acting ? inciteOption({ state, target }) : closed,
		murderCost: acting ? schemeCost({ state, share: MURDER.cost }) : 0,
		inciteCost: acting ? schemeCost({ state, share: INCITE.cost }) : 0,
	}
}

function peaceOption({ state, war }: PlayWarParams): PlayOption {
	const realm = state.player?.realm ?? -1
	const enemy = war.attacker === realm ? war.defender : war.attacker
	if (waiting({ state, target: enemy }))
		return blocked("Wait before offering again")
	const { score } = WAR_SCORE.current({ state, war })
	return {
		blocked: "",
		chance: Math.min(1, PEACE_EVEN_ODDS + Math.abs(score) / WAR_SCORE.limit),
	}
}

function wars({ state }: PlayStateParams): PlayWar[] {
	const realm = state.player?.realm ?? -1
	return activeWars({ state, realm }).map((war) => {
		const attacking = war.attacker === realm
		const { score } = WAR_SCORE.current({ state, war })
		return {
			war: war.idx,
			enemy: attacking ? war.defender : war.attacker,
			attacking,
			goal: war.goal,
			score: Math.round(attacking ? score : -score),
			peace: peaceOption({ state, war }),
		}
	})
}

function view({ state, province, alerts, message }: PlayViewParams): PlayView {
	const realm = state.player?.realm ?? -1
	const chosen =
		province >= 0 && !state.desolate[province]
			? STATE.getSovereign({ state, p: province })
			: -1
	return {
		self: realm >= 0 ? describe({ state, realm }) : null,
		selected:
			chosen >= 0 && !state.stateless[chosen]
				? neighbor({ state, target: chosen })
				: null,
		neighbors:
			realm >= 0
				? [...new Set(STATE.getNationNeighbors({ state, nation: realm }))]
						.filter((other) => !state.stateless[other])
						.map((target) => neighbor({ state, target }))
						.sort((a, b) => b.soldiers - a.soldiers)
				: [],
		wars: realm >= 0 ? wars({ state }) : [],
		alerts,
		dilemma: state.player?.dilemma ?? null,
		message,
	}
}

function start({ state, realm }: PlayRealmParams): string {
	if (!STATE.isSovereign({ state, p: realm }) || state.stateless[realm])
		return "That land has no ruler to play"
	if (!STATE_RULERS.has({ state, p: realm }))
		return "That land has no ruler to play"
	state.player = {
		realm,
		dynasty: state.leaderDynCurrent[realm],
		seenWars: new Set(activeWars({ state, realm }).map((war) => war.idx)),
		seenRuler: state.leaderRuntime.rulerId[realm],
		seenOverlord: overlordOf({ state, realm }),
		retryAt: new Map(),
		dilemma: null,
		lastDilemma: null,
	}
	return "Your reign begins"
}

// Keeps the player on their dynasty and reports what changed since last asked.
function follow({ state, rng }: PlayFollowParams): PlayAlert[] {
	const player = state.player
	if (!player) return []
	const alerts: PlayAlert[] = []
	const holds = (realm: number) =>
		STATE.isSovereign({ state, p: realm }) &&
		!state.stateless[realm] &&
		STATE_RULERS.has({ state, p: realm }) &&
		state.leaderDynCurrent[realm] === player.dynasty
	if (!holds(player.realm)) {
		let heir = -1
		let size = 0
		for (let p = 0; p < state.P; p++) {
			if (state.desolate[p] || !holds(p)) continue
			const held = STATE.getNationProvinces({ state, root: p }).length
			if (held > size) {
				heir = p
				size = held
			}
		}
		if (heir < 0) {
			state.player = null
			return [{ kind: "game over", realm: -1 }]
		}
		player.realm = heir
	}
	const { realm } = player
	const ruler = state.leaderRuntime.rulerId[realm]
	if (ruler !== player.seenRuler) alerts.push({ kind: "new ruler", realm: -1 })
	player.seenRuler = ruler
	const active = activeWars({ state, realm })
	for (const war of active)
		if (!player.seenWars.has(war.idx) && war.defender === realm)
			alerts.push({ kind: "war declared", realm: war.attacker })
	const running = new Set(active.map((war) => war.idx))
	for (const idx of player.seenWars) {
		if (running.has(idx)) continue
		const war = state.wars[idx]
		alerts.push({
			kind: "war ended",
			realm: war.attacker === realm ? war.defender : war.attacker,
		})
	}
	player.seenWars = running
	const overlord = overlordOf({ state, realm })
	if (overlord !== player.seenOverlord)
		alerts.push(
			overlord >= 0
				? { kind: "vassalized", realm: overlord }
				: { kind: "freed", realm: player.seenOverlord },
		)
	player.seenOverlord = overlord
	if (!player.dilemma) {
		player.dilemma = DILEMMAS.draw({ state, rng })
		if (player.dilemma)
			alerts.push({ kind: "event", realm: player.dilemma.other })
	}
	return alerts
}

function offerMarriage({ state, action, rng }: PlayActParams): string {
	if (action.kind !== "marriage" || !state.player) return ""
	const { target } = action
	const option = marriageOption({ state, target })
	if (option.blocked) return option.blocked
	state.player.retryAt.set(target, state.time + STATE.deltaYear(RETRY_YEARS))
	if (rng.random() >= option.chance) return "They refused the match"
	ROYAL_MARRIAGE.form({ state, a: state.player.realm, b: target })
	return "The match is made and you are allies"
}

function sendGift({ state, action }: PlayActParams): string {
	if (action.kind !== "gift" || !state.player) return ""
	const { target } = action
	const { realm, retryAt } = state.player
	const option = giftOption({ state, target })
	if (option.blocked) return option.blocked
	FIELDS.prov.treasury.set({
		state,
		p: realm,
		value: FIELDS.prov.treasury.get({ state, p: realm }) - giftCost({ state }),
	})
	const attitude = STATE.getDisposition({ state, a: realm, b: target })
	STATE.setDisposition({
		state,
		a: realm,
		b: target,
		disposition: NEXT_ATTITUDE[attitude],
	})
	retryAt.set(target, state.time + STATE.deltaYear(RETRY_YEARS))
	return "Your gift was well received"
}

function offerPeace({ state, action, rng }: PlayActParams): string {
	if (action.kind !== "peace" || !state.player) return ""
	const war = activeWars({ state, realm: state.player.realm }).find(
		(found) => found.idx === action.war,
	)
	if (!war) return "That war is over"
	const option = peaceOption({ state, war })
	if (option.blocked) return option.blocked
	const enemy =
		war.attacker === state.player.realm ? war.defender : war.attacker
	state.player.retryAt.set(enemy, state.time + STATE.deltaYear(RETRY_YEARS))
	if (rng.random() >= option.chance) return "They rejected your terms"
	PEACE.conclude({ state, war, rng, reason: "negotiated" })
	return "Peace is made"
}

function scheme({ state, action, rng }: PlayActParams): string {
	if (action.kind !== "murder" && action.kind !== "incite") return ""
	if (!state.player) return ""
	const { target } = action
	const { realm, retryAt } = state.player
	const murder = action.kind === "murder"
	const option = murder
		? murderOption({ state, target })
		: inciteOption({ state, target })
	if (option.blocked) return option.blocked
	const plot = murder ? MURDER : INCITE
	FIELDS.prov.treasury.set({
		state,
		p: realm,
		value:
			FIELDS.prov.treasury.get({ state, p: realm }) -
			schemeCost({ state, share: plot.cost }),
	})
	retryAt.set(target, state.time + STATE.deltaYear(RETRY_YEARS))
	if (rng.random() < option.chance) {
		if (murder) {
			state.leaderRuntime.death[target] = state.time
			SUCCESSION.runSuccession({
				state,
				realm: target,
				leaderIdx: state.leaderRuntime.idx[target],
				rng,
			})
			return "Their ruler is dead, and no one suspects you"
		}
		const rose = WAR.rebel({
			state,
			overlord: target,
			subject: rng.choice(
				SUCCESSION_SYSTEMS.districts({ state, realm: target }),
			),
			laxity: INCITE.laxity,
			succession: false,
			rng,
		})
		return rose ? "Their vassal is in revolt" : "Their vassal lost their nerve"
	}
	if (rng.random() >= plot.caught) return "The plot came to nothing"
	STATE.setDisposition({ state, a: realm, b: target, disposition: "RIVAL" })
	return "Your agents are caught and they know it was you"
}

// A vassal who renounces their liege has to fight for it.
function declareIndependence({ state, rng }: PlayFollowParams): string {
	const realm = state.player?.realm ?? -1
	const overlord = STATE.diplomaticOverlord({ state, nation: realm })
	if (overlord < 0) return "You have no liege to renounce"
	if (state.regency[realm]) return "Your regents will not hear of it"
	VASSALAGE.release({ state, vassal: realm, overlord, cause: "diplomacy" })
	WAR.start({
		state,
		attacker: overlord,
		defender: realm,
		rng,
		goal: "independence",
	})
	return "You renounce your liege"
}

function act({ state, action, rng }: PlayActParams): string {
	if (action.kind === "start") return start({ state, realm: action.realm })
	if (action.kind === "quit") {
		state.player = null
		return ""
	}
	if (!state.player) return ""
	if (action.kind === "independence") return declareIndependence({ state, rng })
	if (action.kind === "war") {
		const option = warOption({ state, target: action.target })
		if (option.blocked) return option.blocked
		WAR.start({
			state,
			attacker: state.player.realm,
			defender: action.target,
			rng,
			goal: "conquest",
		})
		return "War is declared"
	}
	if (action.kind === "marriage") return offerMarriage({ state, action, rng })
	if (action.kind === "gift") return sendGift({ state, action, rng })
	if (action.kind === "murder" || action.kind === "incite")
		return scheme({ state, action, rng })
	if (action.kind === "answer")
		return DILEMMAS.answer({ state, choice: action.choice, rng })
	return offerPeace({ state, action, rng })
}

export const PLAY = { act, follow, view }
