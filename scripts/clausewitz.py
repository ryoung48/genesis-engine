from __future__ import annotations

import ast
import operator
import re
from pathlib import Path
from typing import Any

Entries = list[tuple[str, Any]]

_OPERATORS = ("=", "<", ">", "<=", ">=", "!=")
_COLOR_PREFIXES = ("rgb", "hsv", "hsv360")

_TOKEN_RE = re.compile(
    r'"[^"]*"|@\[[^\]]*\]|<=|>=|!=|[{}=<>]|(?:[^\s{}=<>#"!]|!(?!=))+'
)

_BINARY = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
}


class Entry(tuple):
    op: str

    def __new__(cls, key: Any, value: Any, op: str = "="):
        entry = super().__new__(cls, (key, value))
        entry.op = op
        return entry

DATE_RE = re.compile(r"^-?\d+\.\d+\.\d+$")


def _strip_quotes(tok: str) -> str:
    if len(tok) >= 2 and tok[0] == '"' and tok[-1] == '"':
        return tok[1:-1]
    return tok


def tokenize(text: str) -> list[str]:
    # Strip # comments (to end of line) before tokenizing quoted strings so a
    # '#' inside a quoted string isn't mistaken for a comment start -- rare
    # in this dataset but cheap to avoid.
    out_lines = []
    for line in text.splitlines():
        in_quotes = False
        cut = len(line)
        for i, ch in enumerate(line):
            if ch == '"':
                in_quotes = not in_quotes
            elif ch == "#" and not in_quotes:
                cut = i
                break
        out_lines.append(line[:cut])
    cleaned = "\n".join(out_lines)
    return _TOKEN_RE.findall(cleaned)


def parse_block(tokens: list[str], i: int) -> tuple[Any, int]:
    entries: Entries = []
    n = len(tokens)
    while i < n and tokens[i] != "}":
        tok = tokens[i]
        if i + 1 < n and tokens[i + 1] in _OPERATORS:
            key = _strip_quotes(tok)
            op = tokens[i + 1]
            i += 2
            if i < n and tokens[i] == "{":
                value, i = parse_block(tokens, i + 1)
                if i < n and tokens[i] == "}":
                    i += 1
            else:
                value = _strip_quotes(tokens[i]) if i < n else ""
                i += 1
                if value in _COLOR_PREFIXES and i < n and tokens[i] == "{":
                    value, i = parse_block(tokens, i + 1)
                    if i < n and tokens[i] == "}":
                        i += 1
            entries.append(Entry(key, value, op))
        elif tok == "{":
            value, i = parse_block(tokens, i + 1)
            if i < n and tokens[i] == "}":
                i += 1
            entries.append((None, value))
        else:
            entries.append((None, _strip_quotes(tok)))
            i += 1
    if entries and all(k is None and isinstance(v, str) for k, v in entries):
        return [v for _, v in entries], i
    return entries, i


def parse_text(text: str) -> Entries:
    tokens = tokenize(text)
    entries, _ = parse_block(tokens, 0)
    return entries if isinstance(entries, list) else []


def _evaluate(node: ast.AST, variables: dict[str, float]) -> float:
    if isinstance(node, ast.Expression):
        return _evaluate(node.body, variables)
    if isinstance(node, ast.Constant):
        return float(node.value)
    if isinstance(node, ast.Name):
        return variables[node.id]
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
        return -_evaluate(node.operand, variables)
    if isinstance(node, ast.BinOp) and type(node.op) in _BINARY:
        return _BINARY[type(node.op)](
            _evaluate(node.left, variables), _evaluate(node.right, variables)
        )
    raise ValueError(ast.dump(node))


def _format_number(number: float) -> str:
    return str(int(number)) if number == int(number) else repr(number)


def _numeric_variables(variables: dict[str, str]) -> dict[str, float]:
    numbers: dict[str, float] = {}
    for name, value in variables.items():
        try:
            numbers[name] = float(value)
        except ValueError:
            continue
    return numbers


def resolve_text(value: str, variables: dict[str, str]) -> str:
    if value.startswith("@[") and value.endswith("]"):
        expression = re.sub(r"@(\w+)", r"\1", value[2:-1].strip())
        try:
            parsed = ast.parse(expression, mode="eval")
            return _format_number(_evaluate(parsed, _numeric_variables(variables)))
        except (ValueError, KeyError, SyntaxError):
            return value
    if value.startswith("@") and value[1:] in variables:
        return variables[value[1:]]
    return value


def resolve_variables(entries: Any, variables: dict[str, str]) -> Any:
    if isinstance(entries, str):
        return resolve_text(entries, variables)
    if not entries or not isinstance(entries, list):
        return entries
    if all(isinstance(item, str) for item in entries):
        return [resolve_text(item, variables) for item in entries]
    return [
        Entry(key, resolve_variables(value, variables), getattr(item, "op", "="))
        for item in entries
        for key, value in [item]
    ]


def collect_variables(entries: Entries, inherited: dict[str, str]) -> dict[str, str]:
    variables = dict(inherited)
    pending = [
        (key[1:], value)
        for key, value in entries
        if isinstance(key, str) and key.startswith("@") and isinstance(value, str)
    ]
    for _ in range(len(pending) + 1):
        for name, value in pending:
            variables[name] = resolve_text(value, variables)
    return variables


def load_variables(directory: Path) -> dict[str, str]:
    variables: dict[str, str] = {}
    for path in sorted(directory.glob("*.txt")):
        variables = collect_variables(parse_file(path), variables)
    return variables


def parse_file_resolved(path: Path, global_variables: dict[str, str]) -> Entries:
    entries = parse_file(path)
    variables = collect_variables(entries, global_variables)
    return [
        item
        for item in resolve_variables(entries, variables)
        if not (isinstance(item[0], str) and item[0].startswith("@"))
    ]


def parse_file(path: Path) -> Entries:
    try:
        text = path.read_text(encoding="utf-8-sig")
    except UnicodeDecodeError:
        # EU4 and Extended Timeline text assets are not consistently UTF-8;
        # many historical names are Windows-1252 encoded. Do not use
        # errors="replace" here, because that permanently turns names like
        # Yúsuf into Y�suf in generated JSON.
        text = path.read_text(encoding="cp1252")
    return parse_text(text)


def get(entries: Entries, key: str, default: Any = None) -> Any:
    for k, v in entries:
        if k == key:
            return v
    return default


def get_all(entries: Entries, key: str) -> list[Any]:
    return [v for k, v in entries if k == key]


def op_of(entry: Any) -> str:
    return getattr(entry, "op", "=")


def is_date_key(key: str) -> bool:
    return bool(DATE_RE.match(key))
