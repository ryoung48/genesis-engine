import { BATHHOUSE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic/bathhouses"
import { PARK_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic/parks"
import { SHIPYARD_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic/shipyards"
import { THEATRE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic/theatres"
import type {
	CivicDrawings,
	CivicParams,
} from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic/types"
import { UNIVERSITY_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic/universities"
import type { CivicKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

const DRAWINGS: Record<CivicKind, CivicDrawings> = {
	theatre: THEATRE_GLYPHS.styles,
	bathhouse: BATHHOUSE_GLYPHS.styles,
	university: UNIVERSITY_GLYPHS.styles,
	park: PARK_GLYPHS.styles,
	shipyard: SHIPYARD_GLYPHS.styles,
}

const isBuilt = ({ kind, style }: CivicParams): boolean =>
	style in DRAWINGS[kind]

export const CIVIC_GLYPHS = { drawings: DRAWINGS, isBuilt }
