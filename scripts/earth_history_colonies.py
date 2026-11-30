from __future__ import annotations

import colorsys
import hashlib
import json
from pathlib import Path
from typing import NamedTuple

from earth_history_colony_governments import (
    CHARTERED_COMPANY,
    government_events,
    subject_change_days,
    subject_type,
)
from eu4_date import eu4_date_to_days

ROOT = Path(__file__).resolve().parent.parent
EVENTS_DIR = ROOT / "public" / "earth-history" / "events"
REFERENCE_DIR = ROOT / "public" / "earth-history" / "reference"
SEEDS_PATH = ROOT / "public" / "earth-data" / "eu4-provinces-seeds.json"
TAG_PREFIX = "co_"
SOURCE_COMPANY_REFORM = "trade_company_government"
FIRST_DAY = eu4_date_to_days("2.1.1")
COLONIAL_ERA_START = "1402.1.1"
OPEN_END = "9999.1.1"


class Colony(NamedTuple):
    key: str
    name: str
    overlords: tuple[str, ...]
    regions: tuple[str, ...] = ()
    areas: tuple[str, ...] = ()
    ids: tuple[int, ...] = ()
    box: tuple[float, float, float, float] | None = None
    start: str = COLONIAL_ERA_START
    end: str = OPEN_END


def _split(text: str) -> tuple[str, ...]:
    return tuple(part.strip() for part in text.split(",") if part.strip())


def _colony(key, name, overlords, *, regions="", areas="", ids=(), box=None, start=COLONIAL_ERA_START, end=OPEN_END):
    return Colony(key, name, _split(overlords), _split(regions), _split(areas), tuple(ids), box, start, end)


SPA = "SPA,CAS"
GBR = "ENG,GBR"
FRA = "FRA,FR2"
INDIA_CROWN = "1858.8.2"
VOC_END = "1799.12.31"
TENASSERIM_IDS = (591, 2404)
EAST_INDIES_IDS = (3213, 4790, 4791, 4792, 4793, 4794, 4797, 4799, 4800, 4801, 4802, 4803, 4807, 4843, 4808, 4809, 4810, 4811, 4816, 4817, 4818, 4844, 1789, 3047, 3120, 4796, 4845)

SPANISH = [
    _colony("new_spain", "Viceroyalty of New Spain", SPA, regions="Mexico,Rio Grande,California,Cascadia"),
    _colony("guatemala", "Captaincy General of Guatemala", SPA, regions="Central America"),
    _colony("santo_domingo", "Santo Domingo", SPA, regions="Carribeans"),
    _colony("cuba", "Captaincy General of Cuba", SPA, areas="Cuba,East Cuba,Lucayan"),
    _colony("puerto_rico", "Puerto Rico", SPA, ids=(492,)),
    _colony("spanish_florida", "Spanish Florida", SPA, regions="Southeast America", areas="West Florida"),
    _colony("spanish_louisiana", "Spanish Louisiana", SPA, regions="Mississippi", ids=(4885, 4906, 4923)),
    _colony("peru", "Viceroyalty of Peru", SPA, regions="Peru,Upper Peru,Colombia,La Plata,Brazil", ids=(2002, 3035)),
    _colony("new_granada", "Viceroyalty of New Granada", SPA, regions="Colombia", ids=(3034,), start="1739.8.20"),
    _colony("venezuela", "Captaincy General of Venezuela", SPA, areas="Venezuela,Maracaibo,Coquivacoa,Western Llanos,Central Llanos,Eastern Llanos,Upper Guyana", start="1777.9.8"),
    _colony("chile", "Captaincy General of Chile", SPA, areas="Central Chile,Southern Chile", ids=(792,)),
    _colony("rio_de_la_plata", "Viceroyalty of the Rio de la Plata", SPA, areas="Buenos Aires,Cuyo,Misiones,Nehuenken,Banda Oriental,Bahia Blanca,Patagonia,Southern Pampas,South Atlantic Islands,Chaco,Jujuy,Moxos,Paraguay,Potosi,Tucuman,Upper Peru,Beni,Rio Grande Do Sol,West Sao Paolo", start="1776.8.1"),
    _colony("philippines", "Captaincy General of the Philippines", SPA, regions="Moluccas,Indonesia,Oceanea", ids=(4805, 4806)),
    _colony("spanish_formosa", "Spanish Formosa", SPA, regions="South China"),
    _colony("spanish_guinea", "Spanish Guinea", SPA, ids=(1097, 3021)),
    _colony("spanish_sahara", "Spanish Sahara", SPA, ids=(3259, 4569), start="1884.1.1"),
    _colony("spanish_morocco", "Spanish Morocco", SPA, ids=(3236, 4561, 334), start="1912.11.27"),
    _colony("ifni", "Ifni", SPA, ids=(347,)),
]

