import type { ResourceId } from "@/model/starreach/economy/types"
import type { GameState } from "@/model/starreach/state/types"
import type { HullId } from "@/model/starreach/tables/types"

export type ResearchArea = "physics" | "society" | "engineering"

export type RuralDistrict = "generator" | "mining" | "farming"

export type PopCategory = "ruler" | "specialist" | "worker" | "civilian"

export type JobId =
	| "farmer"
	| "miner"
	| "technician"
	| "clerk"
	| "artisan"
	| "metallurgist"
	| "trader"
	| "bureaucrat"
	| "entertainer"
	| "soldier"
	| "politician"
	| "roboticist"
	| "colonist"
	| "healthcare"
	| "enforcer"
	| "telepath"
	| "culture-worker"
	| "criminal"
	| "deviant-drone"
	| "corrupt-drone"
	| "resort-worker"
	| "slave-overseer"
	| "augmentor" // M40
	| "identity-designer" // M40
	| `researcher:${ResearchArea}`

export type CrimeJobId = "criminal" | "deviant-drone" | "corrupt-drone"

export type StationKind = "research" | "mining"

export type WeaponClass = "kinetic" | "energy" | "explosive" | "strike-craft"


export type ModifierKey =
	| "colony-development-speed"
	| "waystation-cost"
	| "waystation-upgrade-cost"
	| "megastructure-cost:grand-archive"
	| "resettlement-cost"
	| `draw-chance:${string}`
	| "outpost-influence"
	| `research-category:${string}`
	| "outpost-distance"
	| "citizen-happiness"
	| "first-contact-speed"
	| "stockpile-cap:consumer-goods"
	| "claim-cost"
	| "operation-cost"
	| "election-variance"
	| "election-term"
	| "hull-repair"
	| "armor-repair"
	| "ship-accuracy-mult"
	| "district-housing:mining"
	| "natural-district-cap"
	| "colony-ship-food"
	| "colony-ship-alloys"
	| "ship-cost:colony" // earlyinc
	| "habitat-district-cost"
	| "slave-happiness"
	| "influential-workforce"
	| `job-output:${JobId}`
	| "job-output:all"
	| "job-output:worker"
	| "job-output:specialist"
	| "job-output:trade"
	| "job-output:researcher"
	| `job-upkeep:${JobId}`
	| "pop-growth"
	| "habitability"
	| `habitability:${string}`
	| "habitability-ceil" // M43
	| "habitability-floor"
	| `pop-output:${ResourceId}`
	| "housing-use"
	| "housing"
	| "housing-mult" // devastation
	| "job-upkeep:all" // devastation
	| "colony-start-city-districts"
	| "pop-upkeep"
	| "consumer-goods-upkeep"
	| "trade-output"
	| "influence-mult"
	| "building-upkeep:energy"
	| `job-trade-upkeep:${JobId}`
	| "unity-output"
	| "influence-income"
	| "energy-income"
	| "district-cap"
	| "district-cap-mult"
	| "district-housing:city"
	| "district-housing:arcology-housing"
	| `pop-trade:${PopCategory}`
	| `pop-consumer-goods:${PopCategory}`
	| `district-cap:${RuralDistrict}`
	| "building-cost"
	| "building-speed"
	| "district-cost"
	| "district-speed"
	| "assembly-speed"
	| "migration"
	| "migration-pull"
	| "amenities"
	| "amenities-flat"
	| "amenities-use"
	| "happiness"
	| "happiness:worker"
	| "happiness:ruler"
	| "happiness:specialist"
	| "happiness:civilian"
	| "political-power"
	| `political-power:${"ruler" | "specialist" | "worker" | "civilian"}`
	| "stability"
	| "crime"
	| "crime-mult"
	| "deviancy"
	| "deviancy-mult"
	| `job-slots:${CrimeJobId | "enforcer"}`
	| `job-per-crime:${CrimeJobId}`
	| `research-speed:${ResearchArea}`
	| "research-speed:all"
	| "tech-cost"
	| "tech-alternatives"
	| "empire-size"
	| "empire-size:pops"
	| "civic-points"
	| "leader-lifespan"
	| "leader-xp"
	| "leader-upkeep"
	| "leader-pool"
	| "external-leader-pool"
	| `leader-cap:${"scientist" | "official" | "commander"}`
	| "ruler-level"
	| "ship-fire-rate"
	| "ship-hull"
	| `ship-hull:${HullId}`
	| `ship-build-speed:${HullId}`
	| `ship-cost:${HullId}`
	| `ship-speed:${HullId}` // M43g
	| `ship-weapon-damage:${HullId}` // M43g
	| `weapon-damage:${WeaponClass}`
	| `weapon-fire-rate:${WeaponClass}`
	| `station-output:${StationKind}`
	| `job-extra:${JobId}:${ResourceId}`
	| `job-automation:${JobId}` // M27 automated workforce share
	| "assembly-points" // M27 flat assembly points
	| "station-hull"
	| "station-damage"
	| "platform-hull"
	| "starbase-upgrade-cost"
	| "starbase-upgrade-speed"
	| "starbase-building-cost"
	| "starbase-module-cost"
	| "army-damage:attack"
	| "army-morale-damage"
	| "ship-evasion-mult" // M46d
	| "army-morale"
	| "aura-intensity-add" // M46f
	| "aura-intensity-mult" // M46f
	| "aura-hyperlane-range" // M46f
	| "ship-sensor-range"
	| "ship-hyperlane-range"
	| "survey-speed"
	// movement audit 2026-12-19
	| "ship-windup"
	| "ship-interstellar-speed"
	| "ship-speed:science"
	| "ship-speed:military"
	| "excavation-speed"
	| "excavation-skill"
	| "discovery-site-chance"
	| "anomaly-chance"
	| "anomaly-research-speed"
	| "terraform-speed"
	| "habitat-district-cap"
	| "ship-speed"
	| "ship-cost"
	| "ship-armor"
	| "ship-shield"
	| "ship-evasion"
	| "weapon-damage"
	| "war-exhaustion"
	| "outpost-cost"
	| "logistic-upkeep"
	| "trade-fee"
	| "army-damage"
	| "army-collateral" // devastation
	| "army-damage:defense"
	| "army-health"
	| "defense-armies"
	| "army-cost"
	| "tradition-cost"
	| "ascension-slots"
	| "ascension-effect"
	| "purge-speed"
	| "ascension-cost"
	| "edict-capacity"
	| "edict-fund-mult" // M57
	| "edict-cost"
	| "edict-upkeep"
	| "robot-upkeep"
	| "founder-growth"
	| "contract-value"
	| "councilor-skill"
	| "ruler-xp"
	| "empire-size-penalty"
	| `ethic-attraction:${string}`
	| "envoys"
	| "naval-cap"
	| "starbase-capacity"
	| "starbase-upkeep"
	| "bombard-damage"
	| "megastructure-limit"
	| "diplomatic-weight"
	| "diplomatic-weight:economy"
	| "diplomatic-weight:technology"
	| "diplomatic-weight:fleet"
	| "command-limit"
	| "jumpdrive-range"
	| "jumpdrive-cooldown"
	| "intel-encryption"
	| "intel-decryption"
	| "intel-gain-speed"
	| "spy-network-daily"
	| "trait-points"
	| "trait-points:robot"
	| "trait-points:machine"
	| "trait-picks"
	| "trait-picks:robot"
	| "trait-picks:machine"
	| "modify-species-cost"
	| "refugee-attraction"
	| "robot-output"
	| "cyborg-output"
	| "shroud-delve-cooldown"
	| `attunement:${string}` // M46
	| `attunement-mult:${string}` // M46
	| "agenda-progress"
	| "faction-approval"
	| "faction-output"
	| "empire-size:systems"
	| "empire-size:colonies"
	| "empire-size:districts"
	| "tradition-cost:empire-size"
	| "leader-lifespan-mult"
	| "leader-trait-options"
	| "leader-initial-skill"
	| `leader-initial-skill:${"commander" | "official"}`
	| "leader-upkeep:commander"
	| "weapon-range"
	| "ship-upkeep"
	| "ship-upkeep:alloys"
	| "ship-upkeep:energy"
	| "ship-disengage"
	| "ship-disengage-chance"
	| "ship-disengage-opportunities"
	// M32 titan aura fleet modifiers
	| "ship-tracking"
	| "ship-hull-regen"
	| "ship-armor-regen"
	// M18 megastructures and terraforming
	| "megastructure-build-speed"
	| "megastructure-cost"
	| "megastructure-cost:unity"
	| "megastructure-cost:habitat"
	| "megastructure-cost:gate"
	| "megastructure-upkeep"
	| "megastructure-upkeep:energy"
	| "relay-upkeep:lattice-crystals"
	| "relay-upkeep:nebular-gas"
	| "relay-upkeep:volatile-particulates"
	| "arc-furnace-limit"
	| "swarm-limit" // M47
	| "citadel-limit" // M47
	| "stockpile-cap:energy" // M47
	| "job-naval-cap:researcher" // M43g
	| "job-naval-cap:metallurgist" // M43g
	| "conduit-spawnrate" // M43c
	| "conduit-spawnrate-switch" // M43c
	| "home-territory-fire-rate" // M43c
	| "terraform-cost"
	| "ship-cost:military"
	| "capture-chance" // M35
	| "capture-amount" // M35
	| "vivarium-capacity-mult" // M35
	| "vivarium-capacity-add" // M39
	| "damage-vs-voidworms" // M39b
	| "voidworms-bombard-damage" // M39b
	| "mutation-slots" // M39
	| "auto-mod-monthly-add" // M40b
	| "auto-mod-monthly-mult" // M40b
	| "specimens-mult" // M39
	| `specimens-mult:${string}` // M39
	| "exhibit-unlock-cost" // M39
	| "specimen-selling" // M39
	| "ship-build-speed"
	| "blocker-speed"
	| `district-cap-class:${string}`
	| "envoy-improve"
	| "max-rivalries" // M56
	| "border-friction" // M56
	| "trust-cap"
	| "starbase-capacity-mult"
	| "starbase-building-speed"
	| "starbase-module-speed"
	| "government-ethic-attraction"
	// M59 ascension perks and colony development
	| "waystation-influence-cost"
	| "waystation-stockpile-capacity"
	| "rare-tech-draw-chance"
	| "job-output:ruler"
	| "artificial-district-cap"
	// M21 starbase buildings, detection and cloaking
	| "stockpile-cap"
	| "detection-strength"
	| "cloaking-strength"
	// M31 branch offices
	| "branch-office-value"
	| "branch-office-cost"
	| "branch-office-empire-size"
	| "branch-office-holding-crime"
	| "crime-floor"
	| "job-slots:capital-trader"
	// M30 gestalt node leaders
	| "councilor-xp"
	| `councilor-xp:${"gestalt-growth" | "gestalt-cognitive" | "gestalt-regulatory" | "gestalt-legion"}`
	| "restored-node-skill"
	// M49 leader traits
	| "leader-skill-add"
	| "leader-xp:scientist"
	| "leader-negative-traits"
	| "leader-cost"
	| `leader-resource:${ResourceId}`

