import type { IconPart } from "@/ui/genesis/renderer/settlement-icons/architecture/types"

const body = (path: string): IconPart => ({ path, fill: "paper" })
const roof = (path: string): IconPart => ({ path, fill: "roof" })
const door = (path: string): IconPart => ({ path, fill: "door" })
const line = (path: string): IconPart => ({ path, fill: "none" })

export const ICON_PARTS = { body, roof, door, line }
