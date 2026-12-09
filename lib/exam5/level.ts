// lib/exam5/level.ts — mức độ của đề nhanh: "Cơ bản" (đề như trước nay) và "Nâng cao".
//
// Đề Cơ bản không đổi một chữ: link đã chia sẻ (?de=…&seed=…) mở lại đúng đề cũ. Đề Nâng cao là
// một đề khác hẳn (seed của bộ sinh thêm tiền tố "nc|") nên không bao giờ đụng đề cũ. Nâng cao
// = ôn tổng hợp (phạm vi cộng dồn các kì trước, nếu có) + câu vận dụng, nhiều bước, ít câu nhớ lại
// — cùng cấu trúc và tổng điểm với đề Cơ bản, chỉ khó hơn.

import type { Draft, Generator } from "../mathGen/core";
import type { ExamKind } from "../quickExam";

export type ExamLevel = "co-ban" | "nang-cao";

export const EXAM_LEVELS: { key: ExamLevel; label: string; hint: string }[] = [
  { key: "co-ban", label: "Cơ bản", hint: "Bám sát sách giáo khoa, như đề kiểm tra thường gặp ở trường" },
  { key: "nang-cao", label: "Nâng cao", hint: "Ôn tổng hợp, câu vận dụng và nhiều bước hơn — cho bé học tốt hoặc muốn thử sức" },
];

/** Giá trị `muc` trên URL: bỏ trống = Cơ bản. */
export const LEVEL_PARAM = "nc";

export const levelFromParam = (v: string | undefined | null): ExamLevel => (v === LEVEL_PARAM ? "nang-cao" : "co-ban");
export const levelSuffix = (level: ExamLevel) => (level === "nang-cao" ? " (nâng cao)" : "");

/** Tiền tố thêm vào chuỗi seed của bộ sinh: đề Nâng cao không trùng đề Cơ bản cùng `seed`. */
export const levelSeedPart = (level: ExamLevel) => (level === "nang-cao" ? "nc|" : "");

const KINDS: ExamKind[] = ["giua-hk1", "cuoi-hk1", "giua-hk2", "cuoi-hk2"];

/** Các kì tính từ đầu năm tới kì này: đề Nâng cao ôn cả phần đã học ở các kì trước. */
export const kindsUpTo = (kind: ExamKind): ExamKind[] => KINDS.slice(0, KINDS.indexOf(kind) + 1);

/**
 * Bộ sinh khó hơn: bốc lại tối đa `tries` lần cho tới khi gặp câu `difficulty: "hard"` (mức do
 * chính bộ sinh khai báo — số nhớ, hai bước, chia có dư…); bộ sinh không có câu khó thì giữ câu
 * cuối, đề vẫn hợp lệ. Chỉ dùng cho đề Nâng cao.
 */
export const harder = (g: Generator, tries = 25): Generator => (r) => {
  let d: Draft = g(r);
  for (let i = 0; i < tries && d.difficulty !== "hard"; i++) d = g(r);
  return d;
};