PORTUGUESE = [
    _colony("brazil", "State of Brazil", "POR", regions="Brazil", areas="Banda Oriental"),
    _colony("grao_para", "State of Grao-Para and Maranhao", "POR", areas="Amapa,Amazon,Grao Para,Maranhao", start="1621.6.13", end="1772.8.20"),
    _colony("angola", "Angola", "POR", regions="Kongo", areas="Chokwe", ids=(3237, 3015, 3068, 3219, 3220, 3221, 3222)),
    _colony("mozambique", "Portuguese Mozambique", "POR", regions="South Africa", areas="Lower Zambezi,Mozambique,Ruvuma,Shire,Uticulo Makuana", ids=(3264,)),
    _colony("cape_verde", "Portuguese Cape Verde", "POR", ids=(1096,)),
    _colony("portuguese_guinea", "Portuguese Guinea", "POR", ids=(1114,)),
    _colony("sao_tome", "Sao Tome", "POR", ids=(1306, 1097)),
    _colony("portuguese_gold_coast", "Portuguese Gold Coast", "POR", areas="West Africa Coast"),
    _colony("estado_da_india", "Portuguese State of India", "POR", regions="West India,Deccan,Coromandel,Arabia,Persia,Malaya", areas="Mombasa,Central Swahili Coast,Northern Swahili Coast"),
    _colony("macau", "Macau", "POR", ids=(668,)),
    _colony("portuguese_timor", "Portuguese Timor", "POR", regions="Moluccas"),
]

AUSTRALIA = [
    _colony("tasmania", "Tasmania", GBR, box=(143.0, 150.0, -45.0, -39.5)),
    _colony("western_australia", "Western Australia", GBR, box=(112.0, 129.0, -36.0, -10.0)),
    _colony("south_australia", "South Australia", GBR, box=(129.0, 141.0, -39.0, -10.0)),
    _colony("victoria", "Victoria", GBR, box=(141.0, 150.0, -39.5, -36.0), start="1851.7.1"),
    _colony("queensland", "Queensland", GBR, box=(138.0, 154.0, -29.0, -10.0), start="1859.12.10"),
    _colony("new_south_wales", "New South Wales", GBR, box=(141.0, 154.0, -39.5, -10.0)),
]

BRITISH_AMERICA = [
    _colony("newfoundland", "Newfoundland", GBR, areas="Newfoundland,Labrador"),
    _colony("nova_scotia", "Nova Scotia", GBR, areas="Lower Acadia,Upper Acadia"),
    _colony("new_brunswick", "New Brunswick", GBR, areas="Upper Acadia", start="1784.6.18"),
    _colony("quebec", "Province of Quebec", GBR, regions="Canada,Great Lakes,Mississippi", ids=(4890, 4891, 4892, 4893, 4894, 4895, 4896, 4897, 4912, 4904, 4888, 4921)),
    _colony("upper_canada", "Upper Canada", GBR, areas="Upper Canada,Huronia,Upper Ontario", start="1791.12.26"),
    _colony("ruperts_land", "Hudson's Bay Company", GBR, regions="Hudson Bay", ids=(3262, 4919, 4920, 3099, 4902, 3041, 906), end="1870.7.15"),
    _colony("north_west", "North-West Territories", GBR, regions="Hudson Bay", ids=(3262, 4919, 4920, 3099, 4902, 3041), start="1870.7.15"),
    _colony("columbia_district", "Hudson's Bay Company Columbia District", GBR, regions="Cascadia", ids=(1814,), end="1858.8.2"),
    _colony("british_columbia", "British Columbia", GBR, regions="Cascadia", ids=(1814,), start="1858.8.2"),
    _colony("massachusetts", "Massachusetts Bay", GBR, areas="Maine,Massachusetts Bay", ids=(4874, 969)),
    _colony("new_hampshire", "New Hampshire", GBR, areas="Great Woods", ids=(4871, 4873)),
    _colony("rhode_island", "Rhode Island", GBR, ids=(967,)),
    _colony("connecticut", "Connecticut", GBR, ids=(2010, 2560)),
    _colony("new_york", "New York", GBR, areas="Hudson Valley,South Iroquoisia", ids=(2559, 2023)),
    _colony("new_jersey", "New Jersey", GBR, ids=(2639, 962)),
    _colony("pennsylvania", "Pennsylvania", GBR, areas="Delaware Valley,Susquehanna", ids=(4876,)),
    _colony("delaware", "Delaware", GBR, ids=(957,)),
    _colony("maryland", "Maryland", GBR, areas="Maryland"),
    _colony("virginia", "Virginia", GBR, areas="Chesapeake,Great Valley", ids=(4877, 4889, 951)),
    _colony("carolina", "Carolina", GBR, areas="Carolinas,South Carolina,Piedmont North America", ids=(4878, 4880, 936, 2549), end="1712.1.1"),
    _colony("north_carolina", "North Carolina", GBR, areas="Carolinas,Piedmont North America", ids=(4878, 2549), start="1712.1.1"),
    _colony("south_carolina", "South Carolina", GBR, areas="South Carolina", ids=(4880, 936), start="1712.1.1"),
    _colony("georgia", "Georgia", GBR, areas="American Georgia", start="1733.2.12"),
    _colony("east_florida", "East Florida", GBR, areas="Florida,North Florida"),
    _colony("west_florida", "West Florida", GBR, areas="West Florida"),
    _colony("bermuda", "Bermuda", GBR, ids=(481,)),
    _colony("jamaica", "Jamaica", GBR, ids=(487, 3255)),
    _colony("bahamas", "Bahamas", GBR, ids=(482, 483)),
    _colony("barbados", "Barbados", GBR, ids=(501,)),
    _colony("leeward_islands", "British Leeward Islands", GBR, ids=(495, 496, 1881, 3254)),
    _colony("windward_islands", "British Windward Islands", GBR, ids=(498, 500, 3057)),
    _colony("british_curacao", "British Curacao", GBR, ids=(491,)),
    _colony("british_honduras", "British Honduras", GBR, ids=(843, 4589)),
    _colony("mosquito_coast", "Mosquito Coast", GBR, ids=(838,)),
    _colony("trinidad", "Trinidad", GBR, ids=(502,)),
    _colony("british_guiana", "British Guiana", GBR, ids=(743, 744, 2931)),
    _colony("falklands", "Falkland Islands", GBR, ids=(1095, 2025)),
]

