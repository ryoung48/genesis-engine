import type { EnclaveDealCommand, EnclaveRejection } from "@/model/starreach/actors/enclaves/types"
import type { BranchOfficeCommand, BranchOfficeRejection } from "@/model/starreach/branch-offices/types" // M31
import type { CaravanCommand, CaravanRejection } from "@/model/starreach/actors/caravaneers/types" // M31
import type { ApocalypseCommand, ApocalypseRejection } from "@/model/starreach/apocalypse/types" // M32
import type { ShroudCommand, ShroudRejection } from "@/model/starreach/shroud/types"
import type { NativeCommand, NativeRejection } from "@/model/starreach/actors/primitives/types" // M23
import type { EvopredCommand, EvopredRejection } from "@/model/starreach/evolutionary-predators/types" // M36
import type { ChooseMutationCommand, MutationRejection } from "@/model/starreach/mutation/types" // M36
import type { ArtifactActionCommand, ArtifactRejection } from "@/model/starreach/artifacts/types"
import type { ActivateRelicCommand, RelicRejection } from "@/model/starreach/relics/types"
import type { ClaimRejection, ClaimSystemCommand } from "@/model/starreach/claims/types"
import type { CommunityCommand, CommunityRejection } from "@/model/starreach/diplomacy/community/types"
import type { FederationCommand, FederationRejection } from "@/model/starreach/diplomacy/federations/types"
import type { DiplomacyCommand } from "@/model/starreach/diplomacy/relations/actions/types"
import type { DiplomacyRejection } from "@/model/starreach/diplomacy/relations/types"
import type { DeclareWarCommand, OfferPeaceCommand, WarRejection } from "@/model/starreach/war/types"
import type { SubjectCommand } from "@/model/starreach/diplomacy/subjects/actions/types"
import type { SubjectRejection } from "@/model/starreach/diplomacy/subjects/types"
import type { ArmyCommand, ArmyRejection } from "@/model/starreach/armies/types"
import type { DesignRejection, DesignShipsCommand } from "@/model/starreach/designs/types"
import type { JumpCommand, JumpRejection } from "@/model/starreach/ftl/types"
import type { LeaderCommand, LeaderRejection } from "@/model/starreach/leaders/types"
import type { FleetCommand, FleetRejection } from "@/model/starreach/fleets/types"
import type { BuildShipCommand, YardRejection } from "@/model/starreach/fleets/yards/types"
import type { QueueCommand, QueueRejection } from "@/model/starreach/colonies/queue/types"
import type { RightsCommand, RightsRejection } from "@/model/starreach/pops/types"
import type { ChooseResearchCommand, ResearchRejection } from "@/model/starreach/research/types"
import type { EspionageCommand, EspionageRejection } from "@/model/starreach/espionage/types"
import type { RevoltRejection, SetRevoltApproachCommand } from "@/model/starreach/revolts/types"
import type { SetShortageApproachCommand, ShortageRejection } from "@/model/starreach/shortages/types"
import type { ModifyRejection, ModifySpeciesCommand } from "@/model/starreach/species/modification/types"
import type { MegastructureCommand, MegastructureRejection } from "@/model/starreach/megastructures/types"
import type { TerraformCommand, TerraformRejection } from "@/model/starreach/terraform/types"
import type { ChooseEventOptionCommand, EventRejection } from "@/model/starreach/events/types"
import type { GameState } from "@/model/starreach/state/types"
import type { DecisionRejection, EnactDecisionCommand } from "@/model/starreach/sectors/decisions/types"
import type { StarbaseCommand, StarbaseRejection } from "@/model/starreach/starbases/types"
import type { RingCommand } from "@/model/starreach/starbases/rings/types" // M33
import type { AscendColonyCommand, AscensionRejection } from "@/model/starreach/politics/ascension/types"
import type { TraditionCommand, TraditionRejection } from "@/model/starreach/politics/traditions/types"
import type { ProjectRejection } from "@/model/starreach/territory/projects/types"
import type { TerritoryCommand } from "@/model/starreach/territory/types"
import type { MarketRejection, MarketTradeCommand } from "@/model/starreach/market/types"
import type { CouncilCommand, CouncilRejection } from "@/model/starreach/politics/council/types"
import type { FactionCommand, FactionRejection } from "@/model/starreach/politics/factions/types"
import type { EdictCommand, EdictRejection } from "@/model/starreach/politics/edicts/types"
import type { PolicyRejection, SetPolicyCommand } from "@/model/starreach/politics/policies/types"

