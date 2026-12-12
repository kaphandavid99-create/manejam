import { describe, expect, it } from "vitest";
import { gradeFor, rankStudents, weightedPercent } from "@/lib/services/grading";

describe("grading", () => {
  it("maps percentages to grade bands", () => {
    expect(gradeFor(95)?.grade).toBe("A");
    expect(gradeFor(80)?.grade).toBe("A");
    expect(gradeFor(79.5)?.grade).toBe("B");
    expect(gradeFor(0)?.grade).toBe("F");
  });
  it("weights subjects by coefficient and ignores empty ones", () => {
    expect(weightedPercent([{ score: 50, maxScore: 100, coefficient: 1 }, { score: 100, maxScore: 100, coefficient: 3 }])).toBe(87.5);
    expect(weightedPercent([{ score: 10, maxScore: 20 }])).toBe(50);
    expect(weightedPercent([])).toBeNull();
  });
  it("ranks with ties sharing a position", () => {
    const r = rankStudents([
      { studentId: "a", average: 90 }, { studentId: "b", average: 80 }, { studentId: "c", average: 80 },
      { studentId: "d", average: 70 }, { studentId: "e", average: null },
    ]);
    expect([r.get("a"), r.get("b"), r.get("c"), r.get("d"), r.get("e")]).toEqual([1, 2, 2, 4, null]);
  });
});
