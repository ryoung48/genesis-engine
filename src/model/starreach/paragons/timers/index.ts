import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import type { ParagonTimer } from "@/model/starreach/paragons/types"
import type { DueParams, ScheduleParams } from "@/model/starreach/paragons/timers/types"

function schedule({ state, empire, event, delay }: ScheduleParams): void {
	const extra = delay.random > 0 ? EVENT_ROLLS.dice({ state, key: `paragon-timer:${event}:${empire}:${state.day}`, min: 0, max: delay.random }) : 0
	state.paragons.timers.push({ empire, event, day: state.day + delay.days + extra })
}

function due({ state }: DueParams): ParagonTimer[] {
	const ready = state.paragons.timers.filter((timer) => timer.day <= state.day).sort((a, b) => a.day - b.day || a.empire - b.empire)
	state.paragons.timers = state.paragons.timers.filter((timer) => timer.day > state.day)
	return ready
}

export const TIMERS = { schedule, due }
