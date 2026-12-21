import { COMMAND_LOG } from "@/model/starreach/commands/log"
import { CLAIMS } from "@/model/starreach/claims"
import type { ClaimParams } from "@/model/starreach/claims/types"
import { ARMIES } from "@/model/starreach/armies"
import { WAR } from "@/model/starreach/war"
import { ESPIONAGE } from "@/model/starreach/espionage"
import type { EspionageParams } from "@/model/starreach/espionage/types"
import { REVOLTS } from "@/model/starreach/revolts"
import type { RevoltParams } from "@/model/starreach/revolts/types"
import { SHORTAGES } from "@/model/starreach/shortages"
import type { ShortageParams } from "@/model/starreach/shortages/types"
import type { WarParams } from "@/model/starreach/war/types"
import { COMMUNITY_COMMANDS } from "@/model/starreach/diplomacy/community/commands"
import type { CommunityParams } from "@/model/starreach/diplomacy/community/types"
import { FEDERATION_COMMANDS } from "@/model/starreach/diplomacy/federations/commands"
import type { FederationParams } from "@/model/starreach/diplomacy/federations/types"
import { DIPLOMACY_ACTIONS } from "@/model/starreach/diplomacy/relations/actions"
import type { DiplomacyParams } from "@/model/starreach/diplomacy/relations/actions/types"
import { SUBJECT_ACTIONS } from "@/model/starreach/diplomacy/subjects/actions"
import type { SubjectParams } from "@/model/starreach/diplomacy/subjects/actions/types"
import type { ArmyParams } from "@/model/starreach/armies/types"
import { FTL } from "@/model/starreach/ftl"
import type { JumpParams } from "@/model/starreach/ftl/types"
import { EVENT_CHAINS } from "@/model/starreach/events"
import type { EventParams } from "@/model/starreach/events/types"
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"
import type { MegastructureParams } from "@/model/starreach/megastructures/types"
import { TERRAFORM } from "@/model/starreach/terraform"
import type { TerraformParams } from "@/model/starreach/terraform/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { LEADERS } from "@/model/starreach/leaders"
import type { LeaderParams } from "@/model/starreach/leaders/types"
import { DESIGNER } from "@/model/starreach/designs"
import type { DesignParams } from "@/model/starreach/designs/types"
import { QUEUE } from "@/model/starreach/colonies/queue"
import type { QueueParams } from "@/model/starreach/colonies/queue/types"
import { FLEET_ORDERS } from "@/model/starreach/fleets/orders"
import type { OrderCommandParams } from "@/model/starreach/fleets/orders/types"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import type { YardParams } from "@/model/starreach/fleets/yards/types"
import { DECISIONS } from "@/model/starreach/sectors/decisions"
import type { DecisionParams } from "@/model/starreach/sectors/decisions/types"
import { ASCENSION } from "@/model/starreach/politics/ascension"
import type { AscensionParams } from "@/model/starreach/politics/ascension/types"
import { TRADITIONS } from "@/model/starreach/politics/traditions"
import type { TraditionParams } from "@/model/starreach/politics/traditions/types"
import { POPS } from "@/model/starreach/pops"
import { SPECIES_MODIFICATION } from "@/model/starreach/species/modification"
import type { ModifyParams } from "@/model/starreach/species/modification/types"
import type { RightsParams } from "@/model/starreach/pops/types"
import { RESEARCH } from "@/model/starreach/research"
import type { ResearchParams } from "@/model/starreach/research/types"
import { STARBASES } from "@/model/starreach/starbases"
import { STARBASE_RINGS } from "@/model/starreach/starbases/rings" // M33
import type { RingParams } from "@/model/starreach/starbases/rings/types" // M33
import type { StarbaseParams } from "@/model/starreach/starbases/types"
import { TERRITORY } from "@/model/starreach/territory"
import { MARKET } from "@/model/starreach/market"
import type { MarketParams } from "@/model/starreach/market/types"
import { COUNCIL } from "@/model/starreach/politics/council"
import type { CouncilParams } from "@/model/starreach/politics/council/types"
import { FACTIONS } from "@/model/starreach/politics/factions"
import type { FactionParams } from "@/model/starreach/politics/factions/types"
import { SHROUD } from "@/model/starreach/shroud"
import type { ShroudParams } from "@/model/starreach/shroud/types"
import { PRIMITIVES } from "@/model/starreach/actors/primitives" // M23
import type { NativeParams } from "@/model/starreach/actors/primitives/types" // M23
import { EVOPRED } from "@/model/starreach/evolutionary-predators" // M36
import { MUTATION } from "@/model/starreach/mutation" // M36
import type { MutationParams } from "@/model/starreach/mutation/types" // M36
import type { EvopredParams } from "@/model/starreach/evolutionary-predators/types" // M36
import { ENCLAVES } from "@/model/starreach/actors/enclaves"
import { BRANCH_OFFICES } from "@/model/starreach/branch-offices" // M31
import { APOCALYPSE } from "@/model/starreach/apocalypse" // M32
import type { ApocalypseParams } from "@/model/starreach/apocalypse/types" // M32
import type { BranchOfficeParams } from "@/model/starreach/branch-offices/types" // M31
import { CARAVANEERS } from "@/model/starreach/actors/caravaneers" // M31
import type { CaravanParams } from "@/model/starreach/actors/caravaneers/types" // M31
import type { EnclaveParams } from "@/model/starreach/actors/enclaves/types"
import { ARTIFACT } from "@/model/starreach/artifacts"
import type { ArtifactParams } from "@/model/starreach/artifacts/types"
import { RELIC } from "@/model/starreach/relics"
import type { RelicParams } from "@/model/starreach/relics/types"
import { EDICTS } from "@/model/starreach/politics/edicts"
import type { EdictParams } from "@/model/starreach/politics/edicts/types"
import { POLICIES } from "@/model/starreach/politics/policies"
import { PREFERENCE_POLICY } from "@/model/starreach/designs/preferences/policy"
import { SHIP_PREFERENCES } from "@/model/starreach/designs/preferences"
import type { PolicyParams } from "@/model/starreach/politics/policies/types"
import type { TerritoryParams } from "@/model/starreach/territory/types"
import type {
	CommandKind,
	CommandParams,
	CommandResult,
} from "@/model/starreach/commands/types"

