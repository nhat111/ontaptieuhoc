// Tạo đề nhanh cho THCS (lớp 6–9): không có bộ sinh câu hỏi như tiểu học, nên đề được rút
// ngẫu nhiên (theo seed) từ các câu trong những đề kiểm tra thầy cô đã nhập cho đúng lớp và môn.
// Hàm thuần — việc đọc DB nằm ở lib/db.ts (getThcsPool), để tests chạy không cần Supabase.
//
// Cùng `seed` + cùng kho câu → cùng đề, nên link /quiz?de=thcs-7-toan&seed=abc mở lại đúng đề.
// Khi thầy cô thêm/xoá câu trong kho thì đề của link cũ có thể đổi — chấp nhận được vì không
// có chỗ nào lưu đề.

import { mulberry32, seedFrom } from "./mathGen/core";
import type { Question } from "./quizData";
import { getSubjects } from "./subjects";

/** Số câu tối đa của một đề. */
export const THCS_COUNT = 20;
/** Kho ít hơn số này thì không tạo đề (đề vài câu trông như bị lỗi). */
export const THCS_MIN_POOL = 10;

export const isThcsGrade = (grade: number) => grade >= 6 && grade <= 9;

/** Câu trong kho kèm bài nó thuộc về (để rải đều câu giữa các đề). */
export type PoolQuestion = Question & { lessonId: number };

const slugOf = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export const thcsExamId = (grade: number, subject: string) => `thcs-${grade}-${slugOf(subject)}`;

/** Đọc lại khoá trong URL (`?de=thcs-7-toan`); khoá lạ hoặc môn không thuộc lớp đó → null. */
export function parseThcsId(id: string | undefined | null): { grade: number; subject: string } | null {
  const m = id?.match(/^thcs-([6-9])-([a-z0-9-]+)$/);
  if (!m) return null;
  const grade = Number(m[1]);
  const subject = getSubjects(grade).find((s) => slugOf(s) === m[2]);
  return subject ? { grade, subject } : null;
}

export const thcsTitle = (grade: number, subject: string) => `Đề luyện tập – ${subject} lớp ${grade}`;
export const thcsExamCount = (poolSize: number) => Math.min(THCS_COUNT, poolSize);
/** 2 phút một câu, làm tròn tới 5 phút, tối thiểu 15. */
export const thcsMinutes = (count: number) => Math.max(15, Math.round((count * 2) / 5) * 5);

/** Câu chấm được đúng: đáp án phải khớp cách `scoreAnswer` đọc (xem lib/quizData.ts). */
export function usableQuestion(q: Question): boolean {
  if (!q.question?.trim()) return false;
  const ans = q.correctAnswer?.trim();
  if (!ans) return false;
  switch (q.type) {
    case "mcq":
      return q.options.length >= 2 && q.options.includes(q.correctAnswer);
    case "multi": {
      try {
        const picked: unknown = JSON.parse(q.correctAnswer);
        return Array.isArray(picked) && picked.length > 0 && picked.every((p) => typeof p === "string" && q.options.includes(p));
      } catch {
        return false;
      }
    }
    case "numeric":
      return Number.isFinite(Number(ans.replace(",", ".")));
    case "short":
      return true;
    default:
      return false;
  }
}

const norm = (t: string) => t.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
const keyOf = (q: Question) => [q.question, ...q.options].map(norm).join("|");

/** Bỏ câu không chấm được và câu trùng nội dung (cùng câu nằm ở nhiều đề). */
export function cleanPool(pool: PoolQuestion[]): PoolQuestion[] {
  const seen = new Set<string>();
  const out: PoolQuestion[] = [];
  for (const q of [...pool].sort((a, b) => a.lessonId - b.lessonId || a.id - b.id)) {
    if (!usableQuestion(q)) continue;
    const k = keyOf(q);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(q);
  }
  return out;
}

function shuffled<T>(r: () => number, arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Rút `count` câu: xáo từng bài rồi lấy luân phiên giữa các bài, để một đề dài không chiếm hết
 * chỗ của đề ngắn. Câu được đánh số lại 1..n (id trong DB không dùng trong đề).
 */
export function pickThcsQuestions(pool: PoolQuestion[], seed: string, count: number): Question[] {
  const clean = cleanPool(pool);
  const r = mulberry32(seedFrom(`thcs|${seed}`));
  const byLesson = new Map<number, PoolQuestion[]>();
  for (const q of clean) byLesson.set(q.lessonId, [...(byLesson.get(q.lessonId) ?? []), q]);
  const queues = shuffled(r, [...byLesson.values()].map((qs) => shuffled(r, qs)));

  const picked: PoolQuestion[] = [];
  while (picked.length < count && queues.some((q) => q.length)) {
    for (const q of queues) {
      const next = q.shift();
      if (next && picked.length < count) picked.push(next);
    }
  }
  return picked.map(({ lessonId: _l, ...q }, i) => ({ ...q, id: i + 1 }));
}
