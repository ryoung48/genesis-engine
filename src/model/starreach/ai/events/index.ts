import { COMMANDS } from "@/model/starreach/commands"
import { EVENT_CHOICES } from "@/model/starreach/events/choices"
import type { StepParams } from "@/model/starreach/tick/registry/types"

function step({ state }: StepParams): void {
	for (const chain of [...state.events.chains]) {
		if (chain.phase !== "awaiting") continue
		const option = EVENT_CHOICES.best({ state, chain })
		COMMANDS.apply({ state, command: { kind: "choose-event-option", empire: chain.empire, chain: chain.id, option } })
	}
}

export const AI_EVENTS = { step }
