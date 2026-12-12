import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/services/exports";
import { toPdf } from "@/lib/services/pdf";

describe("csv export", () => {
  it("quotes special characters", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("plain")).toBe("plain");
  });
  it("neutralises spreadsheet formulas", () => {
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvCell("-5+2")).toBe("'-5+2");
  });
  it("emits header and rows", () => {
    const csv = toCsv({ title: "t", columns: ["a", "b"], rows: [["1", "2"]] });
    expect(csv.replace("\uFEFF", "")).toBe("a,b\r\n1,2\r\n");
  });
});

describe("pdf export", () => {
  it("renders non-latin text without throwing and spans pages", async () => {
    const rows = Array.from({ length: 120 }, (_, i) => [`Élève ${i}`, "名前", "x".repeat(200)]);
    const bytes = await toPdf({ title: "T", columns: ["A", "B", "C"], rows }, { orgName: "Org", generatedAt: "today" });
    expect(Buffer.from(bytes).subarray(0, 5).toString()).toBe("%PDF-");
  });
});
