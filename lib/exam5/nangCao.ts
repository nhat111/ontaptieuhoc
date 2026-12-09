// lib/exam5/nangCao.ts — các dạng câu vận dụng, tư duy riêng cho đề Toán mức Nâng cao
// (lib/exam5/level.ts). Chỉ dùng ở đề Nâng cao: không đụng bộ sinh của đề Cơ bản nên đề, đáp án
// và link đã chia sẻ không đổi. Mọi đáp án do máy tính; scripts/nang-cao-check.ts tính lại độc
// lập từ chữ trong đề.

import { type Draft, type Generator, type Rng, blanks, chance, fmtInt, int, mcOptions, pick, retry, baiGiai } from "../mathGen/core";
import { NAMES } from "../mathGen/shared";

const mcq = (r: Rng, question: string, correct: number, wrong: number[], explanation: string, tags: string[], hint?: string): Draft => ({
  type: "multiple_choice", difficulty: "hard", tags, question,
  ...mcOptions(r, fmtInt(correct), wrong.filter((x) => x >= 0 && x !== correct).map(fmtInt)),
  explanation, hint,
});

/**
 * Dãy số theo quy luật: hiệu hai số liền nhau tăng dần 1 đơn vị (k, k+1, k+2, …).
 * "2, 3, 5, 8, 12, ___" — tìm số tiếp theo.
 */
export const quyLuatDay = (maxStart: number, maxStep: number): Generator => (r) => {
  const s = int(r, 1, maxStart), k = int(r, 1, maxStep);
  const t = [s];
  for (let i = 0; i < 5; i++) t.push(t[i] + k + i);
  const ans = t[5];
  return mcq(r, `Tìm số thích hợp điền vào chỗ trống: ${t.slice(0, 5).map(fmtInt).join(", ")}, …`, ans,
    [t[4] + (k + 3), ans + 1, ans - 1, ans + 2, t[4] + k],
    `Hai số liền nhau hơn kém nhau ${k}, ${k + 1}, ${k + 2}, ${k + 3}, … (mỗi lần thêm 1 đơn vị). Số tiếp theo: ${fmtInt(t[4])} + ${k + 4} = ${fmtInt(ans)}.`,
    ["dãy số", "quy luật"], "Xem hiệu của hai số đứng cạnh nhau.");
};

/** Đếm các số có hai chữ số thoả một điều kiện về chữ số (đếm bằng cách liệt kê). */
export const demSoThoaMan: Generator = (r) => {
  const kind = pick(r, ["tong", "gapDoi"] as const);
  if (kind === "tong") {
    const sum = int(r, 4, 14);
    const list = [];
    for (let n = 10; n <= 99; n++) if (Math.floor(n / 10) + (n % 10) === sum) list.push(n);
    return mcq(r, `Có bao nhiêu số có hai chữ số mà tổng hai chữ số của số đó bằng ${sum}?`, list.length,
      [list.length + 1, list.length - 1, list.length + 2, list.length - 2],
      `Các số đó là: ${list.join(", ")}. Có ${list.length} số.`, ["đếm số", "chữ số"], "Liệt kê lần lượt theo hàng chục 1, 2, 3, …");
  }
  const list = [];
  for (let n = 10; n <= 99; n++) if (Math.floor(n / 10) === 2 * (n % 10)) list.push(n);
  // Hàng chục gấp đôi hàng đơn vị (hàng đơn vị khác 0): 21, 42, 63, 84 — cố định, hỏi đổi cách nói cho khỏi lặp.
  const who = pick(r, ["hàng chục gấp đôi chữ số hàng đơn vị", "chữ số hàng chục gấp 2 lần chữ số hàng đơn vị"]);
  return mcq(r, `Có bao nhiêu số có hai chữ số mà ${who}?`, list.length, [list.length + 1, list.length - 1, list.length + 2, list.length + 3],
    `Các số đó là: ${list.join(", ")}. Có ${list.length} số.`, ["đếm số", "chữ số"], "Hàng đơn vị càng lớn thì hàng chục càng lớn, thử lần lượt.");
};