type Validator = (params: CommandParams) => CommandResult

type Mutator = (params: CommandParams) => void

const designValidator: Validator = (params) => DESIGNER.validate(params as DesignParams)
const designMutator: Mutator = (params) => DESIGNER.apply(params as DesignParams)
const queueValidator: Validator = (params) => QUEUE.validate(params as QueueParams)
const queueMutator: Mutator = (params) => QUEUE.apply(params as QueueParams)
const rightsValidator: Validator = (params) => POPS.validate(params as RightsParams)
const rightsMutator: Mutator = (params) => POPS.apply(params as RightsParams)
const researchValidator: Validator = (params) => RESEARCH.validate(params as ResearchParams)
const researchMutator: Mutator = (params) => RESEARCH.apply(params as ResearchParams)
const orderValidator: Validator = (params) => FLEET_ORDERS.validate(params as OrderCommandParams)
const orderMutator: Mutator = (params) => FLEET_ORDERS.apply(params as OrderCommandParams)
const yardValidator: Validator = (params) => SHIPYARDS.validate(params as YardParams)
const yardMutator: Mutator = (params) => SHIPYARDS.apply(params as YardParams)
const starbaseValidator: Validator = (params) => STARBASES.validate(params as StarbaseParams)
const starbaseMutator: Mutator = (params) => STARBASES.apply(params as StarbaseParams)
const ringValidator: Validator = (params) => STARBASE_RINGS.validate(params as RingParams) // M33
const ringMutator: Mutator = (params) => STARBASE_RINGS.apply(params as RingParams) // M33
const territoryValidator: Validator = (params) => TERRITORY.validate(params as TerritoryParams)
const territoryMutator: Mutator = (params) => TERRITORY.apply(params as TerritoryParams)

const policyValidator: Validator = (params) => POLICIES.validate(params as PolicyParams)
const policyMutator: Mutator = (params) => {
	const { state, command } = params as PolicyParams
	POLICIES.apply({ state, command })
	if (PREFERENCE_POLICY.GROUPS.has(command.group)) SHIP_PREFERENCES.sync({ state, empire: command.empire })
}
const edictValidator: Validator = (params) => EDICTS.validate(params as EdictParams)
const edictMutator: Mutator = (params) => EDICTS.apply(params as EdictParams)

