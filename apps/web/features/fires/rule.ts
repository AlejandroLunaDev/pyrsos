import type { FireFactors, PriorityRule } from "@repo/contracts";

export type FactorLine = {
  key: keyof FireFactors;
  /** 0 to 1, or null: "sem dado". */
  value: number | null;
  /** The rule's weight. */
  weight: number;
  /** What the score used: the value, or the rule's neutral `missing` when there is none. */
  counted: number;
};

/**
 * The score explained the way the API computed it: Σ weight × factor, a factor without data counting as the rule's
 * neutral `missing`. Lines keep the rule's order.
 */
export function explainScore(factors: FireFactors, rule: PriorityRule): { lines: FactorLine[]; score: number } {
  const keys = Object.keys(rule.weights) as (keyof FireFactors)[];
  const lines = keys.map((key) => ({
    key,
    value: factors[key],
    weight: rule.weights[key],
    counted: factors[key] ?? rule.missing,
  }));
  const score = lines.reduce((sum, line) => sum + line.counted * line.weight, 0);
  return { lines, score };
}
