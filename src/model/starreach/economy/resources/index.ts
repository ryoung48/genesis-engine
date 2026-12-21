import type { ResourceId, ResourceStock } from "@/model/starreach/economy/types"

const RESOURCES: readonly ResourceId[] = [
	"energy",
	"minerals",
	"food",
	"alloys",
	"consumer-goods",
	"unity",
	"trade",
	"influence",
	"physics",
	"society",
	"engineering",
	"nebular-gas",
	"lattice-crystals",
	"volatile-particulates",
	"void-ore",
	"dark-flux",
	"living-metal", // M27
	"nanites", // M27
	"advanced-logic", // M41
	"entropy-crystals", // M43c
	"minor-artifacts",
]

const STRATEGIC: readonly ResourceId[] = ["nebular-gas", "lattice-crystals", "volatile-particulates"]

const INFLUENCE_CAP = 1000

function zero(): ResourceStock {
	const stock = {} as ResourceStock
	for (const resource of RESOURCES) stock[resource] = 0
	return stock
}

export const RESOURCE_STOCK = { RESOURCES, STRATEGIC, INFLUENCE_CAP, zero }
