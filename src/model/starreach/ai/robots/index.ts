import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { EmpireParams, PolicyChoiceParams } from "@/model/starreach/ai/robots/types"
import { COLONY } from "@/model/starreach/colonies"
import { COLONIZATION } from "@/model/starreach/territory/colonization"
import { COMMANDS } from "@/model/starreach/commands"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { GOVERNMENT } from "@/model/starreach/government"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { POLICIES } from "@/model/starreach/politics/policies"
import { ROBOTS } from "@/model/starreach/pops/robots"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const RIGHTS_GROUP = "artificial-intelligence-policy"
const FULL = "ai-full-rights"
const SERVITUDE = "ai-servitude"
const OUTLAWED = "ai-outlawed"
const SYNTHETIC_TECH = "synthetic-workers"
const ROBOT_TECH = "robotic-workers"
const ROBOT_PLANT = "robot-assembly-plant"
const SPIRITUALIST = "devout"
const XENOPHOBE = "insular"
const AUTHORITARIAN = "order"

function refuses({ state, empire }: EmpireParams): boolean {
	const points = GOVERNMENT.ethicPoints({ government: state.governments[empire]! })
	return PERSONALITY.has({ state, empire, behaviour: "purger" }) || (points[XENOPHOBE] !== undefined && points[AUTHORITARIAN] !== undefined)
}

function target({ state, empire, options }: PolicyChoiceParams): string | undefined {
	const points = GOVERNMENT.ethicPoints({ government: state.governments[empire]! })
	const strong = PREREQUISITES.met({ state, empire, techs: [SYNTHETIC_TECH] }) && ROBOTS.warned({ state, empire })
	if (options.includes(FULL) && strong && !refuses({ state, empire })) return FULL
	if (options.includes(OUTLAWED) && (PERSONALITY.has({ state, empire, behaviour: "purger" }) || points[SPIRITUALIST] !== undefined)) return OUTLAWED
	return options.includes(SERVITUDE) ? SERVITUDE : undefined
}

function revisePolicy({ state, empire }: EmpireParams): void {
	const group = POLICIES.groups({ state, empire }).find((entry) => entry.id === RIGHTS_GROUP)
	if (group === undefined || !POLICIES.changeable({ state, empire, group })) return
	const held = POLICIES.held({ state, empire, group })?.id
	if (held === FULL) return
	const pick = target({ state, empire, options: POLICIES.selectable({ state, empire, group }).map((option) => option.id) })
	if (pick !== undefined && pick !== held) COMMANDS.apply({ state, command: { kind: "set-policy", empire, group: group.id, option: pick } })
}

function planted({ state, empire }: EmpireParams): boolean {
	return state.colonies.some(
		(colony) =>
			colony.empire === empire &&
			(colony.buildings.some((building) => building.id === ROBOT_PLANT) ||
				colony.queue.some((item) => (item.kind === "building" || item.kind === "upgrade") && item.target === ROBOT_PLANT)),
	)
}

function plant({ state, empire }: EmpireParams): void {
	if (!PREREQUISITES.met({ state, empire, techs: [ROBOT_TECH] }) || ROBOTS.flagged({ state, empire, flag: "robots-outlawed" }) || planted({ state, empire }) || !COLONIZATION.stranded({ state, empire })) return
	const colonies = state.colonies.filter((colony) => colony.empire === empire).sort((a, b) => b.capitalTier - a.capitalTier || a.id - b.id)
	for (const colony of colonies) {
		for (const slot of COLONY.ZONE_SLOTS) {
			if (colony.zones[slot] === "") continue
			const command = { kind: "queue-building", empire, colony: colony.id, slot, building: ROBOT_PLANT } as const
			if (COMMANDS.validate({ state, command }).accepted) {
				COMMANDS.apply({ state, command })
				return
			}
		}
	}
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.policies.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		if (!ROBOTS.governed({ state, empire })) continue
		revisePolicy({ state, empire })
		plant({ state, empire })
	}
}

export const AI_ROBOTS = { step }