BRITISH_ASIA = [
    _colony("bengal_presidency", "East India Company: Bengal", GBR, regions="Bengal,Hindusthan,Burma", areas="Gondwana", ids=(567, 1950, 1788, 4473, 574, *TENASSERIM_IDS), end=INDIA_CROWN),
    _colony("madras_presidency", "East India Company: Madras", GBR, regions="Coromandel", areas="Malabar,Kanara,Rayalaseema", end=INDIA_CROWN),
    _colony("bombay_presidency", "East India Company: Bombay", GBR, regions="West India,Deccan,Khorasan", end=INDIA_CROWN),
    _colony("british_india", "British India", GBR, regions="Bengal,Hindusthan,Burma,Coromandel,West India,Deccan,Khorasan", ids=(567, 568, 1950, 1788, 4473, 574, *TENASSERIM_IDS), start=INDIA_CROWN),
    _colony("british_burma", "British Burma", GBR, regions="Burma", ids=TENASSERIM_IDS, start="1937.4.1"),
    _colony("ceylon", "Ceylon", GBR, areas="Lanka,South Lanka"),
    _colony("maldives", "British Maldives", GBR, ids=(1248,)),
    _colony("indian_ocean", "British Indian Ocean Islands", GBR, ids=(1101,)),
    _colony("mauritius", "Mauritius", GBR, ids=(1102,)),
    _colony("seychelles", "Seychelles", GBR, ids=(1100,)),
    _colony("bencoolen", "East India Company: Bencoolen", GBR, areas="South Sumatra,Indonesian Islands", end="1825.3.17"),
    _colony("straits", "Straits Settlements", GBR, ids=(596, 4813, 4815, 1998, 1999)),
    _colony("british_malaya", "British Malaya", GBR, regions="Malaya", ids=(4812, 4814)),
    _colony("sarawak", "Sarawak", GBR, ids=(2704, 2705, 4804, 4805, 4806)),
    _colony("north_borneo", "North Borneo", GBR, ids=(637, 2703)),
    _colony("hong_kong", "Hong Kong", GBR, ids=(3005,)),
    _colony("british_liaodong", "British Liaodong", GBR, ids=(3010,)),
    _colony("british_moluccas", "British Moluccas", GBR, ids=(646,)),
    _colony("british_cyprus", "British Cyprus", GBR, ids=(321,)),
    _colony("british_palestine", "Mandatory Palestine", GBR, areas="Palestine", ids=(3244, 3263)),
    _colony("transjordan", "Transjordan", GBR, areas="Trans Jordan,Syrian Desert,Tabuk"),
    _colony("british_iraq", "Mandatory Iraq", GBR, areas="Al Jazira,Basra,Iraq Arabi,Shahrizor", ids=(2334, 3211)),
    _colony("british_bahrain", "British Bahrain", GBR, ids=(396,)),
    _colony("british_qatar", "British Qatar", GBR, ids=(395,)),
]

