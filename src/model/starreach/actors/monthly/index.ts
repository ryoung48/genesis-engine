import { ACTOR_PLACEMENT } from "@/model/starreach/actors/placement"
import { ACTOR_EMPIRES } from "@/model/starreach/actors/empire"
import { BYPASSES } from "@/model/starreach/actors/bypasses"
import { ENCLAVES } from "@/model/starreach/actors/enclaves"
import { CARAVANEERS } from "@/model/starreach/actors/caravaneers" // M31
import { AI_CARAVANEERS } from "@/model/starreach/ai/caravaneers" // M31
import { AI_NOMADS } from "@/model/starreach/ai/nomads" // M37
import { NOMADS } from "@/model/starreach/nomads" // M37
import { NOMAD_EFFECTS } from "@/model/starreach/nomads/effects" // M37b
import { CRISIS } from "@/model/starreach/actors/crisis"
import { GRAY_GOO } from "@/model/starreach/actors/crisis/gray-goo" // M52
import { SYNTH_QUEEN } from "@/model/starreach/actors/crisis/synth-queen" // M41
import { WAR_IN_HEAVEN } from "@/model/starreach/actors/war-in-heaven" // M52
import { FALLEN } from "@/model/starreach/actors/fallen"
import { GUARDIANS } from "@/model/starreach/actors/guardians"
import { FAUNA } from "@/model/starreach/actors/fauna"
import { FAUNA_AI } from "@/model/starreach/actors/fauna/ai"
import { ACTOR_HOSTILITY } from "@/model/starreach/actors/hostility"
import { MARAUDERS } from "@/model/starreach/actors/marauders"
import { ACTOR_MODIFIERS } from "@/model/starreach/actors/modifiers"
import { PRIMITIVES } from "@/model/starreach/actors/primitives"
import { AI_CRISIS } from "@/model/starreach/ai/crisis"
import { AI_ENCLAVES } from "@/model/starreach/ai/enclaves"
import { AI_NATIVES } from "@/model/starreach/ai/natives" // M23
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

function step({ state }: StepParams): void {
	for (const record of state.actors.records) if (record.kind !== "nomad") ACTOR_EMPIRES.topUp({ state, empire: record.empire }) // M37 nomads live off their own economy
	BYPASSES.month({ state })
	ACTOR_HOSTILITY.sync({ state })
	FALLEN.month({ state })
	MARAUDERS.month({ state })
	GUARDIANS.month({ state })
	PRIMITIVES.month({ state })
	CRISIS.month({ state })
	SYNTH_QUEEN.month({ state }) // M41
	GRAY_GOO.month({ state }) // M52
	WAR_IN_HEAVEN.month({ state }) // M52
	FAUNA.month({ state })
	ENCLAVES.month({ state })
	CARAVANEERS.month({ state }) // M31
	NOMADS.month({ state }) // M37
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Galaxy actors", source: ACTOR_MODIFIERS.modifierSource }, { label: "Enclave deals", source: ENCLAVES.modifierSource }, { label: "Caravaneers", source: CARAVANEERS.modifierSource }, { label: "Arkship buildings", source: NOMAD_EFFECTS.modifierSource }],
	aiSteps: [AI_CRISIS.step, FAUNA_AI.step, AI_ENCLAVES.step, AI_NATIVES.step, AI_CARAVANEERS.step, AI_NOMADS.step],
	monthlySteps: [step],
	generationSteps: [ACTOR_PLACEMENT.place, NOMADS.place, FAUNA.place, ENCLAVES.place, CARAVANEERS.place],
}

export const ACTOR_MONTH = { registration }
