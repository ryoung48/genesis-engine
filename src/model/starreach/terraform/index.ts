import { FLAGS } from "@/model/starreach/flags"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { CONDITIONS } from "@/model/starreach/conditions"
import type { Colony } from "@/model/starreach/colonies/types"
import type { ColonyContext } from "@/model/starreach/conditions/types"
import { COLONY_CONTEXT } from "@/model/starreach/sectors/context"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { TABLES } from "@/model/starreach/tables"
import type { TerraformLink } from "@/model/starreach/tables/types"
import type {
	BodyLinksParams,
	BodyParams,
	LinkCostParams,
	LinkTechParams,
	DayParams,
	PermitParams,
	TerraformParams,
	TerraformResult,
	TerraformState,
} from "@/model/starreach/terraform/types"
import { WORLDS } from "@/model/starreach/worlds"
import { WORLD_DISTRICTS } from "@/model/starreach/worlds/districts"

const LINKS: readonly TerraformLink[] = TABLES.terraform().terraformLinks
const LINK_IDS = new Map<string, TerraformLink>(LINKS.map((row) => [row.id, row]))
const LINKS_FROM = Map.groupBy(LINKS, (link) => link.from)
const INHABITED_TECH = TABLES.terraform().constants[0].inhabitedTech

function empty(): TerraformState {
	return { projects: [] }
}

function linkFor({ from, to }: { from: string; to: string }): TerraformLink | undefined {
	return LINK_IDS.get(`${from}>${to}`)
}

function colonyOf({ state, body }: BodyParams): Colony | undefined {
	return state.colonies.find((colony) => colony.body === body)
}

function ownerOf({ state, body }: BodyParams): number {
	return state.galaxy.systemOwner[state.worlds.bodies.system[body]!]!
}

function contextOf({ state, empire, body }: BodyLinksParams): ColonyContext {
	const colony = colonyOf({ state, body })
	if (colony !== undefined) return COLONY_CONTEXT.of({ state, colony })
	const classId = state.worlds.bodies.classId[body]!
	return CONDITIONS.colony({
		empire: COLONY_CONTEXT.empireOf({ state, empire }),
		planetClass: classId,
		climate: WORLD_DISTRICTS.climate({ classId }),
		features: state.worlds.features.features[body] ?? [],
		deposits: state.worlds.deposits.deposits[body] ?? [],
		size: state.worlds.bodies.size[body]!,
	})
}

function lazyContext(params: BodyLinksParams): () => ColonyContext {
	let built: ColonyContext | undefined
	return () => (built ??= contextOf(params))
}

function permitted({ link, context }: PermitParams): boolean {
	return link.potential.op === "const" ? link.potential.value : CONDITIONS.evaluate({ predicate: link.potential, context: context() })
}

function techsHeld({ state, empire, body, link }: LinkTechParams): boolean {
	const techs = state.techs[empire] ?? []
	if (!link.prerequisites.every((tech) => techs.includes(tech))) return false
	return colonyOf({ state, body }) === undefined || techs.includes(INHABITED_TECH)
}

function available(params: BodyLinksParams): TerraformLink[] {
	const { state, empire, body } = params
	if (ownerOf({ state, body }) !== empire) return []
	const context = lazyContext(params)
	return (LINKS_FROM.get(state.worlds.bodies.classId[body]!) ?? []).filter((link) => techsHeld({ state, empire, body, link }) && permitted({ link, context }))
}

function costOf({ state, empire, link }: LinkCostParams): Record<string, number> {
	const factor = Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["terraform-cost"] ?? 0))
	return Object.fromEntries(Object.entries(link.cost).map(([resource, amount]) => [resource, amount * factor]))
}

function active({ state, body }: BodyParams): boolean {
	const colony = colonyOf({ state, body })
	return (
		state.terraform.projects.some((project) => project.body === body) ||
		(colony !== undefined && (SECTOR_RECORDS.ofColony({ state, colony: colony.id })?.conversions.length ?? 0) > 0)
	)
}

function validate({ state, command }: TerraformParams): TerraformResult {
	const { empire, body } = command
	if (state.worlds.bodies.classId[body] === undefined) return { accepted: false, reason: "unknown-body" }
	if (ownerOf({ state, body }) !== empire) return { accepted: false, reason: "not-owner" }
	if (active({ state, body })) return { accepted: false, reason: "terraforming" }
	const link = linkFor({ from: state.worlds.bodies.classId[body]!, to: command.toClass })
	if (link === undefined) return { accepted: false, reason: "no-link" }
	if (!techsHeld({ state, empire, body, link })) return { accepted: false, reason: "missing-tech" }
	if (!permitted({ link, context: lazyContext({ state, empire, body }) })) return { accepted: false, reason: "not-available" }
	const stock = state.stockpiles[empire]!.resources
	if (!Object.entries(costOf({ state, empire, link })).every(([resource, amount]) => stock[resource as keyof typeof stock] >= amount)) {
		return { accepted: false, reason: "unaffordable" }
	}
	return { accepted: true }
}

function apply({ state, command }: TerraformParams): void {
	const link = linkFor({ from: state.worlds.bodies.classId[command.body]!, to: command.toClass })!
	const stock = state.stockpiles[command.empire]!.resources
	for (const [resource, amount] of Object.entries(costOf({ state, empire: command.empire, link }))) stock[resource as keyof typeof stock] -= amount
	state.terraform.projects.push({ empire: command.empire, body: command.body, link: link.id, remaining: link.days })
}

function day({ state }: DayParams): void {
	const running = []
	for (const project of state.terraform.projects) {
		project.remaining -= Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire: project.empire } })["terraform-speed"] ?? 0))
		if (project.remaining > 0) {
			running.push(project)
			continue
		}
		const link = LINK_IDS.get(project.link)!
		WORLDS.changeClass({ state, body: project.body, to: link.to, clearBlockers: link.clearBlockers, rerollDeposits: link.rerollDeposits })
		FLAGS.add({ state, empire: project.empire, flag: "focus_terraformed_worlds", amount: 1 }) // M28
	}
	state.terraform.projects = running
}

export const TERRAFORM = { empty, available, active, costOf, validate, apply, day }