BRITISH_AFRICA = [
    _colony("cape_colony", "Cape Colony", GBR, areas="Cape Of Good Hope,South African Plateau"),
    _colony("natal", "Natal", GBR, areas="Limpopo"),
    _colony("basutoland", "Basutoland", GBR, ids=(3011,)),
    _colony("swaziland", "Swaziland", GBR, ids=(4783,)),
    _colony("transvaal", "Transvaal", GBR, ids=(3012, 3071, 3226, 4781, 4782, 4784, 2856)),
    _colony("bechuanaland", "Bechuanaland", GBR, ids=(1801, 3013, 3065, 3227, 3228)),
    _colony("southern_rhodesia", "Southern Rhodesia", GBR, areas="Butua,Zimbabwe", ids=(3017, 3058, 3265, 3266)),
    _colony("northern_rhodesia", "Northern Rhodesia", GBR, areas="Zambia,Upper Zambezi,Katanga", ids=(3016, 3218)),
    _colony("nyasaland", "Nyasaland", GBR, areas="Shire", ids=(4044, 4045)),
    _colony("tanganyika", "Tanganyika", GBR, areas="Tanzania,Buha,Buzinza,Central Swahili Coast,Ruvuma", ids=(1200, 4041)),
    _colony("british_kenya", "British East Africa", GBR, areas="Kenya,Mombasa,Jubba,Northern Swahili Coast"),
    _colony("british_uganda", "Uganda Protectorate", GBR, areas="Uganda,Bunyoro"),
    _colony("sudan", "Anglo-Egyptian Sudan", GBR, areas="Dongola,Red Sea Coast,Sennar,Upper Nubia,Lower Nubia,Darfur Central Sahara,Kurdufan", ids=(1798, 3024, 3032, 3076, 3026, 3075)),
    _colony("british_somaliland", "British Somaliland", GBR, areas="Ifat,Somaliland"),
    _colony("british_egypt", "British Egypt", GBR, regions="Egypt", ids=(1795, 4321)),
    _colony("british_libya", "British-administered Libya", GBR, regions="Maghreb", areas="Cyrenaica", ids=(1794, 4172, 2451, 2452, 354, 355), start="1940.1.1"),
    _colony("tangier", "English Tangier", GBR, ids=(334,), end="1700.1.1"),
    _colony("nigeria", "Nigeria", GBR, regions="Niger", areas="Benin,Gulf Of Guinea,Bornu", ids=(3273, 3059, 1097)),
    _colony("gold_coast", "Gold Coast", GBR, areas="West Africa Coast,Lower Volta", ids=(3269,)),
    _colony("sierra_leone", "Sierra Leone", GBR, ids=(1118, 3272)),
    _colony("gambia", "Gambia", GBR, ids=(3006,)),
    _colony("st_helena", "East India Company: St Helena", GBR, ids=(1098, 3118), end="1834.4.22"),
    _colony("st_helena_crown", "St Helena", GBR, ids=(1098, 3118), start="1834.4.22"),
]

BRITISH_PACIFIC = [
    _colony("colony_new_zealand", "Colony of New Zealand", GBR, areas="Te Ika A Maui,Te Waipounamu", ids=(3113, 3142, 4939)),
    _colony("fiji", "Fiji", GBR, ids=(1242, 4937, 4938)),
    _colony("western_pacific", "British Western Pacific Territories", GBR, regions="Oceanea", ids=(3214, 3215, 3216, 3238)),
    _colony("british_new_guinea", "British New Guinea", GBR, areas="Papua", ids=(4864,)),
]

