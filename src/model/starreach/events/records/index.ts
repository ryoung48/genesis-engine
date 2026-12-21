import type { FinishParams } from "@/model/starreach/events/records/types"

function finish({ state, chain, outcome }: FinishParams): void {
	const { chains, records } = state.events
	chains.splice(chains.indexOf(chain), 1)
	delete state.events.work[chain.id]
	records.push({
		day: state.day,
		empire: chain.empire,
		other: chain.other,
		kind: chain.kind,
		template: chain.template,
		level: chain.level,
		system: chain.system,
		body: chain.body,
		outcome,
		rewards: chain.rewards,
		text: chain.lines,
	})
}

export const EVENT_RECORDS = { finish }
