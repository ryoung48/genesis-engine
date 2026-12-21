import { INTEL } from "@/model/starreach/espionage/intel"
import type { GameState } from "@/model/starreach/state/types"

export type EspionageMeans = {
	networks: number
	meanNetworkLevel: number
	maxNetworkLevel: number
	running: number
	succeeded: number
	cancelled: number
	revealed: number
	byKind: Record<string, number>
	meanIntel: number
	meanIntelLevel: number
	pairsAtLevel: Record<string, number>
	startedLogged: number
	rejectedLogged: number
}

export function espionageMeans(state: GameState): EspionageMeans {
	const { networks, operations, records } = state.espionage
	const count = state.galaxy.homes.length
	const byKind: Record<string, number> = {}
	for (const record of records) if (record.outcome === "success") byKind[record.kind] = (byKind[record.kind] ?? 0) + 1
	const pairsAtLevel: Record<string, number> = {}
	let intel = 0
	let levels = 0
	let pairs = 0
	for (let holder = 0; holder < count; holder++) {
		for (let target = 0; target < count; target++) {
			if (holder === target) continue
			const level = INTEL.levelOf({ state, holder, target })
			intel += INTEL.of({ state, holder, target })
			levels += level
			pairs += 1
			pairsAtLevel[String(level)] = (pairsAtLevel[String(level)] ?? 0) + 1
		}
	}
	const logged = state.log.filter((entry) => entry.kind === "start-operation")
	return {
		networks: networks.length,
		meanNetworkLevel: networks.length === 0 ? 0 : networks.reduce((sum, network) => sum + network.level, 0) / networks.length,
		maxNetworkLevel: networks.reduce((top, network) => Math.max(top, network.level), 0),
		running: operations.length,
		succeeded: records.filter((record) => record.outcome === "success").length,
		cancelled: records.filter((record) => record.outcome === "cancelled").length,
		revealed: records.filter((record) => record.revealed).length + operations.filter((operation) => operation.revealed).length,
		byKind,
		meanIntel: pairs === 0 ? 0 : intel / pairs,
		meanIntelLevel: pairs === 0 ? 0 : levels / pairs,
		pairsAtLevel,
		startedLogged: logged.filter((entry) => entry.accepted).length,
		rejectedLogged: logged.filter((entry) => !entry.accepted).length,
	}
}
