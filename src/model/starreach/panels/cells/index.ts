import { NAMES } from "@/model/starreach/names"
import { SPECIES_HABITABILITY } from "@/model/starreach/generation/habitability"
import { TEXT } from "@/model/shared/text"
import labels from "@/model/starreach/tables/text/government-names.json"
import { SPECIES } from "@/model/starreach/species"
import type { Species } from "@/model/starreach/species/types"
import traitDetails from "@/model/starreach/tables/text/species-traits.json"
import technologyLabels from "@/model/starreach/tables/text/technology-labels.json"
import { TABLES } from "@/model/starreach/tables"
import { TICK } from "@/model/starreach/tick"
import type { CalendarDate } from "@/model/starreach/tick/types"
import type { DateParams, ExplainedParams, NameParams, PairsParams, RowParams, SectionParams, ViewParams } from "@/model/starreach/panels/cells/types"
import type { GovernmentItem, PanelCell, PanelRow, PanelSection, PanelView } from "@/model/starreach/panels/types"

const DECIMALS_BELOW = 100
const KILO = 1000

function number(value: number): string {
	if (!Number.isFinite(value)) return "-"
	const size = Math.abs(value)
	if (size >= KILO) return Math.round(value).toLocaleString("en-US")
	if (size >= DECIMALS_BELOW || Number.isInteger(value)) return String(Math.round(value))
	return (Math.round(value * 10) / 10).toFixed(1)
}

function signed(value: number): string {
	return `${value > 0 ? "+" : ""}${number(value)}`
}

function government(items: GovernmentItem[]): PanelCell {
	return { text: items.map((item) => item.name).join(", "), items, explain: null }
}

const technologies = new Map(Object.entries(technologyLabels))
function techLabel(id: string) {
	return technologies.get(id) ?? TEXT.words(id)
}

const traitNames = new Map(Object.entries(traitDetails).map(([id, detail]) => [id, detail.name]))

const phenotypes = new Map([["infernal", "Thermophile"], ["robot", "Mechanical"]])

function speciesName(species: Species): PanelCell {
	const { name, speciesClass, archetype } = species
	const label = phenotypes.get(speciesClass) ?? TEXT.capitalize(speciesClass)
	return { text: name + " (" + label + ")", phenotype: speciesClass, speciesType: archetype, items: speciesTraits(species).items, explain: null }
}

function traitCell(ids: string[]): PanelCell {
	if (!ids.length) return { text: "None", explain: null }
	return government(ids.map<GovernmentItem>((id) => ({
		kind: "trait", id, name: traitNames.get(id) ?? phenotypes.get(id) ?? TEXT.titleCase(TEXT.words(id)), start: [],
		effects: TABLES.sumModifiers(SPECIES.traitById(id)?.modifiers ?? []),
	})))
}

function speciesTraits(species: Species): PanelCell {
	const traits = traitCell(species.traits.filter((id) => id !== "lithoid" && id !== "infernal"))
	const name = NAMES.planetClass(species.idealClass).replace(/ World$/, "")
	return government([...traits.items ?? [], {
		id: "preference-" + species.idealClass, kind: "preference", name,
		effects: SPECIES_HABITABILITY.preferences({ species }), start: [],
	}])
}

function ethicCell(ids: string[]): PanelCell {
	return government(ids.map<GovernmentItem>((id) => ({
		kind: "ethic", id, name: ethic(id), start: [],
		effects: TABLES.sumModifiers(TABLES.ethics().ethics.find((row) => row.id === id)?.modifiers ?? []),
	})))
}

function cell(value: PanelCell | string | number): PanelCell {
	if (typeof value === "object") return value
	return { text: typeof value === "number" ? number(value) : value, explain: null }
}

function explained({ text, request }: ExplainedParams): PanelCell {
	return { text, explain: request }
}

function row({ cells }: RowParams): PanelRow {
	return { cells: cells.map(cell) }
}

function section({ heading, columns, rows }: SectionParams): PanelSection {
	return { heading, columns, rows }
}

function pairs({ heading, pairs: entries }: PairsParams): PanelSection {
	return section({ heading, columns: ["", ""], rows: entries.map(([label, value]) => row({ cells: [label, value] })) })
}

function view({ params, title, sections }: ViewParams): PanelView {
	return { panel: params.panel, empire: params.empire, subject: params.subject, title, sections }
}

function calendar(value: CalendarDate): string {
	return `${value.year}.${String(value.month).padStart(2, "0")}.${String(value.dayOfMonth).padStart(2, "0")}`
}

function date({ day }: DateParams): string {
	return calendar(TICK.dateOf({ day }))
}

function empireName({ state, empire }: NameParams): string {
	return state.galaxy.empireNames[empire] ?? `Empire ${empire}`
}

const resources = new Map(Object.entries(labels.resources))
const resourceIds = new Map(Object.entries(labels.resources).map(([id, label]) => [label, id]))
const ethics = new Map(Object.entries(labels.ethics))

function resource(id: string): string {
	return resources.get(id) ?? TEXT.words(id)
}

function resourceId(label: string): string {
	return resourceIds.get(label) ?? label
}

function ethic(id: string): string {
	return ethics.get(id) ?? TEXT.words(id)
}

export const CELLS = { techLabel, speciesName, traitCell, government, ethicCell, resource, resourceId, ethic, number, signed, explained, row, section, pairs, view, empireName, calendar, date }