const factionValidator: Validator = (params) => FACTIONS.validate(params as FactionParams)
const factionMutator: Mutator = (params) => FACTIONS.apply(params as FactionParams)
const councilValidator: Validator = (params) => COUNCIL.validate(params as CouncilParams)
const councilMutator: Mutator = (params) => COUNCIL.apply(params as CouncilParams)
const marketValidator: Validator = (params) => MARKET.validate(params as MarketParams)
const marketMutator: Mutator = (params) => MARKET.apply(params as MarketParams)

const decisionValidator: Validator = (params) => DECISIONS.validate(params as DecisionParams)
const decisionMutator: Mutator = (params) => DECISIONS.apply(params as DecisionParams)
const traditionValidator: Validator = (params) => TRADITIONS.validate(params as TraditionParams)
const traditionMutator: Mutator = (params) => TRADITIONS.apply(params as TraditionParams)

const armyValidator: Validator = (params) => ARMIES.validate(params as ArmyParams)
const armyMutator: Mutator = (params) => ARMIES.apply(params as ArmyParams)

const jumpValidator: Validator = (params) => FTL.validate(params as JumpParams)
const jumpMutator: Mutator = (params) => FTL.apply(params as JumpParams)

const claimValidator: Validator = (params) => CLAIMS.validate(params as ClaimParams)
const claimMutator: Mutator = (params) => CLAIMS.apply(params as ClaimParams)

const diplomacyValidator: Validator = (params) => DIPLOMACY_ACTIONS.validate(params as DiplomacyParams)
const diplomacyMutator: Mutator = (params) => DIPLOMACY_ACTIONS.apply(params as DiplomacyParams)

const federationValidator: Validator = (params) => FEDERATION_COMMANDS.validate(params as FederationParams)
const federationMutator: Mutator = (params) => FEDERATION_COMMANDS.apply(params as FederationParams)

const communityValidator: Validator = (params) => COMMUNITY_COMMANDS.validate(params as CommunityParams)
const communityMutator: Mutator = (params) => COMMUNITY_COMMANDS.apply(params as CommunityParams)

const espionageValidator: Validator = (params) => ESPIONAGE.validate(params as EspionageParams)
const espionageMutator: Mutator = (params) => ESPIONAGE.apply(params as EspionageParams)
const revoltValidator: Validator = (params) => REVOLTS.validate(params as RevoltParams)
const revoltMutator: Mutator = (params) => REVOLTS.apply(params as RevoltParams)
const shortageValidator: Validator = (params) => SHORTAGES.validate(params as ShortageParams)
const shortageMutator: Mutator = (params) => SHORTAGES.apply(params as ShortageParams)

const modifyValidator: Validator = (params) => SPECIES_MODIFICATION.validate(params as ModifyParams)
const modifyMutator: Mutator = (params) => SPECIES_MODIFICATION.apply(params as ModifyParams)

const megastructureValidator: Validator = (params) => MEGASTRUCTURES.validate(params as MegastructureParams)
const megastructureMutator: Mutator = (params) => MEGASTRUCTURES.apply(params as MegastructureParams)
const terraformValidator: Validator = (params) => TERRAFORM.validate(params as TerraformParams)
const terraformMutator: Mutator = (params) => TERRAFORM.apply(params as TerraformParams)

