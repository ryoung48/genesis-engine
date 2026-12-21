import { DEPOSITS } from "@/model/starreach/generation/deposits"
import type { ApplyBodiesParams, ApplyOpsParams, ApplyStarParams, ApplySystemParams } from "@/model/starreach/generation/special/bodies/types"
import { TABLES } from "@/model/starreach/tables"

function rows() {
	return new Map(TABLES.specialSystems().templates.map((row) => [row.id, row]))
}

function applyOps({ contents, deposits, body }: ApplyOpsParams): void {
	const ops = contents.systems.specialOps[body]
	if (ops === undefined) return
	if (ops.clearDeposits) {
		deposits.deposits[body] = []
		deposits.blockers[body] = []
	}
	for (const id of ops.deposits) DEPOSITS.add({ deposits, body, id })
}

function applyStar({ contents, deposits, system, rows: templates, rng }: ApplyStarParams): void {
	const { systems, bodies } = contents
	const row = templates.get(systems.template[system]!)
	if (row === undefined || row.starDeposits.length === 0) return
	for (let body = systems.firstBody[system]!; body < systems.firstBody[system]! + systems.bodyCount[system]!; body++) {
		if (bodies.primaryStar[body] !== 1) continue
		deposits.deposits[body] = []
		DEPOSITS.add({ deposits, body, id: rng.choice(row.starDeposits) })
	}
}

function applyBodies({ contents, deposits, rng }: ApplyBodiesParams): void {
	const templates = rows()
	for (const key of Object.keys(contents.systems.specialOps)) applyOps({ contents, deposits, body: Number(key) })
	for (let system = 0; system < contents.systems.count; system++) applyStar({ contents, deposits, system, rows: templates, rng })
}

function applySystem({ contents, deposits, system, rng }: ApplySystemParams): void {
	const { systems } = contents
	for (let body = systems.firstBody[system]!; body < systems.firstBody[system]! + systems.bodyCount[system]!; body++) applyOps({ contents, deposits, body })
	applyStar({ contents, deposits, system, rows: rows(), rng })
}

export const SPECIAL_BODIES = { applyBodies, applySystem }