/** "Tổng của ba số tự nhiên liên tiếp là S. Số lớn nhất / bé nhất là?" (S chia hết cho 3). */
export const soLienTiep = (minMid: number, maxMid: number): Generator => (r) => {
  const m = int(r, minMid, maxMid);
  const sum = 3 * m;
  const big = chance(r, 0.5);
  const ans = big ? m + 1 : m - 1;
  return mcq(r, `Tổng của ba số tự nhiên liên tiếp là ${fmtInt(sum)}. Số ${big ? "lớn" : "bé"} nhất trong ba số đó là:`, ans,
    [m, big ? m - 1 : m + 1, ans + 1, ans - 1, ans + 2],
    `Số ở giữa là ${fmtInt(sum)} : 3 = ${fmtInt(m)}. Ba số là ${fmtInt(m - 1)}, ${fmtInt(m)}, ${fmtInt(m + 1)}. Số ${big ? "lớn" : "bé"} nhất là ${fmtInt(ans)}.`,
    ["số liên tiếp", "tìm số"], "Số ở giữa bằng tổng chia 3.");
};

/**
 * Lớp 1, bài toán hai bước "Viết phép tính thích hợp": có bao nhiêu sau khi bớt đi rồi lại thêm.
 * max = 10: a − b + c ≤ 10; max = 100: không nhớ (b ≤ đơn vị của a, c tròn chục).
 */
export const haiBuocLop1 = (max: 10 | 100): Generator => (r) => retry(() => {
  const name = pick(r, NAMES);
  let a: number, b: number, c: number;
  if (max === 10) {
    a = int(r, 4, 9); b = int(r, 1, a - 1); c = int(r, 1, 10 - (a - b));
  } else {
    const tens = int(r, 1, 5), u = int(r, 2, 9);
    a = tens * 10 + u; b = int(r, 1, u - 1); c = int(r, 1, 4) * 10;
  }
  const res = a - b + c;
  if (res > max || c < 1) return null;
  const [text, unit] = pick(r, [
    [`${name} có ${a} quả bóng. ${name} cho bạn ${b} quả, sau đó mẹ mua thêm cho ${name} ${c} quả. Hỏi bây giờ ${name} có bao nhiêu quả bóng?`, "quả bóng"],
    [`Trong giỏ có ${a} quả cam. Mẹ lấy ra ${b} quả, rồi bố bỏ thêm vào ${c} quả. Hỏi trong giỏ có bao nhiêu quả cam?`, "quả cam"],
    [`Lớp em có ${a} bạn ở lại trong lớp. ${b} bạn ra sân chơi, sau đó có ${c} bạn từ ngoài vào lớp. Hỏi lúc này trong lớp có bao nhiêu bạn?`, "bạn"],
  ] as const);
  return {
    type: "fill_blank", difficulty: "hard", tags: ["toán có lời văn", "viết phép tính", "hai bước"],
    question: `Viết phép tính thích hợp: ${text} Trả lời: ___ ${unit}.`, ...blanks(String(res)),
    explanation: `Phép tính: ${a} - ${b} + ${c} = ${a - b} + ${c} = ${res}. Trả lời: ${res} ${unit}.`,
  };
});

/** Hai đồng hồ: nhiều hơn / ít hơn rồi tính tổng (lớp 2–3), hai bước, lời giải trình bày Bài giải. */
export const tongNhieuHon = (min: number, max: number): Generator => (r) => retry(() => {
  const name = pick(r, NAMES), other = pick(r, NAMES.filter((n) => n !== name));
  const a = int(r, min, max), d = int(r, Math.max(2, Math.round(min / 4)), Math.max(3, Math.round(max / 3)));
  const more = chance(r, 0.6);
  const b = more ? a + d : a - d;
  if (b < 1) return null;
  const tong = a + b;
  return {
    type: "fill_blank", difficulty: "hard", tags: ["toán có lời văn", "hai bước", more ? "nhiều hơn" : "ít hơn"],
    question: `${name} có ${fmtInt(a)} cái nhãn vở. ${other} có ${more ? "nhiều" : "ít"} hơn ${name} ${fmtInt(d)} cái nhãn vở. Hỏi cả hai bạn có tất cả bao nhiêu cái nhãn vở? Trả lời: ___ cái nhãn vở.`,
    ...blanks(String(tong)),
    explanation: baiGiai([
      [`${other} có số cái nhãn vở là:`, `${fmtInt(a)} ${more ? "+" : "-"} ${fmtInt(d)} = ${fmtInt(b)} (cái)`],
      ["Cả hai bạn có số cái nhãn vở là:", `${fmtInt(a)} + ${fmtInt(b)} = ${fmtInt(tong)} (cái)`],
    ], `${fmtInt(tong)} cái nhãn vở`),
  };
});
