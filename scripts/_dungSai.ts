// Dùng chung cho exam14-check / exam5-check: tính lại câu "Đúng hay sai?" (lib/exam5/daDang.ts).
// Câu Đúng/Sai được dựng từ câu trắc nghiệm gốc nên đáp án đúng X nằm trong lời giải; ta thử đổi từng
// cụm từ cuối / từng cụm chứa số thành "…" cho tới khi bộ tính lại của script ra đúng X, rồi kiểm tra
// mệnh đề đúng/sai khớp với X.
import type { GenQuestionRow } from "../lib/mathGen";

export const isDungSai = (row: GenQuestionRow) => row.content.startsWith("Đúng hay sai? ") && row.options.join("|") === "Đúng|Sai";

export function correctOf(row: GenQuestionRow): string | null {
  try {
    const sol = String(JSON.parse(row.explanation).solution ?? "");
    return sol.match(/Đáp án đúng của câu này là "(.*?)", nên/)?.[1] ?? null;
  } catch { return null; }
}

/** Các câu gốc có thể (đáp án X) tạo ra mệnh đề này. */
export function originals(row: GenQuestionRow, X: string): { orig: GenQuestionRow; shownIsX: boolean }[] {
  const stmt = row.content.slice("Đúng hay sai? ".length);
  const tokens = stmt.split(" ");
  const out: { orig: GenQuestionRow; shownIsX: boolean }[] = [];
  const seen = new Set<string>();
  for (let len = 1; len <= 6; len++) {
    for (let i = 0; i + len <= tokens.length; i++) {
      const span = tokens.slice(i, i + len).join(" ");
      if (!/\d/.test(span) && i + len < tokens.length) continue;
      const q = [...tokens.slice(0, i), "…", ...tokens.slice(i + len)].join(" ");
      if (seen.has(q)) continue;
      seen.add(q);
      const withX = q.replace("…", X);
      out.push({
        orig: { ...row, content: q, type: "mcq", options: [X, "?", "??", "???"], correct_answer: X },
        shownIsX: span === X && withX === stmt,
      });
    }
  }
  return out;
}