export type CommandKind = "noop" | DesignShipsCommand["kind"] | QueueCommand["kind"] | RightsCommand["kind"] | ChooseResearchCommand["kind"] | TerritoryCommand["kind"] | FleetCommand["kind"] | ArmyCommand["kind"] | BuildShipCommand["kind"] | LeaderCommand["kind"] | StarbaseCommand["kind"] | RingCommand["kind"] | JumpCommand["kind"] | SetPolicyCommand["kind"] | EdictCommand["kind"] | TraditionCommand["kind"] | AscendColonyCommand["kind"] | EnactDecisionCommand["kind"] | FactionCommand["kind"] | CouncilCommand["kind"] | MarketTradeCommand["kind"] | ClaimSystemCommand["kind"] | DiplomacyCommand["kind"] | SubjectCommand["kind"] | FederationCommand["kind"] | CommunityCommand["kind"] | DeclareWarCommand["kind"] | OfferPeaceCommand["kind"] | EspionageCommand["kind"] | SetRevoltApproachCommand["kind"] | SetShortageApproachCommand["kind"] | ModifySpeciesCommand["kind"] | MegastructureCommand["kind"] | TerraformCommand["kind"] | ChooseEventOptionCommand["kind"] | ActivateRelicCommand["kind"] | ArtifactActionCommand["kind"] | EnclaveDealCommand["kind"] | BranchOfficeCommand["kind"] | CaravanCommand["kind"] | ApocalypseCommand["kind"] | ShroudCommand["kind"] | NativeCommand["kind"] | EvopredCommand["kind"] | ChooseMutationCommand["kind"]

export type Command = { kind: "noop"; empire: number } | DesignShipsCommand | QueueCommand | RightsCommand | ChooseResearchCommand | TerritoryCommand | FleetCommand | ArmyCommand | BuildShipCommand | LeaderCommand | StarbaseCommand | RingCommand | SetPolicyCommand | EdictCommand | JumpCommand | TraditionCommand | AscendColonyCommand | EnactDecisionCommand | FactionCommand | CouncilCommand | MarketTradeCommand | ClaimSystemCommand | DiplomacyCommand | SubjectCommand | FederationCommand | CommunityCommand | DeclareWarCommand | OfferPeaceCommand | EspionageCommand | SetRevoltApproachCommand | SetShortageApproachCommand | ModifySpeciesCommand | MegastructureCommand | TerraformCommand | ChooseEventOptionCommand | ActivateRelicCommand | ArtifactActionCommand | EnclaveDealCommand | BranchOfficeCommand | CaravanCommand | ApocalypseCommand | ShroudCommand | NativeCommand | EvopredCommand | ChooseMutationCommand

export type CommandRejection = "invalid-empire" | DesignRejection | QueueRejection | RightsRejection | ResearchRejection | ProjectRejection | FleetRejection | ArmyRejection | YardRejection | LeaderRejection | StarbaseRejection | PolicyRejection | EdictRejection | JumpRejection | TraditionRejection | AscensionRejection | DecisionRejection | FactionRejection | CouncilRejection | MarketRejection | ClaimRejection | DiplomacyRejection | SubjectRejection | FederationRejection | CommunityRejection | WarRejection | EspionageRejection | RevoltRejection | ShortageRejection | ModifyRejection | MegastructureRejection | TerraformRejection | EventRejection | RelicRejection | ArtifactRejection | EnclaveRejection | BranchOfficeRejection | CaravanRejection | ApocalypseRejection | ShroudRejection | NativeRejection | EvopredRejection | MutationRejection

export type CommandResult =
	| { accepted: true }
	| { accepted: false; reason: CommandRejection }

export type CommandParams = {
	state: GameState
	command: Command
}