export type ModifierScope =
	| { kind: "empire"; empire: number }
	| { kind: "colony"; colony: number }
	| { kind: "fleet"; fleet: number }
	| { kind: "area"; empire: number; area: ResearchArea }
	| { kind: "group"; empire: number; colony: number; species: number; ethic: string }

export type ModifierSet = Partial<Record<ModifierKey, number>>

export type ModifierQuery = {
	state: GameState
	scope: ModifierScope
}

export type MergeParams = { sets: readonly ModifierSet[] }

export type ModifierSource = (query: ModifierQuery) => ModifierSet

export type Stamped = { stamp: readonly unknown[]; value: ModifierSet }

export type StampedParams = {
	cache: WeakMap<object, Stamped>
	owner: object
	stamp: readonly unknown[]
	compute: () => ModifierSet
}

export type RememberParams = { key: string; compute: () => ModifierSet }

export type MemoParams<T> = { key: string; compute: () => T }

export type AccumulateParams = { total: Record<string, number>; set: Record<string, number | undefined> }

export type NamedSource = { label: string; source: ModifierSource }

export type ExplainLineKind = "base" | "modifier" | "term" | "clamp"

export type ExplainLine = { source: string; kind: ExplainLineKind; value: number }

export type ExplainParams = { state: GameState; scope: ModifierScope; key: ModifierKey }

export type WalkEntry = { label: string; set: Record<string, number | undefined> }

export type WalkParams = { query: ModifierQuery; visit: (entry: WalkEntry) => void }

export type BalanceParams = { lines: ExplainLine[]; total: number }

export type ScaleParams = { lines: ExplainLine[]; factors: ExplainLine[] }

export type RemainderParams = BalanceParams & { source: string; kind: ExplainLineKind }