FRENCH = [
    _colony("new_france", "New France", FRA, regions="Canada,Great Lakes,Hudson Bay,Northeast America", ids=(4872, 4890, 4891, 4892, 4893, 4894, 4896, 4897, 4903, 4904, 4912), end="1815.1.1"),
    _colony("louisiana", "French Louisiana", FRA, regions="Mississippi", areas="Texas", ids=(4884, 4885, 4906, 4923), end="1815.1.1"),
    _colony("saint_domingue", "Saint-Domingue", FRA, areas="Hispaniola"),
    _colony("french_antilles", "French Antilles", FRA, regions="Carribeans", ids=(3057,), end="1946.3.19"),
    _colony("french_guiana", "French Guiana", FRA, regions="Colombia", end="1946.3.19"),
    _colony("france_antarctique", "France Antarctique", FRA, regions="Brazil"),
    _colony("french_india", "French India", FRA, regions="Coromandel,Bengal", ids=(2084, 2080, 4425)),
    _colony("mascarenes", "French Mascarene Islands", FRA, areas="Mascarenes,Indian Ocean Islands", end="1946.3.19"),
    _colony("madagascar", "French Madagascar", FRA, areas="Betsimasaraka,Madagascar Highlands,Sakalava,Southern Madagascar", ids=(1792,)),
    _colony("comoros", "French Comoros", FRA, ids=(4020,)),
    _colony("west_africa", "French West Africa", FRA, regions="Guinea,Niger", areas="Azbin,East Azbin,Baghena,Dendi,Niger Bend,Western Sahara", ids=(1111, 1793, 3029, 3270, 3271, 2251, 3260, 3274)),
    _colony("equatorial_africa", "French Equatorial Africa", FRA, regions="Kongo", areas="Kanem,Bornu,Darfur Central Sahara", ids=(1796, 3023, 3027, 3060, 3062, 3074, 3231, 3232, 3235, 1165, 3019, 3020, 3063, 3064, 3103)),
    _colony("french_cameroon", "French Cameroon", FRA, ids=(1164, 3022, 3033, 3059, 3101, 3102, 1160), start="1914.1.1"),
    _colony("french_togo", "French Togoland", FRA, ids=(3007,)),
    _colony("algeria", "French Algeria", FRA, regions="Maghreb", ids=(2471, 3251, 3025, 3030, 3031, 3072, 3252, 3253)),
    _colony("french_fezzan", "French Fezzan", FRA, areas="Fezzan", ids=(3073,), start="1940.1.1"),
    _colony("french_somaliland", "French Somaliland", FRA, ids=(1215, 2765)),
    _colony("indochina", "French Indochina", FRA, regions="Indo China", ids=(4819, 4820, 4829)),
    _colony("french_pacific", "French Pacific Territories", FRA, regions="Oceanea", ids=(3240,)),
    _colony("french_syria", "Mandatory Syria and Lebanon", FRA, regions="Mashriq", ids=(3070,)),
    _colony("french_florida", "French Florida", FRA, ids=(927,), end="1600.1.1"),
    _colony("french_falklands", "French Falklands", FRA, ids=(1095,), end="1800.1.1"),
    _colony("french_southern", "French Southern Lands", FRA, ids=(3114,)),
]

DUTCH = [
    _colony("voc_indies", "Dutch East India Company", "NED", regions="Moluccas,Indonesia,Malaya,Coromandel,Deccan,South China,South Africa", areas="Lanka,South Lanka", ids=(*EAST_INDIES_IDS, 1102, 1248), end=VOC_END),
    _colony("dutch_east_indies", "Dutch East Indies", "NED", regions="Moluccas,Indonesia,Malaya", ids=EAST_INDIES_IDS, start=VOC_END),
    _colony("dutch_south_asia", "Dutch Ceylon and India", "NED", regions="Coromandel,Deccan", areas="Lanka,South Lanka", start=VOC_END),
    _colony("dutch_cape_colony", "Dutch Cape Colony", "NED", regions="South Africa", start=VOC_END),
    _colony("suriname", "Suriname", "NED", areas="Suriname"),
    _colony("dutch_guiana", "Dutch West India Company: Essequibo and Demerara", "NED", ids=(743, 744)),
    _colony("dutch_gold_coast", "Dutch West India Company: Gold Coast", "NED", regions="Guinea"),
    _colony("dutch_antilles", "Dutch West India Company: Antilles", "NED", regions="Carribeans"),
    _colony("new_netherland", "Dutch West India Company: New Netherland", "NED", regions="Northeast America"),
    _colony("dutch_brazil", "Dutch West India Company: Brazil", "NED", regions="Brazil"),
    _colony("dutch_angola", "Dutch West India Company: Angola", "NED", regions="Kongo"),
    _colony("dutch_newfoundland", "Dutch Newfoundland", "NED", regions="Canada"),
]

