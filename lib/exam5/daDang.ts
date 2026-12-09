// lib/exam5/daDang.ts — làm đề Toán tiểu học bớt "một khung": mỗi seed có một khung riêng.
//
// Cùng cấu trúc điểm (số câu, điểm từng câu) nhưng khác dạng: một số câu trắc nghiệm đổi sang
// "Đúng hay sai?", đổi chủ đề với câu khác trong phạm vi của kì, bài tính / bài toán / bài cuối
// lấy ngẫu nhiên trong các dạng của kì. Việc chọn dùng RNG riêng (`khungRng`) nên không làm lệch
// dòng số ngẫu nhiên của các bộ sinh: cùng seed vẫn ra cùng một đề.

import { type Draft, type Generator, type Rng, mulberry32, seedFrom } from "../mathGen/core";
import type { ExamKind } from "../quickExam";
import type { TvMcq } from "./tvContent";

export const khungRng = (tag: string, kind: ExamKind, seed: string): Rng => mulberry32(seedFrom(`khung|${tag}|${kind}|${seed}`));

/** Các kì mà đề của `kind` có thể lấy dạng bài: giữa kì chỉ có kì mình, cuối kì gồm cả giữa kì. */
export function scopeKinds(kind: ExamKind): ExamKind[] {
  switch (kind) {
    case "cuoi-hk1": return ["giua-hk1", "cuoi-hk1"];
    case "cuoi-hk2": return ["giua-hk2", "cuoi-hk2"];
    default: return [kind];
  }
}

/* ═════════════ Câu "Đúng hay sai?" ═════════════ */

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/**
 * Câu hỏi → mệnh đề có đáp án điền sẵn, hoặc null nếu câu không có dạng "… = ___" / "… là:".
 * Dùng cho cả câu trắc nghiệm (điền một lựa chọn) và câu điền số (điền đáp án).
 */
function statement(question: string, value: string): string | null {
  const q = question.trim();
  if (/Trả lời: ___/.test(q) || q.length > 150) return null;
  if (q.includes("___")) return q.split("___").length === 2 ? clean(q.replace("___", value)) : null;
  if (q.includes("…")) return q.split("…").length === 2 ? clean(q.replace("…", value)) : null;
  if (/= \?$/.test(q)) return clean(q.replace(/\?$/, value));
  if (/(là|bằng|được|:)$/.test(q) && /:$/.test(q)) return clean(`${q} ${value}`);
  return null;
}

/** Một lựa chọn sai (mcq) hoặc đáp án sai gần đúng (câu điền) để làm mệnh đề sai. */
function wrongValue(d: Draft, r: Rng): string | null {
  if (d.type === "multiple_choice") {
    const wrong = d.options.filter((o) => o.id !== d.answer);
    return wrong.length ? wrong[Math.floor(r() * wrong.length)].text : null;
  }
  return null;
}

/**
 * Đổi một bộ sinh thành câu "Đúng hay sai?". Bốc lại vài lần cho tới khi gặp câu đổi được;
 * không đổi được thì trả nguyên câu (đề vẫn đủ số câu).
 */
export function dungSai(g: Generator, tries = 8): Generator {
  return (r) => {
    let last: Draft | null = null;
    for (let i = 0; i < tries; i++) {
      const d = g(r);
      last = d;
      let correct: string | null = null;
      if (d.type === "multiple_choice") correct = d.options.find((o) => o.id === d.answer)?.text ?? null;
      else if (d.type === "fill_blank") correct = d.answers[0];
      if (!correct) continue;
      const wrong = d.type === "multiple_choice" ? wrongValue(d, r) : null;
      // Câu điền không có đáp án nhiễu sẵn: chỉ làm mệnh đề đúng sẽ lệch, nên bỏ qua dạng này.
      if (wrong == null) continue;
      const truth = r() < 0.5;
      const shown = truth ? correct : wrong;
      const text = statement(d.question, shown);
      if (!text) continue;
      return {
        type: "true_false", difficulty: d.difficulty, tags: [...d.tags, "đúng sai"], image: d.image,
        question: `Đúng hay sai? ${text}`, answer: truth,
        explanation: `Đáp án đúng của câu này là "${correct}", nên khẳng định trên ${truth ? "đúng" : "sai"}. ${d.explanation}`,
        hint: d.hint,
      };
    }
    return last as Draft;
  };
}

/* ═════════════ Chọn khung ═════════════ */

/**
 * Chọn lại các câu trắc nghiệm: mỗi câu giữ nguyên, đổi sang dạng khác trong phạm vi của kì
 * (không trùng dạng đã có), hoặc thành "Đúng hay sai?" (tối đa `maxDungSai` câu).
 */
export function diverseMcq(vr: Rng, mcq: Generator[], pool: Generator[], maxDungSai = 2): Generator[] {
  const used = new Set<Generator>(mcq);
  const spare = pool.filter((g) => !used.has(g));
  let ds = 0;
  return mcq.map((g, i) => {
    const u = vr();
    let out = g;
    // Giữ câu đầu như đề thường để đề mở đầu bằng câu dễ.
    if (i > 0 && u < 0.32 && spare.length) out = spare.splice(Math.floor(vr() * spare.length), 1)[0];
    if (i > 1 && ds < maxDungSai && vr() < 0.35) { out = dungSai(out); ds++; }
    return out;
  });
}

/** Chọn một phần tử, hoặc giữ `keep` với xác suất `pKeep`. */
export function pickOr<T>(vr: Rng, keep: T, pool: T[], pKeep = 0.4): T {
  if (!pool.length || vr() < pKeep) return keep;
  return pool[Math.floor(vr() * pool.length)];
}

/* ═════════════ Tiếng Việt: câu "Đúng hay sai?" từ câu trắc nghiệm ═════════════ */

export const DUNG_SAI = ["Đúng", "Sai"];
/** Câu trắc nghiệm đã là Đúng/Sai: giữ nguyên thứ tự hai lựa chọn khi xáo đáp án. */
export const isDungSaiMcq = (options: string[]) => options.length === 2 && options[0] === DUNG_SAI[0] && options[1] === DUNG_SAI[1];

/**
 * Câu hỏi + một đáp án → mệnh đề "Đúng hay sai?". Đáp án đúng hoặc một đáp án nhiễu (chọn bằng `vr`).
 * Câu có xuống dòng hoặc quá dài thì giữ nguyên.
 */
export function tvDungSai(m: TvMcq, vr: Rng): TvMcq {
  if (/\n/.test(m.q) || m.q.length > 160) return m;
  const wrong = m.options.filter((o) => o !== m.answer);
  const truth = vr() < 0.5 || !wrong.length;
  const shown = truth ? m.answer : wrong[Math.floor(vr() * wrong.length)];
  return {
    q: `Đúng hay sai? ${m.q} Đáp án: “${shown}”.`,
    options: [...DUNG_SAI], answer: truth ? "Đúng" : "Sai",
    explain: `Đáp án đúng của câu hỏi là “${m.answer}”, nên khẳng định trên ${truth ? "đúng" : "sai"}. ${m.explain}`,
  };
}
