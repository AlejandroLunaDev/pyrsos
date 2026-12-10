import type { FireFactors, PriorityRule } from "@repo/contracts";

export type FactorLine = {
  key: keyof FireFactors;
  /** 0 to 1, or null: "sem dado", left out of the score. */
  value: number | null;
  /** The rule's weight. */
  weight: number;
  /** The weight after the missing factors are left out (the present ones are renormalized to sum 1); 0 when null. */
  effectiveWeight: number;
};

/**
 * The score explained the way the API computed it: Σ weight × factor over the factors with data, divided by the sum
 * of those weights. Lines keep the rule's order.
 */
export function explainScore(factors: FireFactors, rule: PriorityRule): { lines: FactorLine[]; score: number } {
  const keys = Object.keys(rule.weights) as (keyof FireFactors)[];
  const present = keys.filter((key) => factors[key] !== null);
  const total = present.reduce((sum, key) => sum + rule.weights[key], 0);
  const lines = keys.map((key) => ({
    key,
    value: factors[key],
    weight: rule.weights[key],
    effectiveWeight: factors[key] === null || total === 0 ? 0 : rule.weights[key] / total,
  }));
  const score = lines.reduce((sum, line) => sum + (line.value ?? 0) * line.effectiveWeight, 0);
  return { lines, score };
}
