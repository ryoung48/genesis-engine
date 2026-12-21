import { INTEL } from "@/model/starreach/espionage/intel"
import { SPY_NETWORKS } from "@/model/starreach/espionage/networks"
import { OPERATIONS } from "@/model/starreach/espionage/operations"
import type { EspionageParams, EspionageResult, StateRef } from "@/model/starreach/espionage/types"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

function validate({ state, command }: EspionageParams): EspionageResult {
	if (command.kind === "start-operation") return OPERATIONS.validate({ state, command })
	return SPY_NETWORKS.validateBuild({ state, empire: command.empire, target: command.target })
}

function apply({ state, command }: EspionageParams): void {
	if (command.kind === "start-operation") OPERATIONS.start({ state, command })
	else SPY_NETWORKS.build({ state, empire: command.empire, target: command.target })
}

function day({ state }: StateRef): void {
	SPY_NETWORKS.day({ state })
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [INTEL.month, SPY_NETWORKS.month, OPERATIONS.month],
	generationSteps: [INTEL.init],
}

export const ESPIONAGE = { registration, validate, apply, day }