const eventValidator: Validator = (params) => EVENT_CHAINS.validate(params as EventParams)
const eventMutator: Mutator = (params) => EVENT_CHAINS.apply(params as EventParams)
const relicValidator: Validator = (params) => RELIC.validate(params as RelicParams)
const relicMutator: Mutator = (params) => RELIC.apply(params as RelicParams)
const artifactValidator: Validator = (params) => ARTIFACT.validate(params as ArtifactParams)
const artifactMutator: Mutator = (params) => ARTIFACT.apply(params as ArtifactParams)
const enclaveValidator: Validator = (params) => ENCLAVES.validate(params as EnclaveParams)
const enclaveMutator: Mutator = (params) => ENCLAVES.apply(params as EnclaveParams)
const branchOfficeValidator: Validator = (params) => BRANCH_OFFICES.validate(params as BranchOfficeParams) // M31
const branchOfficeMutator: Mutator = (params) => BRANCH_OFFICES.apply(params as BranchOfficeParams) // M31
const caravanValidator: Validator = (params) => CARAVANEERS.validate(params as CaravanParams) // M31
const caravanMutator: Mutator = (params) => CARAVANEERS.apply(params as CaravanParams) // M31
const apocalypseValidator: Validator = (params) => APOCALYPSE.validate(params as ApocalypseParams) // M32
const apocalypseMutator: Mutator = (params) => APOCALYPSE.apply(params as ApocalypseParams) // M32
const shroudValidator: Validator = (params) => SHROUD.validate(params as ShroudParams)
const shroudMutator: Mutator = (params) => SHROUD.apply(params as ShroudParams)
const nativeValidator: Validator = (params) => PRIMITIVES.validate(params as NativeParams) // M23
const nativeMutator: Mutator = (params) => PRIMITIVES.apply(params as NativeParams) // M23
const evopredValidator: Validator = (params) => EVOPRED.validate(params as EvopredParams) // M36
const evopredMutator: Mutator = (params) => EVOPRED.apply(params as EvopredParams) // M36
const mutationValidator: Validator = (params) => MUTATION.validate(params as MutationParams) // M36
const mutationMutator: Mutator = (params) => MUTATION.apply(params as MutationParams) // M36

const warValidator: Validator = (params) => WAR.validate(params as WarParams)
const warMutator: Mutator = (params) => WAR.apply(params as WarParams)

const subjectValidator: Validator = (params) => SUBJECT_ACTIONS.validate(params as SubjectParams)
const subjectMutator: Mutator = (params) => SUBJECT_ACTIONS.apply(params as SubjectParams)

const leaderValidator: Validator = (params) => LEADERS.validate(params as LeaderParams)
const leaderMutator: Mutator = (params) => LEADERS.apply(params as LeaderParams)

