import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { explainScore } from "./rule.ts";

const rule = {
  weights: { fireRisk: 0.4, dryness: 0.25, persistence: 0.2, frp: 0.15 },
  thresholds: { alta: 0.65, media: 0.4 },
  missing: 0.5,
};

describe("explainScore", () => {
  it("matches the API's score when every factor has data", () => {
    const { score, lines } = explainScore({ fireRisk: 1, dryness: 0.4, persistence: 0.5, frp: 0.8 }, rule);
    assert.equal(Math.round(score * 1000) / 1000, 0.72);
    assert.deepEqual(lines.map((l) => l.counted), [1, 0.4, 0.5, 0.8]);
  });

  it("counts a missing factor as the neutral 0.5 and keeps the weights", () => {
    const { score, lines } = explainScore({ fireRisk: 1, dryness: null, persistence: 0.513, frp: 0.858989 }, rule);
    // 0.4 × 1 + 0.25 × 0.5 + 0.2 × 0.513 + 0.15 × 0.858989
    assert.equal(Math.round(score * 1000) / 1000, 0.756);
    const dryness = lines.find((l) => l.key === "dryness");
    assert.equal(dryness?.value, null);
    assert.equal(dryness?.counted, 0.5);
    assert.equal(dryness?.weight, 0.25);
  });
});
