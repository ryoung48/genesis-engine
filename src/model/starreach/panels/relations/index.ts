import { TEXT } from "@/model/shared/text"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import { INTEL } from "@/model/starreach/espionage/intel"
import { CELLS } from "@/model/starreach/panels/cells"
import type { PanelParams, PanelView } from "@/model/starreach/panels/types"

function others({ state, empire }: Pick<PanelParams, "state" | "empire">): number[] {
	const result: number[] = []
	for (let target = 0; target < state.galaxy.empireNames.length; target++) {
		if (target !== empire && state.stockpiles[target] !== undefined) result.push(target)
	}
	return result
}

function diplomacy(params: PanelParams): PanelView {
	const { state, empire } = params
	const { relations } = state
	const count = state.galaxy.empireNames.length
	const matrix = others(params)
		.filter((target) => relations.contact[empire * count + target] === 1)
		.map((target) => {
			const held = relations.relations.filter((relation) => (relation.from === empire && relation.to === target) || (relation.from === target && relation.to === empire))
			return CELLS.row({
				cells: [
					CELLS.empireName({ state, empire: target }),
					OPINION.of({ state, holder: empire, target }),
					OPINION.of({ state, holder: target, target: empire }),
					TRUST.of({ state, holder: empire, target }),
					[...new Set(held.map((relation) => TEXT.words(relation.kind)))].join(", "),
				],
			})
		})
	const subjects = state.subjects
		.filter((entry) => entry.overlord === empire || entry.subject === empire)
		.map((entry) => CELLS.row({ cells: [CELLS.empireName({ state, empire: entry.overlord }), CELLS.empireName({ state, empire: entry.subject }), TEXT.words(entry.preset), entry.loyalty] }))
	const federations = state.federations.list
		.filter((federation) => federation.members.includes(empire))
		.map((federation) => CELLS.row({ cells: [TEXT.words(federation.type), federation.members.map((member) => CELLS.empireName({ state, empire: member })).join(", "), CELLS.empireName({ state, empire: federation.president }), federation.cohesion] }))
	const sections = [
		CELLS.section({ heading: "Known empires", columns: ["Empire", "Their opinion of us", "Our opinion", "Trust", "Relations"], rows: matrix }),
		CELLS.section({ heading: "Subjects and overlords", columns: ["Overlord", "Subject", "Preset", "Loyalty"], rows: subjects }),
		CELLS.section({ heading: "Federations", columns: ["Type", "Members", "President", "Cohesion"], rows: federations }),
	]
	return CELLS.view({ params, title: `${CELLS.empireName(params)} diplomacy`, sections: sections })
}

function community(params: PanelParams): PanelView {
	const { state } = params
	const { community: held } = state
	const status = CELLS.pairs({
		heading: "Galactic community",
		pairs: [
			["Formed", held.formed ? "yes" : "no"],
			["Sessions held", held.sessions],
			["Senate in session", held.floor !== null ? "yes" : "no"],
			["On the floor", held.floor === null ? "none" : TEXT.words(held.floor.id)],
			["Vote ends", held.floor === null ? "-" : CELLS.date({ day: held.floor.endDay })],
			["Proposals queued", held.queue.length],
			["Next session", held.floor === null ? CELLS.date({ day: held.nextSessionDay }) : "-"],
		],
	})
	const members = held.members.map((member) => CELLS.row({ cells: [CELLS.empireName({ state, empire: member }), held.council.includes(member) ? "council" : "member"] }))
	const active = held.active.map((resolution) => CELLS.row({ cells: [TEXT.words(resolution.id), CELLS.empireName({ state, empire: resolution.proposer }), CELLS.date({ day: resolution.day })] }))
	const records = held.history
		.slice(-12)
		.reverse()
		.map((record) => CELLS.row({ cells: [CELLS.date({ day: record.day }), TEXT.words(record.id), CELLS.empireName({ state, empire: record.proposer }), record.outcome, `${CELLS.number(record.support)} / ${CELLS.number(record.oppose)}`] }))
	const sections = [
		status,
		CELLS.section({ heading: "Members", columns: ["Empire", "Seat"], rows: members }),
		CELLS.section({ heading: "Active resolutions", columns: ["Resolution", "Proposer", "Since"], rows: active }),
		CELLS.section({ heading: "Latest votes", columns: ["Date", "Resolution", "Proposer", "Outcome", "Support / oppose"], rows: records }),
	]
	return CELLS.view({ params, title: "Galactic community", sections: sections })
}

function market(params: PanelParams): PanelView {
	const { state, empire } = params
	const held = state.market
	const ledger = held.ledgers[empire]
	const rows = Object.entries(held.galactic).map(([resource, price]) =>
		CELLS.row({
			cells: [CELLS.resource(resource), price, held.internal[empire]?.[resource] ?? "-", ledger?.bought[resource] ?? 0, ledger?.sold[resource] ?? 0],
		}),
	)
	return CELLS.view({ params, title: "Market", sections: [CELLS.section({ heading: "Prices", columns: ["Resource", "Galactic price", "Internal price", "Bought", "Sold"], rows })] })
}

function intel(params: PanelParams): PanelView {
	const { state, empire } = params
	const levels = others(params).map((target) => {
		const network = state.espionage.networks.find((entry) => entry.empire === empire && entry.target === target)
		const operation = state.espionage.operations.find((entry) => entry.empire === empire && entry.target === target)
		return CELLS.row({
			cells: [
				CELLS.empireName({ state, empire: target }),
				INTEL.levelOf({ state, holder: empire, target }),
				network === undefined ? "none" : network.level,
				operation === undefined ? "none" : `${TEXT.words(operation.kind)} (${operation.successes}/${operation.rolls})`,
			],
		})
	})
	return CELLS.view({ params, title: `${CELLS.empireName(params)} intel`, sections: [CELLS.section({ heading: "Intel by empire", columns: ["Empire", "Intel level", "Spy network", "Operation"], rows: levels })] })
}

export const PANEL_RELATIONS = { diplomacy, community, market, intel }
