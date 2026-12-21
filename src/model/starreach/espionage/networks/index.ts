import { ENVOYS } from "@/model/starreach/diplomacy/relations/envoys"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import type { SpyNetwork } from "@/model/starreach/espionage/types"
import type { AmountRef, BuildResult, ModifierSumRef, NetworkRef } from "@/model/starreach/espionage/networks/types"
import { NOMAD_ESPIONAGE_SUPPORT } from "@/model/starreach/nomads/espionage-support"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { COST } from "@/model/starreach/research/cost"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const C = TABLES.espionage().constants[0]

function sum({ state, empire, key }: ModifierSumRef): number {
	return MODIFIERS.of({ state, scope: { kind: "empire", empire } })[key] ?? 0
}

function networkOf({ state, empire, target }: NetworkRef): SpyNetwork | undefined {
	return state.espionage.networks.find((network) => network.empire === empire && network.target === target)
}

function levelOf(ref: NetworkRef): number {
	return networkOf(ref)?.level ?? 0
}

function encryptionGap({ state, empire, target }: NetworkRef): number {
	return sum({ state, empire: target, key: "intel-encryption" }) - sum({ state, empire, key: "intel-decryption" })
}

function maxLevel(ref: NetworkRef): number {
	const clamped = Math.min(C.spyNetworkEncryptionDecryptionLevelsMax, Math.max(C.spyNetworkEncryptionDecryptionLevelsMin, C.spyNetworkEncryptionDecryptionLevelsEffect * encryptionGap(ref)))
	return Math.max(0, Math.min(C.spyNetworkMaxLevels, C.spyNetworkLevels + clamped))
}

function infiltrationBonus(ref: NetworkRef): number {
	const share = Math.min(C.spyNetworkEncryptionDecryptionBonusMax, Math.max(C.spyNetworkEncryptionDecryptionBonusMin, C.spyNetworkEncryptionDecryptionBonusMult * encryptionGap(ref)))
	return share * C.infiltrationDiceScale
}

function rollBonus(ref: NetworkRef): number {
	return infiltrationBonus(ref) + Math.floor(levelOf(ref) / C.levelRollDivisor) + NOMAD_ESPIONAGE_SUPPORT.skill(ref)
}

function rollChance(ref: NetworkRef): number {
	const bonus = rollBonus(ref)
	let passing = 0
	for (let die = C.espionageOperationDiceRollMin; die <= C.espionageOperationDiceRollMax; die++) if (die + bonus >= C.espionageOperationSuccessScore) passing += 1
	return passing / (C.espionageOperationDiceRollMax - C.espionageOperationDiceRollMin + 1)
}

function levelCost(level: number): number {
	return C.spyNetworkBaseLevelScore + level * C.spyNetworkPerLevelScore
}

function dailyProgress({ state, empire, target }: NetworkRef): number {
	const size = COST.empireSize({ state, empire: target })
	return (C.spyNetworkDailyEnvoyScore + size / C.spyNetworkSprawlScoreScale + sum({ state, empire, key: "spy-network-daily" })) * NOMAD_ESPIONAGE_SUPPORT.daily({ state, empire, target })
}

function staffed({ state, empire }: Pick<NetworkRef, "state" | "empire">): boolean {
	return ENVOYS.free({ state, empire }) >= 0
}

function validateBuild({ state, empire, target }: NetworkRef): BuildResult {
	const count = state.galaxy.homes.length
	if (empire < 0 || empire >= count || target < 0 || target >= count) return { accepted: false, reason: "invalid-empire" }
	if (empire === target) return { accepted: false, reason: "same-empire" }
	if (state.wars.eliminated.includes(empire) || state.wars.eliminated.includes(target)) return { accepted: false, reason: "eliminated" }
	if (!RELATIONS.hasContact({ state, a: empire, b: target })) return { accepted: false, reason: "no-contact" }
	if (networkOf({ state, empire, target }) !== undefined) return { accepted: false, reason: "network-exists" }
	if (ENVOYS.free({ state, empire }) < 1) return { accepted: false, reason: "no-envoy" }
	return { accepted: true }
}

function build({ state, empire, target }: NetworkRef): void {
	state.espionage.networks.push({ empire, target, level: 0, progress: 0, reserved: 0 })
}

function day({ state }: StepParams): void {
	for (const network of state.espionage.networks) {
		if (!staffed({ state, empire: network.empire })) continue
		const top = maxLevel({ state, ...network })
		if (network.level >= top) continue
		network.progress += dailyProgress({ state, ...network })
		while (network.level < top && network.progress >= levelCost(network.level)) {
			network.progress -= levelCost(network.level)
			network.level += 1
		}
	}
}

function month({ state }: StepParams): void {
	for (const network of state.espionage.networks) {
		const top = maxLevel({ state, ...network })
		const unstaffed = !staffed({ state, empire: network.empire })
		if (unstaffed || network.level > top) network.level = Math.max(0, network.level - C.spyNetworkMonthlyDecay)
	}
}

function spend({ state, empire, target, amount }: AmountRef): boolean {
	const network = networkOf({ state, empire, target })
	if (network === undefined || network.level - network.reserved < amount) return false
	network.reserved += amount
	return true
}

function refund({ state, empire, target, amount }: AmountRef): void {
	const network = networkOf({ state, empire, target })
	if (network !== undefined) network.reserved = Math.max(0, network.reserved - amount)
}

function drop({ state, empire }: Pick<NetworkRef, "state" | "empire">): void {
	state.espionage.networks = state.espionage.networks.filter((network) => network.empire !== empire && network.target !== empire)
}

export const SPY_NETWORKS = { networkOf, levelOf, maxLevel, infiltrationBonus, rollBonus, rollChance, levelCost, dailyProgress, validateBuild, build, day, month, spend, refund, drop }
