from __future__ import annotations

from typing import Any

import output
import renames
import report
import source

RESOURCE_FILE = "common/strategic_resources/00_strategic_resources.txt"
INTERNAL_MARKET_RESOURCES = {"energy", "minerals", "food", "consumer-goods", "alloys"}
UNSUPPORTED_RESOURCES: set[str] = set()
DEFINES = (
    "MARKET_TRADE_FEE_BASE",
    "MARKET_TRADE_FEE_MIN",
    "MARKET_FLUCTUATION_ABOVE_BASE_PRICE",
    "MARKET_FLUCTUATION_BELOW_BASE_PRICE",
    "MARKET_MIN_FLUCTUATION_FROM_BASE_PRICE",
    "MARKET_MAX_FLUCTUATION_FROM_BASE_PRICE",
    "MARKET_DAYS_TO_BASE_PRICE",
    "MARKET_FLUCTUATION_EPSILON",
    "MARKET_MAX_BASE_AMOUNTS",
    "INTERNAL_MARKET_DAYS_TO_BASE_PRICE",
    "INTERNAL_MARKET_FLUCTUATION_MULT",
    "AI_MARKET_BUY_MONTHS_OF_COVER",
    "AI_MARKET_SELL_MAX_STOCKPILE_SHARE",
    "AI_MIN_CURRENCY_TO_SELL",
    "AI_MARKET_SELL_STOCKPILE_FULFILLMENT",
    "AI_MARKET_SELL_MONTHS_TO_FULL",
    "AI_MARKET_SURPLUS_MONTHS_OF_COVER",
    "AI_MARKET_SURPLUS_BUY_FULFILLMENT",
    "AI_MARKET_RESERVE_BUY_FULFILLMENT",
    "AI_MARKET_RESERVE_TARGET_FULFILLMENT",
)


def market_row(key: str, block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    if "market_amount" not in fields:
        return None
    amount = source.scalar(fields["market_amount"])
    price = source.scalar(fields.get("market_price"))
    if amount <= 0 or price <= 0:
        return None
    resource = renames.resource(key)
    if resource is None or resource in UNSUPPORTED_RESOURCES:
        report.exclude_row("market", key, "resource not built")
        return None
    return {
        "id": resource,
        "marketAmount": amount,
        "marketPrice": price,
        "internal": resource in INTERNAL_MARKET_RESOURCES,
        "aiWants": source.scalar(source.named(fields.get("ai_wants", [])).get("base"), 0),
    }


def extract_market() -> dict[str, Any]:
    rows = []
    for key, block in source.parse(RESOURCE_FILE):
        if isinstance(block, list):
            row = market_row(key, block)
            if row is not None:
                rows.append(row)
    constants = {output.camel(name): source.define(name) for name in DEFINES}
    return {"resources": output.sorted_rows(rows), "constants": [constants]}