OTHER = [
    _colony("german_swa", "German South West Africa", "GER", regions="Kongo", ids=(1173, 3014, 3066, 3067, 3223, 3224, 3225)),
    _colony("kamerun", "Kamerun", "GER", areas="Gulf Of Guinea,Adamawa Plateau,Bornu,Kanem", ids=(3022, 3033, 3059, 3101, 3102, 3020, 3063, 3103)),
    _colony("german_togo", "German Togoland", "GER", ids=(3007, 2295)),
    _colony("german_east_africa", "German East Africa", "GER", regions="Central Africa,East Africa"),
    _colony("german_new_guinea", "German New Guinea", "GER", regions="Moluccas,Oceanea"),
    _colony("qingdao", "Kiautschou Bay", "GER", ids=(3009,)),
    _colony("belgian_congo", "Belgian Congo", "BEL", regions="Central Africa,Kongo", ids=(1797, 3018, 3028, 3069, 3229, 3230, 3233, 3234, 3261)),
    _colony("ruanda_urundi", "Ruanda-Urundi", "BEL", ids=(4067, 4068, 4069, 4070), start="1916.1.1"),
    _colony("italian_libya", "Italian Libya", "ITA", regions="Maghreb,Egypt", ids=(1794, 3073, 4172)),
    _colony("eritrea", "Italian Eritrea", "ITA", areas="Red Sea Coast,Tigray", ids=(3267,)),
    _colony("italian_somaliland", "Italian Somaliland", "ITA", areas="Ajuuran,Mogadishu,Majarteen,Somaliland,Jubba,Northern Swahili Coast"),
    _colony("italian_ethiopia", "Italian Ethiopia", "ITA", areas="Aussa,Central Ethiopia,Damot,Hadiya,Ifat,Ogaden,Shewa,Southern Ethiopia", ids=(1799, 3268)),
    _colony("italian_aegean", "Italian Aegean Islands", "ITA", ids=(320,)),
    _colony("danish_gold_coast", "Danish Gold Coast", "DAN", regions="Guinea"),
    _colony("tranquebar", "Danish India", "DAN", regions="Coromandel,Bengal,Malaya"),
    _colony("danish_west_indies", "Danish West Indies", "DAN", regions="Carribeans"),
    _colony("japanese_east_indies", "Japanese-occupied East Indies", "JAP", regions="Moluccas,Indonesia,Malaya", ids=EAST_INDIES_IDS, start="1942.1.1", end="1946.1.1"),
    _colony("danish_greenland", "Danish Greenland", "DAN", ids=(1104, 1105, 1804, 3043)),
    _colony("swedish_gold_coast", "Swedish Gold Coast", "SWE", regions="Guinea"),
    _colony("venetian_negroponte", "Venetian Negroponte", "VEN", ids=(3003,)),
    _colony("new_sweden", "New Sweden", "SWE", regions="Northeast America"),
    _colony("russian_america", "Russian-American Company", "RUS", regions="Cascadia,California", ids=(979, 1810, 3105, 3106, 4925), end="1867.10.18"),
    _colony("district_alaska", "Alaska", "USA", ids=(976, 977, 978, 979, 1810, 2611, 2612, 2613, 3105, 3106, 4925), end="1959.1.3"),
    _colony("hawaii", "Territory of Hawaii", "USA", ids=(1240, 4934, 4935, 4936), end="1959.8.21"),
    _colony("us_philippines", "United States Philippines", "USA", regions="Moluccas", end="1946.7.4"),
    _colony("us_puerto_rico", "Puerto Rico", "USA", ids=(492,), start="1898.1.1"),
    _colony("us_virgin_islands", "United States Virgin Islands", "USA", ids=(493,), start="1917.3.31"),
    _colony("us_pacific", "United States Pacific Territories", "USA", ids=(1993, 1994, 1997, 1235, 1996, 3112, 3217), start="1857.1.1"),
    _colony("japanese_korea", "Japanese Korea", "JAP", regions="Korea", start="1895.1.1"),
    _colony("japanese_taiwan", "Japanese Taiwan", "JAP", regions="South China", ids=(3276,), start="1895.1.1"),
    _colony("karafuto", "Karafuto", "JAP", ids=(1033,), start="1905.1.1"),
    _colony("kwantung", "Kwantung Leased Territory", "JAP", ids=(3010,), start="1905.1.1"),
    _colony("south_seas", "Japanese South Seas Mandate", "JAP", regions="Oceanea", start="1914.1.1"),
    _colony("australian_new_guinea", "Territory of Papua and New Guinea", "AUS", ids=(1236, 1237, 2719, 2720, 2721, 2722), end="1975.9.16"),
    _colony("christmas_island", "Christmas Island", "AUS", ids=(1998,)),
    _colony("nz_pacific", "New Zealand Pacific Territories", "NZL", ids=(1243, 3214, 3215, 3216, 3238)),
    _colony("south_west_africa", "South West Africa", "RSA", ids=(1173, 1174, 3014, 3066, 3067, 3223, 3224, 3225), start="1915.1.1", end="1990.3.21"),
    _colony("candia", "Kingdom of Candia", "VEN", ids=(163,)),
    _colony("venetian_cyprus", "Venetian Cyprus", "VEN", ids=(321,)),
    _colony("genoese_corsica", "Genoese Corsica", "GEN", ids=(1247,)),
    _colony("genoese_lesbos", "Genoese Lesbos", "GEN", ids=(2348, 4700)),
]