const VALIDATORS: Record<CommandKind, Validator> = {
	noop: ({ command }) =>
		Number.isInteger(command.empire) && command.empire >= 0
			? { accepted: true }
			: { accepted: false, reason: "invalid-empire" },
	"design-ships": designValidator,
	"queue-district": queueValidator,
	"queue-zone": queueValidator,
	"queue-building": queueValidator,
	"upgrade-building": queueValidator,
	"upgrade-capital": queueValidator,
	"clear-blocker": queueValidator,
	resettle: rightsValidator,
	"set-citizenship": rightsValidator,
	"set-living-standard": rightsValidator,
	"set-purge": rightsValidator,
	"set-integration": rightsValidator,
	"modify-species": modifyValidator,
	"build-megastructure": megastructureValidator,
	"upgrade-megastructure": megastructureValidator,
	"set-overclock": megastructureValidator, // M47
	"fire-dyson-gun": megastructureValidator, // M47
	terraform: terraformValidator,
	"choose-research": researchValidator,
	"build-outpost": territoryValidator,
	"build-station": territoryValidator,
	colonize: territoryValidator,
	"move-fleet": orderValidator,
	"merge-fleet": orderValidator,
	"split-fleet": orderValidator,
	"build-ship": yardValidator,
	"upgrade-starbase": starbaseValidator,
	"build-starbase-module": starbaseValidator,
	"build-starbase-building": starbaseValidator,
	"build-platform": starbaseValidator,
	"upgrade-ring": ringValidator, // M33
	"build-ring-module": ringValidator, // M33
	"build-ring-building": ringValidator, // M33
	"recruit-leader": leaderValidator,
	"dismiss-leader": leaderValidator,
	"assign-leader": leaderValidator,
	"choose-leader-trait": leaderValidator,
	jump: jumpValidator,
	"build-army": armyValidator,
	invade: armyValidator,
	"set-policy": policyValidator,
	"enact-edict": edictValidator,
	"revoke-edict": edictValidator,
	"enact-decision": decisionValidator,
	"adopt-tradition": traditionValidator,
	"take-tradition": traditionValidator,
	"ascend-colony": (params) => ASCENSION.validate(params as AscensionParams),
	"take-ascension-perk": traditionValidator,
	"promote-faction": factionValidator,
	"suppress-faction": factionValidator,
	"cancel-promote": factionValidator,
	"cancel-suppress": factionValidator,
	"assign-councilor": councilValidator,
	"release-councilor": councilValidator,
	"set-agenda": councilValidator,
	"market-trade": marketValidator,
	"claim-system": claimValidator,
	"propose-pact": diplomacyValidator,
	"break-pact": diplomacyValidator,
	"declare-rival": diplomacyValidator,
	"end-rivalry": diplomacyValidator,
	"insult": diplomacyValidator,
	"close-borders": diplomacyValidator,
	"open-borders": diplomacyValidator,
	"assign-envoy": diplomacyValidator,
	"recall-envoy": diplomacyValidator,
	"offer-subjugation": subjectValidator,
	"integrate-subject": subjectValidator,
	"renegotiate-subject": subjectValidator, // M34
	"set-subject-tithe": subjectValidator, // M36
	"build-holding": subjectValidator, // M34
	"declare-war": warValidator,
	"offer-peace": warValidator,
	"form-federation": federationValidator,
	"invite-to-federation": federationValidator,
	"leave-federation": federationValidator,
	"kick-from-federation": federationValidator,
	"propose-federation-law": federationValidator, // M51f
	"build-federation-ship": federationValidator, // M51f
	"join-community": communityValidator,
	"leave-community": communityValidator,
	"propose-resolution": communityValidator,
	"veto-resolution": communityValidator,
	"vote-resolution": communityValidator,
	"withdraw-resolution": communityValidator,
	"emergency-measure": communityValidator,
	"freeze-resolution": communityValidator,
	"end-session": communityValidator,
	"call-in-favor": communityValidator,
	"build-spy-network": espionageValidator,
	"start-operation": espionageValidator,
	"set-revolt-approach": revoltValidator,
	"set-shortage-approach": shortageValidator,
	"choose-event-option": eventValidator,
	"activate-relic": relicValidator,
	"artifact-action": artifactValidator,
	"enclave-deal": enclaveValidator,
	"branch-office": branchOfficeValidator, // M31
	caravan: caravanValidator, // M31
	"destroy-planet": apocalypseValidator, // M32
	"choose-planet-killer": apocalypseValidator, // M32
	"delve-shroud": shroudValidator,
	"contact-patron": shroudValidator,
	"assign-patron-envoy": shroudValidator,
	"activate-accord": shroudValidator,
	"answer-great-patron": shroudValidator,
	"recall-patron-envoy": shroudValidator,
	"build-observation-post": nativeValidator, // M23
	"uplift-primitive": nativeValidator,
	"integrate-primitive": nativeValidator,
	"enlighten-primitive": nativeValidator,
	"invade-primitive": nativeValidator,
	"set-evopred-approach": evopredValidator, // M36
	"choose-evopred-reward": evopredValidator,
	"choose-mutation-ascension": mutationValidator, // M36
}

