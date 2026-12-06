import type { CalculatedFieldDef, FilterRule, NormalizedRow } from "@/types/pms";

/**
 * Safe recursive-descent arithmetic expression evaluator.
 * Supports: +, -, *, /, parentheses, numeric literals, and field names.
 * No eval() or new Function().
 */

type Token =
  | { type: "num"; value: number }
  | { type: "ident"; value: string }
  | { type: "op"; value: "+" | "-" | "*" | "/" }
  | { type: "lparen" }
  | { type: "rparen" };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === "(") {
      tokens.push({ type: "lparen" });
      i++;
      continue;
    }
    if (ch === ")") {
      tokens.push({ type: "rparen" });
      i++;
      continue;
    }
    if (ch === "+" || ch === "-" || ch === "*" || ch === "/") {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = "";
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i++];
      }
      const value = Number(numStr);
      if (Number.isNaN(value)) {
        throw new Error(`Invalid number: ${numStr}`);
      }
      tokens.push({ type: "num", value });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = "";
      while (i < expr.length && /[a-zA-Z0-9_.]/.test(expr[i])) {
        ident += expr[i++];
      }
      tokens.push({ type: "ident", value: ident });
      continue;
    }
    throw new Error(`Unexpected character "${ch}" in expression`);
  }
  return tokens;
}

export function evaluateFormulaPreview(
  expression: string,
  row: NormalizedRow | undefined
): { value: number | null; error: string | null } {
  try {
    const tokens = tokenize(expression);
    if (tokens.length === 0) return { value: null, error: "Expression cannot be empty" };
    const value = evaluateTokens(tokens, row ?? {});
    return { value, error: null };
  } catch (err) {
    return {
      value: null,
      error: err instanceof Error ? err.message : "Invalid expression",
    };
  }
}

export function validateFormulaExpression(expression: string): string | null {
  return evaluateFormulaPreview(expression, {}).error;
}

function toNumeric(val: unknown): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val === "boolean") return val ? 1 : 0;
  if (typeof val === "string") {
    const parsed = Number(val.replace(/,/g, "").trim());
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function evaluateTokens(tokens: Token[], row: NormalizedRow): number {
  let pos = 0;

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(): Token {
    return tokens[pos++];
  }

  function parseExpression(): number {
    let left = parseTerm();
    while (true) {
      const t = peek();
      if (t && t.type === "op" && (t.value === "+" || t.value === "-")) {
        consume();
        const right = parseTerm();
        left = t.value === "+" ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (true) {
      const t = peek();
      if (t && t.type === "op" && (t.value === "*" || t.value === "/")) {
        consume();
        const right = parseFactor();
        left = t.value === "*" ? left * right : right === 0 ? 0 : left / right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseFactor(): number {
    const t = peek();
    if (!t) throw new Error("Unexpected end of expression");

    if (t.type === "op" && (t.value === "+" || t.value === "-")) {
      consume();
      const val = parseFactor();
      return t.value === "-" ? -val : val;
    }
    if (t.type === "num") {
      consume();
      return t.value;
    }
    if (t.type === "ident") {
      consume();
      return toNumeric(row[t.value]);
    }
    if (t.type === "lparen") {
      consume();
      const val = parseExpression();
      const closing = peek();
      if (!closing || closing.type !== "rparen") {
        throw new Error("Missing closing parenthesis");
      }
      consume();
      return val;
    }
    throw new Error("Invalid syntax in expression");
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error("Unexpected trailing tokens in expression");
  }
  return Number.isFinite(result) ? Number(result.toFixed(4)) : 0;
}

export function applyCalculatedFields(
  rows: NormalizedRow[],
  calculatedFields: CalculatedFieldDef[]
): NormalizedRow[] {
  if (!calculatedFields.length) return rows;

  const compiled = calculatedFields.map((cf) => {
    try {
      return { key: cf.key, tokens: tokenize(cf.expression) };
    } catch {
      return { key: cf.key, tokens: null };
    }
  });

  return rows.map((row) => {
    const next: NormalizedRow = { ...row };
    for (const item of compiled) {
      if (!item.tokens || item.tokens.length === 0) {
        next[item.key] = 0;
        continue;
      }
      try {
        next[item.key] = evaluateTokens(item.tokens, next);
      } catch {
        next[item.key] = 0;
      }
    }
    return next;
  });
}

export function matchesFilterRule(row: NormalizedRow, rule: FilterRule): boolean {
  const raw = row[rule.field];
  const strVal = raw === null || raw === undefined ? "" : String(raw);
  const needle = (rule.value ?? "").trim();

  switch (rule.operator) {
    case "is_empty":
      return strVal.trim() === "";
    case "is_not_empty":
      return strVal.trim() !== "";
    case "contains":
      return strVal.toLowerCase().includes(needle.toLowerCase());
    case "not_contains":
      return !strVal.toLowerCase().includes(needle.toLowerCase());
    case "starts_with":
      return strVal.toLowerCase().startsWith(needle.toLowerCase());
    case "ends_with":
      return strVal.toLowerCase().endsWith(needle.toLowerCase());
    case "equals":
      return strVal.toLowerCase() === needle.toLowerCase();
    case "not_equals":
      return strVal.toLowerCase() !== needle.toLowerCase();
    case "in": {
      const list = needle
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      if (list.length === 0) return true;
      return list.includes(strVal.toLowerCase());
    }
    case "gt":
      return toNumeric(raw) > toNumeric(needle);
    case "gte":
      return toNumeric(raw) >= toNumeric(needle);
    case "lt":
      return toNumeric(raw) < toNumeric(needle);
    case "lte":
      return toNumeric(raw) <= toNumeric(needle);
    default:
      return true;
  }
}

export function applyFilterRules(
  rows: NormalizedRow[],
  rules: FilterRule[],
  logic: "AND" | "OR"
): NormalizedRow[] {
  const active = rules.filter((r) => {
    if (r.operator === "is_empty" || r.operator === "is_not_empty") return true;
    return r.value.trim() !== "";
  });
  if (active.length === 0) return rows;

  return rows.filter((row) =>
    logic === "AND"
      ? active.every((rule) => matchesFilterRule(row, rule))
      : active.some((rule) => matchesFilterRule(row, rule))
  );
}
