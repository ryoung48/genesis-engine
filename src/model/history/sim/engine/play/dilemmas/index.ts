import { SUCCESSION_SYSTEMS } from "@/model/history/sim/engine/events/succession/systems"
import { WAR } from "@/model/history/sim/engine/events/war"
import { FIELDS } from "@/model/history/sim/engine/fields"
import type {
	AnswerDilemmaParams,
	Dilemma,
	DilemmaCard,
	DilemmaId,
	DrawDilemmaParams,
} from "@/model/history/sim/engine/play/dilemmas/types"
import { STATE } from "@/model/history/sim/engine/state"

// One event every year and a half on average. Chosen for play.
const MONTHLY_CHANCE = 1 / 18
const ATTITUDES = [
	"RIVAL",
	"SUSPICIOUS",
	"NEUTRAL",
	"FRIENDLY",
	"TRUSTED",
] as const
const NONE = { treasury: 0, attitude: 0, revolt: 0 }

// `{other}` stands for the neighboring realm.
const CARDS: Record<DilemmaId, DilemmaCard> = {
	insult: {
		id: "insult",
		title: "An insult at court",
		text: "The envoy of {other} mocks your house before the whole hall.",
		choices: [
			{ ...NONE, label: "Laugh it off", revolt: 0.15 },
			{ ...NONE, label: "Send them home in disgrace", attitude: -2 },
		],
	},
	envoys: {
		id: "envoys",
		title: "Gifts from afar",
		text: "Envoys of {other} arrive with silver and horses.",
		choices: [
			{ ...NONE, label: "Accept them warmly", treasury: 0.15, attitude: 1 },
			{ ...NONE, label: "Send them back", attitude: -1 },
		],
	},
	merchants: {
		id: "merchants",
		title: "A merchants' petition",
		text: "The guilds offer silver for a charter that your great vassals resent.",
		choices: [
			{ ...NONE, label: "Sell the charter", treasury: 0.3, revolt: 0.25 },
			{ ...NONE, label: "Refuse" },
		],
	},
	feast: {
		id: "feast",
		title: "A season of feasting",
		text: "Your steward proposes a great feast, with the lord of {other} as guest.",
		choices: [
			{ ...NONE, label: "Spare no expense", treasury: -0.2, attitude: 1 },
			{ ...NONE, label: "Not this year" },
		],
	},
	harvest: {
		id: "harvest",
		title: "The harvest fails",
		text: "Hunger spreads through your lands and your vassals look to you.",
		choices: [
			{ ...NONE, label: "Open your granaries", treasury: -0.3 },
			{ ...NONE, label: "Let them fend for themselves", revolt: 0.5 },
		],
	},
	plot: {
		id: "plot",
		title: "Whispers of a plot",
		text: "Your spymaster hears that a great vassal is gathering friends.",
		choices: [
			{ ...NONE, label: "Buy off the conspirators", treasury: -0.25 },
			{ ...NONE, label: "Dare them to try", revolt: 0.35 },
		],
	},
	hunt: {
		id: "hunt",
		title: "The great hunt",
		text: "The lord of {other} asks to hunt in your woods.",
		choices: [
			{ ...NONE, label: "Ride out together", treasury: -0.1, attitude: 1 },
			{ ...NONE, label: "Keep the game for yourself", attitude: -1 },
		],
	},
	scholar: {
		id: "scholar",
		title: "A scholar seeks a patron",
		text: "A learned stranger offers to reorder your accounts for a fee.",
		choices: [
			{ ...NONE, label: "Take them on", treasury: 0.2 },
			{ ...NONE, label: "Show them the door" },
		],
	},
	border: {
		id: "border",
		title: "Blood on the border",
		text: "Herdsmen from your lands and from {other} have come to blows.",
		choices: [
			{ ...NONE, label: "Pay the blood price", treasury: -0.15, attitude: 1 },
			{ ...NONE, label: "Back your own people", attitude: -1 },
		],
	},
}

function draw({ state, rng }: DrawDilemmaParams): Dilemma | null {
	const realm = state.player?.realm ?? -1
	if (realm < 0 || rng.random() >= MONTHLY_CHANCE) return null
	const neighbors = STATE.getNationNeighbors({ state, nation: realm }).filter(
		(other) => !state.stateless[other],
	)
	const vassals = SUCCESSION_SYSTEMS.districts({ state, realm }).length > 0
	const ids = (Object.keys(CARDS) as DilemmaId[]).filter((id) => {
		const { choices, text } = CARDS[id]
		if (choices.some((choice) => choice.revolt > 0) && !vassals) return false
		if (id === state.player?.lastDilemma?.id) return false
		return neighbors.length > 0 || !text.includes("{other}")
	})
	if (ids.length === 0) return null
	return {
		id: rng.choice(ids),
		other: neighbors.length > 0 ? rng.choice(neighbors) : -1,
	}
}

function answer({ state, choice, rng }: AnswerDilemmaParams): string {
	const player = state.player
	const dilemma = player?.dilemma
	if (!player || !dilemma) return ""
	const picked = CARDS[dilemma.id].choices[choice]
	if (!picked) return ""
	player.dilemma = null
	player.lastDilemma = dilemma
	const { realm } = player
	if (picked.treasury !== 0) {
		const treasury = FIELDS.prov.treasury.get({ state, p: realm })
		FIELDS.prov.treasury.set({
			state,
			p: realm,
			value: Math.max(
				0,
				treasury + picked.treasury * state.revenueCurrent[realm],
			),
		})
	}
	const { other } = dilemma
	if (
		picked.attitude !== 0 &&
		other >= 0 &&
		STATE.isSovereign({ state, p: other })
	) {
		const now = ATTITUDES.indexOf(
			STATE.getDisposition({ state, a: realm, b: other }),
		)
		const next = Math.max(
			0,
			Math.min(ATTITUDES.length - 1, now + picked.attitude),
		)
		STATE.setDisposition({
			state,
			a: realm,
			b: other,
			disposition: ATTITUDES[next],
		})
	}
	const districts = SUCCESSION_SYSTEMS.districts({ state, realm })
	if (districts.length > 0 && rng.random() < picked.revolt) {
		const rose = WAR.rebel({
			state,
			overlord: realm,
			subject: rng.choice(districts),
			laxity: 1,
			succession: false,
			rng,
		})
		if (rose) return "A great vassal rises against you"
	}
	return "So it is done"
}

export const DILEMMAS = { cards: CARDS, draw, answer }