const MUTATORS: Record<CommandKind, Mutator> = {
	noop: () => undefined,
	"design-ships": designMutator,
	"queue-district": queueMutator,
	"queue-zone": queueMutator,
	"queue-building": queueMutator,
	"upgrade-building": queueMutator,
	"upgrade-capital": queueMutator,
	"clear-blocker": queueMutator,
	resettle: rightsMutator,
	"set-citizenship": rightsMutator,
	"set-living-standard": rightsMutator,
	"set-purge": rightsMutator,
	"set-integration": rightsMutator,
	"modify-species": modifyMutator,
	"build-megastructure": megastructureMutator,
	"upgrade-megastructure": megastructureMutator,
	"set-overclock": megastructureMutator, // M47
	"fire-dyson-gun": megastructureMutator, // M47
	terraform: terraformMutator,
	"choose-research": researchMutator,
	"build-outpost": territoryMutator,
	"build-station": territoryMutator,
	colonize: territoryMutator,
	"move-fleet": orderMutator,
	"merge-fleet": orderMutator,
	"split-fleet": orderMutator,
	"build-ship": yardMutator,
	"upgrade-starbase": starbaseMutator,
	"build-starbase-module": starbaseMutator,
	"build-starbase-building": starbaseMutator,
	"build-platform": starbaseMutator,
	"upgrade-ring": ringMutator, // M33
	"build-ring-module": ringMutator, // M33
	"build-ring-building": ringMutator, // M33
	"recruit-leader": leaderMutator,
	"dismiss-leader": leaderMutator,
	"assign-leader": leaderMutator,
	"choose-leader-trait": leaderMutator,
	jump: jumpMutator,
	"build-army": armyMutator,
	invade: armyMutator,
	"set-policy": policyMutator,
	"enact-edict": edictMutator,
	"revoke-edict": edictMutator,
	"enact-decision": decisionMutator,
	"adopt-tradition": traditionMutator,
	"take-tradition": traditionMutator,
	"ascend-colony": (params) => ASCENSION.apply(params as AscensionParams),
	"take-ascension-perk": traditionMutator,
	"promote-faction": factionMutator,
	"suppress-faction": factionMutator,
	"cancel-promote": factionMutator,
	"cancel-suppress": factionMutator,
	"assign-councilor": councilMutator,
	"release-councilor": councilMutator,
	"set-agenda": councilMutator,
	"market-trade": marketMutator,
	"claim-system": claimMutator,
	"propose-pact": diplomacyMutator,
	"break-pact": diplomacyMutator,
	"declare-rival": diplomacyMutator,
	"end-rivalry": diplomacyMutator,
	"insult": diplomacyMutator,
	"close-borders": diplomacyMutator,
	"open-borders": diplomacyMutator,
	"assign-envoy": diplomacyMutator,
	"recall-envoy": diplomacyMutator,
	"offer-subjugation": subjectMutator,
	"integrate-subject": subjectMutator,
	"renegotiate-subject": subjectMutator, // M34
	"set-subject-tithe": subjectMutator, // M36
	"build-holding": subjectMutator, // M34
	"declare-war": warMutator,
	"offer-peace": warMutator,
	"form-federation": federationMutator,
	"invite-to-federation": federationMutator,
	"leave-federation": federationMutator,
	"kick-from-federation": federationMutator,
	"propose-federation-law": federationMutator, // M51f
	"build-federation-ship": federationMutator, // M51f
	"join-community": communityMutator,
	"leave-community": communityMutator,
	"propose-resolution": communityMutator,
	"veto-resolution": communityMutator,
	"vote-resolution": communityMutator,
	"withdraw-resolution": communityMutator,
	"emergency-measure": communityMutator,
	"freeze-resolution": communityMutator,
	"end-session": communityMutator,
	"call-in-favor": communityMutator,
	"build-spy-network": espionageMutator,
	"start-operation": espionageMutator,
	"set-revolt-approach": revoltMutator,
	"set-shortage-approach": shortageMutator,
	"choose-event-option": eventMutator,
	"activate-relic": relicMutator,
	"artifact-action": artifactMutator,
	"enclave-deal": enclaveMutator,
	"branch-office": branchOfficeMutator, // M31
	caravan: caravanMutator, // M31
	"destroy-planet": apocalypseMutator, // M32
	"choose-planet-killer": apocalypseMutator, // M32
	"delve-shroud": shroudMutator,
	"contact-patron": shroudMutator,
	"assign-patron-envoy": shroudMutator,
	"activate-accord": shroudMutator,
	"answer-great-patron": shroudMutator,
	"recall-patron-envoy": shroudMutator,
	"build-observation-post": nativeMutator, // M23
	"uplift-primitive": nativeMutator,
	"integrate-primitive": nativeMutator,
	"enlighten-primitive": nativeMutator,
	"invade-primitive": nativeMutator,
	"set-evopred-approach": evopredMutator, // M36
	"choose-evopred-reward": evopredMutator,
	"choose-mutation-ascension": mutationMutator, // M36
}

function validate(params: CommandParams): CommandResult {
	return VALIDATORS[params.command.kind](params)
}

function apply(params: CommandParams): CommandResult {
	const { state, command } = params
	const result = validate(params)
	COMMAND_LOG.record({
		state,
		entry: {
			day: state.day,
			kind: command.kind,
			accepted: result.accepted,
			reason: "reason" in result ? result.reason : "",
			command,
		},
	})
	if (result.accepted) {
		MUTATORS[command.kind](params)
		MODIFIERS.invalidate()
	}
	return result
}

export const COMMANDS = {
	validate,
	apply,
}
