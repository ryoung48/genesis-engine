from __future__ import annotations

from eu4_date import eu4_date_to_days

COLONIAL_NATION = "colonial_nation"
CHARTERED_COMPANY = "chartered_company"

START = "1.1.1"
OPEN_END = "9999.1.1"

REPUBLIC_PERIODS: dict[str, tuple[tuple[str, str], ...]] = {
    "SPA": (("1873.2.11", "1874.12.29"), ("1931.4.14", "1975.11.20")),
    "CAS": (),
    "POR": (("1910.10.5", OPEN_END),),
    "ENG": (("1649.1.30", "1660.5.29"),),
    "FRA": (("1792.9.22", "1804.5.18"), ("1848.2.24", "1852.12.2"), ("1870.9.4", OPEN_END)),
    "NED": (("1581.7.26", "1806.6.5"),),
    "GER": (("1918.11.9", OPEN_END),),
    "ITA": (("1946.6.2", OPEN_END),),
    "RSA": (("1961.5.31", OPEN_END),),
    "USA": ((START, OPEN_END),),
    "VEN": ((START, "1797.5.12"),),
    "GEN": ((START, "1797.6.14"),),
}
REGIME_ALIASES = {"GBR": "ENG", "FR2": "FRA", "CAS": "SPA"}


COMPANY_PERIODS: dict[str, tuple[tuple[str, str], ...]] = {
    "ruperts_land": ((START, OPEN_END),),
    "columbia_district": ((START, OPEN_END),),
    "virginia": ((START, "1624.5.24"),),
    "bermuda": ((START, "1684.1.1"),),
    "bengal_presidency": ((START, OPEN_END),),
    "madras_presidency": ((START, OPEN_END),),
    "bombay_presidency": ((START, OPEN_END),),
    "bencoolen": ((START, OPEN_END),),
    "straits": ((START, "1867.4.1"),),
    "north_borneo": ((START, "1946.7.15"),),
    "southern_rhodesia": ((START, "1923.10.1"),),
    "northern_rhodesia": ((START, "1924.4.1"),),
    "nigeria": ((START, "1900.1.1"),),
    "sierra_leone": ((START, "1808.1.1"),),
    "st_helena": ((START, OPEN_END),),
    "new_france": ((START, "1663.1.1"),),
    "louisiana": (("1712.9.14", "1731.1.1"),),
    "french_antilles": ((START, "1674.12.1"),),
    "french_india": ((START, "1769.8.13"),),
    "mascarenes": ((START, "1767.7.14"),),
    "voc_indies": ((START, OPEN_END),),
    "suriname": ((START, "1795.11.1"),),
    "dutch_guiana": ((START, OPEN_END),),
    "dutch_gold_coast": ((START, "1792.1.1"),),
    "dutch_antilles": ((START, "1792.1.1"),),
    "new_netherland": ((START, OPEN_END),),
    "dutch_brazil": ((START, OPEN_END),),
    "dutch_angola": ((START, OPEN_END),),
    "german_east_africa": ((START, "1891.1.1"),),
    "german_new_guinea": ((START, "1899.4.1"),),
    "danish_gold_coast": ((START, "1750.1.1"),),
    "tranquebar": ((START, "1777.1.1"),),
    "danish_west_indies": ((START, "1755.1.1"),),
    "swedish_gold_coast": ((START, OPEN_END),),
    "new_sweden": ((START, OPEN_END),),
    "russian_america": ((START, OPEN_END),),
}

PROTECTORATE_PERIODS: dict[str, tuple[tuple[str, str], ...]] = {
    "spanish_sahara": ((START, "1958.1.1"),),
    "spanish_morocco": ((START, OPEN_END),),
    "mosquito_coast": ((START, OPEN_END),),
    "maldives": ((START, OPEN_END),),
    "british_malaya": ((START, OPEN_END),),
    "sarawak": ((START, "1946.7.1"),),
    "british_cyprus": ((START, "1925.3.10"),),
    "british_bahrain": ((START, OPEN_END),),
    "british_qatar": ((START, OPEN_END),),
    "basutoland": ((START, OPEN_END),),
    "swaziland": ((START, OPEN_END),),
    "bechuanaland": ((START, OPEN_END),),
    "northern_rhodesia": (("1924.4.1", OPEN_END),),
    "nyasaland": ((START, OPEN_END),),
    "british_kenya": ((START, "1920.7.23"),),
    "british_uganda": ((START, OPEN_END),),
    "sudan": ((START, OPEN_END),),
    "british_somaliland": ((START, OPEN_END),),
    "british_egypt": ((START, OPEN_END),),
    "nigeria": (("1900.1.1", OPEN_END),),
    "western_pacific": ((START, OPEN_END),),
    "british_new_guinea": ((START, "1888.9.4"),),
    "madagascar": (("1885.12.17", "1896.8.6"),),
    "comoros": ((START, "1912.7.25"),),
    "german_swa": ((START, OPEN_END),),
    "kamerun": ((START, OPEN_END),),
    "german_togo": ((START, OPEN_END),),
    "german_east_africa": (("1891.1.1", OPEN_END),),
    "german_new_guinea": (("1899.4.1", OPEN_END),),
    "italian_somaliland": ((START, "1908.4.5"),),
}


def _day(date: str) -> int:
    return 0 if date == START else eu4_date_to_days(date)


def _within(periods: tuple[tuple[str, str], ...], day: int) -> bool:
    return any(_day(start) <= day < _day(end) for start, end in periods)


def _boundary_days(periods: tuple[tuple[str, str], ...]) -> set[int]:
    return {_day(date) for period in periods for date in period if date not in (START, OPEN_END)}


def subject_type(key: str, day: int) -> str:
    return "protectorate" if _within(PROTECTORATE_PERIODS.get(key, ()), day) else "colony"


def subject_change_days() -> set[int]:
    return {day for periods in PROTECTORATE_PERIODS.values() for day in _boundary_days(periods)}


def government_events(*, key: str, overlord: str, first_day: int) -> list[tuple[int, str, str]]:
    company = COMPANY_PERIODS.get(key, ())
    republic = REPUBLIC_PERIODS.get(REGIME_ALIASES.get(overlord, overlord), ())
    boundaries = sorted({first_day, *_boundary_days(company), *_boundary_days(republic)})
    events: list[tuple[int, str, str]] = []
    for day in boundaries:
        if day < first_day:
            continue
        if _within(company, day):
            government, reform = "republic", CHARTERED_COMPANY
        else:
            government, reform = "republic" if _within(republic, day) else "monarchy", COLONIAL_NATION
        if not events or events[-1][1:] != (government, reform):
            events.append((day, government, reform))
    return events
