import { lonLatToUnitXyz } from "@/ui/genesis/renderer/settlement-overlay"
import type {
	KnownMine,
	MineRegionsParams,
} from "@/ui/genesis/renderer/settlement-sprawl/waymarks/known-mines/types"

/** Well-known old mining districts of Earth, whose import has no deposits; positions from memory, to about a tenth of a degree. */
const KNOWN: readonly KnownMine[] = [
	// Europe
	["Falun", 15.6, 60.6],
	["Sala", 16.6, 59.9],
	["Kongsberg", 9.6, 59.7],
	["Roros", 11.4, 62.6],
	["Cornwall", -5.2, 50.2],
	["Mendip", -2.7, 51.3],
	["Peak District", -1.7, 53.1],
	["Newcastle", -1.7, 55.0],
	["Great Orme", -3.8, 53.3],
	["Rammelsberg", 10.4, 51.9],
	["Freiberg", 13.3, 50.9],
	["Joachimsthal", 12.9, 50.4],
	["Kutna Hora", 15.3, 49.9],
	["Wieliczka", 20.1, 50.0],
	["Kremnica", 18.9, 48.7],
	["Rosia Montana", 23.1, 46.3],
	["Hallstatt", 13.6, 47.6],
	["Schwaz", 11.7, 47.3],
	["Erzberg", 14.9, 47.5],
	["Idrija", 14.0, 46.0],
	["Novo Brdo", 21.4, 42.6],
	["Srebrenica", 19.3, 44.1],
	["Laurion", 24.0, 37.7],
	["Elba", 10.3, 42.8],
	["Monte Amiata", 11.6, 42.9],
	["Iglesias", 8.5, 39.3],
	["Almaden", -4.8, 38.8],
	["Rio Tinto", -6.6, 37.7],
	["Las Medulas", -6.8, 42.5],
	["Cardona", 1.7, 41.9],
	["Melle", -0.1, 46.2],
	["Nizhny Tagil", 60.0, 57.9],
	// Africa
	["Bambuk", -11.5, 13.5],
	["Bure", -10.0, 11.5],
	["Taghaza", -5.0, 23.6],
	["Akan", -2.0, 6.3],
	["Wadi Allaqi", 33.5, 22.5],
	["Katanga", 26.5, -10.8],
	["Great Zimbabwe", 30.5, -19.8],
	["Phalaborwa", 31.1, -23.9],
	// The Middle East and Central Asia
	["Timna", 35.0, 29.8],
	["Gumushane", 39.5, 40.4],
	["Ergani", 39.8, 38.3],
	["Skouriotissa", 32.9, 35.1],
	["Panjshir", 69.8, 35.4],
	["Badakhshan", 70.8, 36.3],
	["Nishapur", 58.5, 36.4],
	["Ilak", 69.9, 41.0],
	// South Asia
	["Khewra", 73.0, 32.6],
	["Khetri", 75.8, 28.0],
	["Zawar", 73.7, 24.4],
	["Golconda", 78.5, 16.7],
	["Kolar", 78.3, 12.9],
	["Singhbhum", 86.1, 22.7],
	// East and Southeast Asia
	["Tonglushan", 114.9, 30.1],
	["Dexing", 117.6, 28.9],
	["Gejiu", 103.2, 23.4],
	["Zigong", 104.8, 29.4],
	["Datong", 113.2, 40.0],
	["Shuikoushan", 112.6, 26.6],
	["Dancheon", 128.9, 40.5],
	["Iwami Ginzan", 132.4, 35.1],
	["Sado", 138.3, 38.0],
	["Ashio", 139.4, 36.6],
	["Besshi", 133.3, 33.9],
	["Bawdwin", 97.3, 23.1],
	["Phuket", 98.4, 8.0],
	["Kinta", 101.1, 4.5],
	["Bangka", 106.1, -2.1],
	["Sambas", 109.3, 1.0],
	["Benguet", 120.7, 16.5],
	// The Americas
	["Potosi", -65.8, -19.6],
	["Huancavelica", -75.0, -12.8],
	["Cerro de Pasco", -76.3, -10.7],
	["Porco", -66.0, -19.8],
	["Muzo", -74.1, 5.5],
	["Antioquia", -75.3, 6.9],
	["Ouro Preto", -43.5, -20.4],
	["Zacatecas", -102.6, 22.8],
	["Guanajuato", -101.3, 21.0],
	["Taxco", -99.6, 18.6],
	["Parral", -105.7, 26.9],
	["Cerrillos", -106.1, 35.5],
	["Keweenaw", -88.5, 47.2],
	["Comstock", -119.6, 39.3],
	["Chuquicamata", -68.9, -22.3],
	// Australia
	["Ballarat", 143.8, -37.6],
	["Burra", 138.9, -33.7],
]

function regions({ regionAt }: MineRegionsParams): Set<number> {
	return new Set(
		KNOWN.map(([, lonDeg, latDeg]) =>
			regionAt(lonLatToUnitXyz(lonDeg, latDeg)),
		),
	)
}

export const KNOWN_MINES = { regions }
