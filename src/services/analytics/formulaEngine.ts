/**
 * Pure Recursive-Descent Safe Arithmetic Formula Parser & Validator.
 * ZERO eval(), ZERO new Function(), ZERO dynamic code execution.
 *
 * Allowed grammar:
 *   expr   := term (('+' | '-') term)*
 *   term   := factor (('*' | '/') factor)*
 *   factor := ('+' | '-') factor | NUMBER | IDENT | '(' expr ')'
 */

export interface FormulaValidationResult {
  valid: boolean;
  error?: string;
  referencedVariables: string[];
}

export interface FormulaEvalResult {
  value: number | null;
  error?: string;
}

interface Token {
  type: 'number' | 'ident' | 'op' | 'lparen' | 'rparen';
  value: string;
}

const RESERVED_IDENT_BLOCKLIST = new Set([
  '__proto__',
  'prototype',
  'constructor',
  'eval',
  'Function',
  'window',
  'globalThis',
  'process',
  'require',
  'import',
  'document',
  'fetch',
]);

function tokenize(input: string): { tokens: Token[]; error?: string } {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: ch });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ch });
      i += 1;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dots = 0;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') dots += 1;
        if (dots > 1) return { tokens: [], error: `Invalid numeric literal near "${numStr}."` };
        numStr += input[i];
        i += 1;
      }
      if (numStr === '.') return { tokens: [], error: 'Standalone "." is not a valid number.' };
      tokens.push({ type: 'number', value: numStr });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) {
        id += input[i];
        i += 1;
      }
      if (RESERVED_IDENT_BLOCKLIST.has(id)) {
        return { tokens: [], error: `Disallowed identifier "${id}".` };
      }
      tokens.push({ type: 'ident', value: id });
      continue;
    }
    return { tokens: [], error: `Unexpected character "${ch}" in formula.` };
  }

  return { tokens };
}

export function validateSafeFormula(
  formula: string,
  allowedVariables: readonly string[]
): FormulaValidationResult {
  const trimmed = (formula || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Formula cannot be empty.', referencedVariables: [] };
  }
  if (trimmed.length > 256) {
    return { valid: false, error: 'Formula exceeds 256 character limit.', referencedVariables: [] };
  }

  const { tokens, error } = tokenize(trimmed);
  if (error) return { valid: false, error, referencedVariables: [] };
  if (tokens.length === 0) {
    return { valid: false, error: 'Formula contains no tokens.', referencedVariables: [] };
  }

  const allowSet = new Set(allowedVariables);
  const referenced = new Set<string>();
  let pos = 0;
  let parseError: string | undefined;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): void => {
    parseTerm();
    while (!parseError && peek()?.type === 'op' && (peek()!.value === '+' || peek()!.value === '-')) {
      consume();
      parseTerm();
    }
  };

  const parseTerm = (): void => {
    parseFactor();
    while (!parseError && peek()?.type === 'op' && (peek()!.value === '*' || peek()!.value === '/')) {
      consume();
      parseFactor();
    }
  };

  const parseFactor = (): void => {
    const tok = peek();
    if (!tok) {
      parseError = 'Unexpected end of formula.';
      return;
    }
    if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      parseFactor();
      return;
    }
    if (tok.type === 'number') {
      consume();
      return;
    }
    if (tok.type === 'ident') {
      consume();
      if (!allowSet.has(tok.value)) {
        parseError = `Unknown or unauthorized variable "${tok.value}". Allowed: ${allowedVariables.join(', ')}`;
        return;
      }
      referenced.add(tok.value);
      return;
    }
    if (tok.type === 'lparen') {
      consume();
      parseExpr();
      if (parseError) return;
      if (peek()?.type !== 'rparen') {
        parseError = 'Unclosed parenthesis "(" in formula.';
        return;
      }
      consume();
      return;
    }
    parseError = `Unexpected token "${tok.value}".`;
  };

  parseExpr();
  if (!parseError && pos < tokens.length) {
    parseError = `Unexpected trailing token "${tokens[pos].value}".`;
  }

  if (parseError) {
    return { valid: false, error: parseError, referencedVariables: Array.from(referenced) };
  }
  return { valid: true, referencedVariables: Array.from(referenced) };
}

export function evaluateSafeFormula(
  formula: string,
  variables: Record<string, number>,
  allowedVariables: readonly string[] = Object.keys(variables)
): FormulaEvalResult {
  const check = validateSafeFormula(formula, allowedVariables);
  if (!check.valid) {
    return { value: null, error: check.error };
  }

  const { tokens } = tokenize(formula.trim());
  let pos = 0;
  let runtimeError: string | undefined;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const evalExpr = (): number => {
    let val = evalTerm();
    while (!runtimeError && peek()?.type === 'op' && (peek()!.value === '+' || peek()!.value === '-')) {
      const op = consume().value;
      const rhs = evalTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const evalTerm = (): number => {
    let val = evalFactor();
    while (!runtimeError && peek()?.type === 'op' && (peek()!.value === '*' || peek()!.value === '/')) {
      const op = consume().value;
      const rhs = evalFactor();
      if (op === '/') {
        if (rhs === 0 || !Number.isFinite(rhs)) {
          runtimeError = 'Division by zero.';
          return 0;
        }
        val = val / rhs;
      } else {
        val = val * rhs;
      }
    }
    return val;
  };

  const evalFactor = (): number => {
    const tok = peek();
    if (!tok) {
      runtimeError = 'Unexpected end of expression.';
      return 0;
    }
    if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      const op = consume().value;
      const inner = evalFactor();
      return op === '-' ? -inner : inner;
    }
    if (tok.type === 'number') {
      consume();
      return Number(tok.value);
    }
    if (tok.type === 'ident') {
      consume();
      const v = variables[tok.value];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        runtimeError = `Variable "${tok.value}" has no valid numeric value.`;
        return 0;
      }
      return v;
    }
    if (tok.type === 'lparen') {
      consume();
      const inner = evalExpr();
      consume();
      return inner;
    }
    runtimeError = `Unexpected token "${tok.value}".`;
    return 0;
  };

  const result = evalExpr();
  if (runtimeError || !Number.isFinite(result)) {
    return { value: null, error: runtimeError || 'Result is not finite.' };
  }
  return { value: result };
}