COLONIES: list[Colony] = [
    *SPANISH,
    *PORTUGUESE,
    *AUSTRALIA,
    *BRITISH_AMERICA,
    *BRITISH_ASIA,
    *BRITISH_AFRICA,
    *BRITISH_PACIFIC,
    *FRENCH,
    *DUTCH,
    *OTHER,
]


def _rank(colony: Colony, province_id: int, geo: dict, seed: dict) -> int:
    if province_id in colony.ids:
        return 3
    if geo.get("area") in colony.areas:
        return 2
    if geo.get("region") in colony.regions:
        return 1
    if colony.box and geo.get("region", "Australia") == "Australia":
        west, east, south, north = colony.box
        return 1 if west <= seed["lon"] < east and south <= seed["lat"] < north else 0
    return 0


def _candidates(province_id: str, geography: dict, seeds: dict) -> list[tuple[int, int, int, int, int, Colony]]:
    geo = geography.get(province_id, {})
    seed = seeds[province_id]
    found = []
    for order, colony in enumerate(COLONIES):
        rank = _rank(colony, int(province_id), geo, seed)
        if rank:
            start = eu4_date_to_days(colony.start)
            found.append((rank, start, -order, start, eu4_date_to_days(colony.end), colony))
    found.sort(key=lambda row: row[:3], reverse=True)
    return found


def _colony_for(tag: str | None, day: int, candidates: list) -> Colony | None:
    for *_, start, end, colony in candidates:
        if tag in colony.overlords and start <= day < end:
            return colony
    return None


def _split_kind(entry: dict, kind: str, candidates: list) -> list[tuple[int, str, str]]:
    originals = [event for event in entry["events"] if event["kind"] == kind]
    base_tag = entry["base"].get(kind)
    boundaries = {
        day
        for row in candidates
        for day in row[3:5]
        if FIRST_DAY < day < eu4_date_to_days(OPEN_END)
    }
    by_day: dict[int, list[dict]] = {}
    for event in originals:
        by_day.setdefault(event["date"], []).append(event)

    raw = base_tag
    current = base_tag
    rewritten: list[dict] = []
    spans: list[tuple[int, str, str]] = []
    for day in sorted(set(by_day) | boundaries):
        todays = by_day.get(day, [])
        for event in todays:
            raw = event["payload"].get("tag")
        colony = _colony_for(raw, day, candidates)
        effective = TAG_PREFIX + colony.key if colony else raw
        if todays:
            last = todays[-1]
            rewritten.extend(todays[:-1])
            rewritten.append({**last, "payload": {**last["payload"], "tag": effective}})
        elif effective != current:
            rewritten.append({"date": day, "kind": kind, "payload": {"tag": effective}})
        if effective != current:
            spans.append((day, effective or "", raw or ""))
        current = effective

    others = [event for event in entry["events"] if event["kind"] != kind]
    entry["events"] = sorted([*others, *rewritten], key=lambda event: event["date"])
    return spans


def _dependency_events(owner_spans: dict[str, list[tuple[int, str, str]]]) -> list[dict]:
    changes: dict[int, list[tuple[str, str, str]]] = {day: [] for day in subject_change_days()}
    for province_id, spans in owner_spans.items():
        for day, effective, raw in spans:
            changes.setdefault(day, []).append((province_id, effective, raw))
    holding: dict[str, tuple[str, str]] = {}
    counts: dict[tuple[str, str], int] = {}
    active: set[tuple[str, str, str]] = set()
    events = []
    for day in sorted(changes):
        for province_id, effective, raw in changes[day]:
            previous = holding.pop(province_id, None)
            if previous:
                counts[previous] -= 1
            if effective.startswith(TAG_PREFIX):
                pair = (raw, effective)
                holding[province_id] = pair
                counts[pair] = counts.get(pair, 0) + 1
        now = {
            (first, second, subject_type(second.removeprefix(TAG_PREFIX), day))
            for (first, second), count in counts.items()
            if count > 0
        }
        for kind, ties in (("dependencyEnd", active - now), ("dependencyStart", now - active)):
            for first, second, subject in sorted(ties):
                events.append(
                    {
                        "date": day,
                        "nationTag": first,
                        "kind": kind,
                        "payload": {"firstTag": first, "secondTag": second, "subjectType": subject},
                    }
                )
        active = now
    return events


