import type { SigilDesign } from "@/ui/heraldry/sigil/types"

export interface SigilQueryUpdate {
	key: "seed" | "family" | "complexity" | "root" | "count" | "stroke"
	value: string
}

export interface SigilPreview {
	design: SigilDesign
	imageUrl: string
}
