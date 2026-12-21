import { NOMAD_ESPIONAGE } from "@/model/starreach/nomads/contracts/kinds/espionage"
import { NOMAD_ONBOARD } from "@/model/starreach/nomads/contracts/kinds/onboard"
import { NOMAD_RAID } from "@/model/starreach/nomads/contracts/kinds/raid"
import { NOMAD_SIGHTSEEING } from "@/model/starreach/nomads/contracts/kinds/sightseeing"
import { NOMAD_STARTUP } from "@/model/starreach/nomads/contracts/kinds/startup"
import { NOMAD_SUPPORT } from "@/model/starreach/nomads/contracts/kinds/support"
import { NOMAD_TRIPS } from "@/model/starreach/nomads/contracts/kinds/trips"
import { NOMAD_WAR } from "@/model/starreach/nomads/contracts/kinds/war"
import type { KindModule } from "@/model/starreach/nomads/contracts/kinds/types"

const MODULES: Record<string, KindModule> = { ...NOMAD_ONBOARD, ...NOMAD_SUPPORT, ...NOMAD_TRIPS, ...NOMAD_ESPIONAGE, ...NOMAD_WAR, ...NOMAD_STARTUP, ...NOMAD_SIGHTSEEING, ...NOMAD_RAID }

function of({ kind }: { kind: string }): KindModule | undefined {
	return MODULES[kind]
}

function kinds(): string[] {
	return Object.keys(MODULES)
}

export const NOMAD_KINDS = { of, kinds }