def _rename_company_reform(nations: dict) -> None:
    for nation in nations.values():
        nation["base"]["reforms"] = [
            CHARTERED_COMPANY if reform == SOURCE_COMPANY_REFORM else reform for reform in nation["base"]["reforms"]
        ]
        for event in nation["events"]:
            if event["payload"].get("reformId") == SOURCE_COMPANY_REFORM:
                event["payload"]["reformId"] = CHARTERED_COMPANY


def _color(tag: str, overlord: str, colors: dict[str, list[int]]) -> list[int]:
    base = colors.get(overlord, [128, 128, 128])
    hue, light, saturation = colorsys.rgb_to_hls(*(channel / 255 for channel in base))
    digest = hashlib.sha256(tag.encode()).digest()
    hue = (hue + (digest[0] / 255 - 0.5) * 0.12) % 1
    light = 0.35 + digest[1] / 255 * 0.4
    return [round(channel * 255) for channel in colorsys.hls_to_rgb(hue, light, max(saturation, 0.35))]


def apply_colonies(provinces: dict, nations: dict, diplomacy: list) -> int:
    geography = json.loads((REFERENCE_DIR / "geography.json").read_text(encoding="utf-8"))
    seeds = {str(seed["id"]): seed for seed in json.loads(SEEDS_PATH.read_text(encoding="utf-8"))}
    owner_spans = {}
    first_holding: dict[str, tuple[int, int, str]] = {}
    for province_id, entry in provinces.items():
        if province_id not in seeds:
            continue
        candidates = _candidates(province_id, geography, seeds)
        if not candidates:
            continue
        spans = _split_kind(entry, "owner", candidates)
        _split_kind(entry, "controller", candidates)
        owner_spans[province_id] = spans
        for day, effective, raw in spans:
            if effective.startswith(TAG_PREFIX):
                holding = (day, int(province_id), raw)
                first_holding[effective] = min(first_holding.get(effective, holding), holding)

    _rename_company_reform(nations)
    initial_types = {}
    for tag, (first_day, capital, overlord) in sorted(first_holding.items()):
        governments = government_events(key=tag.removeprefix(TAG_PREFIX), overlord=overlord, first_day=first_day)
        initial_types[tag] = (overlord, governments[0][1])
        nations[tag] = {
            "base": {"reforms": [], "capital": str(capital)},
            "events": [
                {"date": day, "kind": kind, "payload": payload}
                for day, government, reform in governments
                for kind, payload in (
                    ("governmentChange", {"governmentType": government}),
                    ("governmentReformAdd", {"reformId": reform}),
                )
            ],
        }
    _add_reference_nations(initial_types)
    diplomacy.extend(_dependency_events(owner_spans))
    diplomacy.sort(key=lambda event: event["date"])
    return len(first_holding)


def _add_reference_nations(colonies: dict[str, tuple[str, str]]) -> None:
    path = REFERENCE_DIR / "nations.json"
    text = path.read_text(encoding="utf-8").rstrip()
    existing = {nation["tag"]: nation for nation in json.loads(text)}
    colors = {tag: nation["color"] for tag, nation in existing.items()}
    names = {TAG_PREFIX + colony.key: colony.name for colony in COLONIES}
    blocks = []
    for tag, (overlord, government) in sorted(colonies.items()):
        if tag in existing:
            continue
        nation = {
            "tag": tag,
            "name": names[tag],
            "color": _color(tag, overlord, colors),
            "graphicalCulture": "westerngfx",
            "initialGovernmentType": government,
            "primaryCulture": None,
            "religion": None,
        }
        lines = [f'\t\t"{key}": {json.dumps(value)}' for key, value in nation.items()]
        blocks.append("\t{\n" + ",\n".join(lines) + "\n\t}")
    if blocks:
        path.write_text(text[:-1].rstrip() + ",\n" + ",\n".join(blocks) + "\n]\n", encoding="utf-8", newline="\n")


def main() -> None:
    paths = {name: EVENTS_DIR / f"{name}.json" for name in ("provinces", "nations", "diplomacy")}
    data = {name: json.loads(path.read_text(encoding="utf-8")) for name, path in paths.items()}
    if any(tag.startswith(TAG_PREFIX) for tag in data["nations"]):
        raise SystemExit("Colonies are already split. Restore the events files before reapplying.")
    added = apply_colonies(data["provinces"], data["nations"], data["diplomacy"])
    for name, path in paths.items():
        separators = (",", ":") if name == "diplomacy" else (", ", ": ")
        path.write_text(json.dumps(data[name], separators=separators), encoding="utf-8", newline="\n")
    print(f"added {added} colony tags")


if __name__ == "__main__":
    main()
