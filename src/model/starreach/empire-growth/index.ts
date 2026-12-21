import { NATION_COLORS } from "@/model/shared/color/nation-colors"
import { RNG } from "@/model/shared/random/rng"
import { GALAXY_IDENTITY } from "@/model/celestial/galaxy/galaxy-identity"
import { ARMIES } from "@/model/starreach/armies"
import { ARTIFACT } from "@/model/starreach/artifacts"
import { COMPOSITION } from "@/model/starreach/composition"
import { DESIGNER } from "@/model/starreach/designs"
import { SHIP_PREFERENCES } from "@/model/starreach/designs/preferences"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { ECONOMY } from "@/model/starreach/economy"
import type { AddEmpireParams, GrowGalaxyParams } from "@/model/starreach/empire-growth/types"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { INTEL } from "@/model/starreach/espionage/intel"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { MARKET } from "@/model/starreach/market"
import { SHROUD_RECORDS } from "@/model/starreach/shroud/records"
import { COUNCIL } from "@/model/starreach/politics/council"
import { EDICTS } from "@/model/starreach/politics/edicts"
import { FACTIONS } from "@/model/starreach/politics/factions"
import { POLICIES } from "@/model/starreach/politics/policies"
import { TRADITIONS } from "@/model/starreach/politics/traditions"
import { POPS } from "@/model/starreach/pops"
import { RELIC } from "@/model/starreach/relics"
import { ARCHIVE } from "@/model/starreach/archive" // M39
import { CREATURE } from "@/model/starreach/creatures" // M39
import { RESEARCH } from "@/model/starreach/research"
import { STATE } from "@/model/starreach/state"

function growGalaxy({ state, empire, home }: GrowGalaxyParams): void {
	const { galaxy } = state
	const homes = new Int32Array(empire + 1)
	homes.set(galaxy.homes)
	homes[empire] = home
	galaxy.homes = homes
	const seed = RNG.seedStringToNumber(state.seed)
	galaxy.empireNames.push(GALAXY_IDENTITY.generateNationName(seed, empire))
	const colors = new Float32Array(galaxy.empireColors.length + 3)
	colors.set(galaxy.empireColors)
	colors.set(NATION_COLORS.build({ count: empire + 1, seed }).subarray(empire * 3), galaxy.empireColors.length)
	galaxy.empireColors = colors
}

function add({ state, species, government, home, share, techs, knowledgeFrom, origin }: AddEmpireParams): number {
	const empire = state.galaxy.homes.length
	const rng = STATE.rng({ state })
	POPS.insertFounder({ state, empire, species })
	state.governments.push(government)
	state.empireTypes.push(
		origin === null
			? EMPIRE_TYPES.roll({ rng, species, government, taken: state.empireTypes.map((empireType) => empireType.origin), rejected: [] })
			: { kind: EMPIRE_TYPES.kind({ authority: government.authority }), origin },
	)
	growGalaxy({ state, empire, home })
	ECONOMY.addEmpire({ state, share })
	RESEARCH.addEmpire({ state, empire, techs })
	DESIGNER.addEmpire({ state, empire })
	COMPOSITION.addEmpire({ state })
	TRADITIONS.addEmpire({ state })
	POLICIES.addEmpire({ state })
	EDICTS.addEmpire({ state })
	FACTIONS.addEmpire({ state })
	COUNCIL.addEmpire({ state })
	MARKET.addEmpire({ state })
	ARMIES.addEmpire({ state })
	RELIC.addEmpire({ state })
	ARCHIVE.addEmpire({ state }) // M39
	CREATURE.addEmpire({ state }) // M39
	ARTIFACT.addEmpire({ state })
	SHROUD_RECORDS.addEmpire({ state })
	RELATIONS.grow({ state })
	INTEL.grow({ state })
	KNOWLEDGE.grow({ state, from: knowledgeFrom })
	PERSONALITY.rollEmpire({ state, empire })
	SHIP_PREFERENCES.rollEmpire({ state, empire })
	return empire
}

export const EMPIRE_GROWTH = { add }
