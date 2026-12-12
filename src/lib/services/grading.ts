export type GradeBand = { grade: string; minScore: number; maxScore: number; remark?: string | null };

export const DEFAULT_GRADE_SCALE: GradeBand[] = [
  { grade: "A", minScore: 80, maxScore: 100, remark: "Excellent" },
  { grade: "B", minScore: 70, maxScore: 79.99, remark: "Very good" },
  { grade: "C", minScore: 60, maxScore: 69.99, remark: "Good" },
  { grade: "D", minScore: 50, maxScore: 59.99, remark: "Fair" },
  { grade: "E", minScore: 40, maxScore: 49.99, remark: "Pass" },
  { grade: "F", minScore: 0, maxScore: 39.99, remark: "Fail" },
];

export function gradeFor(percent: number, scale: GradeBand[] = DEFAULT_GRADE_SCALE): GradeBand | null {
  return scale.find((b) => percent >= b.minScore && percent <= b.maxScore) ?? null;
}

export type SubjectScore = { score: number; maxScore: number; coefficient?: number };

/** Weighted percentage across subjects; subjects without a score are ignored. */
export function weightedPercent(items: SubjectScore[]): number | null {
  let weighted = 0;
  let weights = 0;
  for (const i of items) {
    if (i.maxScore <= 0) continue;
    const w = i.coefficient ?? 1;
    weighted += (i.score / i.maxScore) * 100 * w;
    weights += w;
  }
  return weights === 0 ? null : Math.round((weighted / weights) * 100) / 100;
}

/** Standard competition ranking: ties share a rank and the next rank is skipped. */
export function rankStudents(averages: { studentId: string; average: number | null }[]): Map<string, number | null> {
  const scored = averages.filter((a): a is { studentId: string; average: number } => a.average !== null).sort((a, b) => b.average - a.average);
  const ranks = new Map<string, number | null>(averages.map((a) => [a.studentId, null]));
  scored.forEach((a, i) => {
    ranks.set(a.studentId, i > 0 && scored[i - 1].average === a.average ? ranks.get(scored[i - 1].studentId)! : i + 1);
  });
  return ranks;
}
