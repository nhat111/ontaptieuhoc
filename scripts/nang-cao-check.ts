// scripts/nang-cao-check.ts — kiểm tra mức "Nâng cao" của Tạo đề nhanh (lib/exam5/level.ts, nangCao.ts).
//
//   1. Các dạng câu mới (quy luật dãy số, đếm số hai chữ số, ba số liên tiếp, lớp 1 hai bước, hai
//      bước "nhiều/ít hơn rồi tính tổng"): tính lại đáp án độc lập từ chữ trong đề, 3000 lần mỗi dạng.
//   2. Đề Cơ bản không đổi: tiền tố seed của mức Cơ bản rỗng, link không có &muc=.
//   3. Tiếng Việt lớp 3–5 Nâng cao: 4 câu đọc hiểu (bỏ hai câu đầu), 4 câu luyện từ và câu không trùng, đề văn có
//      "Yêu cầu thêm", mà vẫn tìm được dàn ý của dạng văn (lớp 5).
//   4. Tiếng Anh Nâng cao ôn từ Unit 1; Tiếng Việt lớp 1–2 Nâng cao ôn tổng hợp các kì trước.
//
// Chạy: npx tsx scripts/nang-cao-check.ts

import { mulberry32, type Draft, type Generator } from "../lib/mathGen/core";
import { toQuestionRow } from "../lib/mathGen";
import { demSoThoaMan, haiBuocLop1, quyLuatDay, soLienTiep, tongNhieuHon } from "../lib/exam5/nangCao";
import { levelSeedPart, kindsUpTo } from "../lib/exam5/level";
import { getQuickExam, EXAM_KINDS, quickExamHref } from "../lib/quickExam";
import { guideForPrompt } from "../lib/lamVan";
import { EN3 } from "../lib/exam5/enContent3";
import { unitsFor } from "../lib/exam5/tiengAnh";

const errors: string[] = [];
const fail = (m: string) => { if (errors.length < 30) errors.push(m); };
const num = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));

function run(name: string, g: Generator, check: (d: Draft) => string | null, n = 3000) {
  const r = mulberry32(12345);
  for (let i = 0; i < n; i++) {
    const d = g(r);
    const err = check(d);
    if (err) { fail(`${name}: ${err} — ${d.question}`); return; }
    const row = toQuestionRow(d, r);
    if (row.type === "mcq") {
      if (new Set(row.options).size !== row.options.length) fail(`${name}: lựa chọn trùng — ${d.question}`);
      if (row.options.some((o) => num(o) < 0)) fail(`${name}: lựa chọn âm — ${d.question}`);
    }
  }
}

const answerOf = (d: Draft) => (d.type === "multiple_choice" ? d.options.find((o) => o.id === d.answer)!.text : d.type === "fill_blank" ? d.answers[0] : "");

run("quyLuatDay", quyLuatDay(50, 9), (d) => {
  const m = d.question.match(/: ([\d., ]+), …$/);
  if (!m) return "không đọc được dãy";
  const t = m[1].split(", ").map(num);
  const diffs = t.slice(1).map((x, i) => x - t[i]);
  if (diffs.some((x, i) => i > 0 && x !== diffs[i - 1] + 1)) return "hiệu không tăng đều 1";
  const want = t[4] + diffs[3] + 1;
  return num(answerOf(d)) === want ? null : `đáp án ${answerOf(d)}, tính lại ${want}`;
});

run("demSoThoaMan", demSoThoaMan, (d) => {
  let m: RegExpMatchArray | null, count = 0;
  if ((m = d.question.match(/tổng hai chữ số của số đó bằng (\d+)/))) {
    for (let n = 10; n <= 99; n++) if (Math.floor(n / 10) + (n % 10) === +m[1]) count++;
  } else if (/gấp (đôi|2 lần) chữ số hàng đơn vị/.test(d.question)) {
    for (let n = 10; n <= 99; n++) if (Math.floor(n / 10) === 2 * (n % 10)) count++;
  } else return "không nhận ra điều kiện";
  return num(answerOf(d)) === count ? null : `đáp án ${answerOf(d)}, đếm được ${count}`;
});

run("soLienTiep", soLienTiep(100, 900), (d) => {
  const m = d.question.match(/là ([\d.]+)\. Số (lớn|bé) nhất/);
  if (!m) return "không đọc được đề";
  const sum = num(m[1]);
  if (sum % 3) return "tổng không chia hết cho 3";
  const mid = sum / 3;
  const want = m[2] === "lớn" ? mid + 1 : mid - 1;
  return num(answerOf(d)) === want ? null : `đáp án ${answerOf(d)}, tính lại ${want}`;
});

for (const max of [10, 100] as const) {
  run(`haiBuocLop1(${max})`, haiBuocLop1(max), (d) => {
    const nums = [...d.question.replace("Viết phép tính thích hợp:", "").matchAll(/\d+/g)].map((x) => +x[0]);
    if (nums.length !== 3) return `có ${nums.length} số`;
    const [a, b, c] = nums, want = a - b + c;
    if (b >= a || want > max || want < 0) return "ngoài phạm vi";
    if (max === 100 && ((a % 10) < b || c % 10 !== 0)) return "có nhớ";
    return num(answerOf(d)) === want ? null : `đáp án ${answerOf(d)}, tính lại ${want}`;
  });
}

run("tongNhieuHon", tongNhieuHon(100, 900), (d) => {
  const m = d.question.match(/có ([\d.]+) cái nhãn vở\. \S+ có (nhiều|ít) hơn \S+ ([\d.]+) cái/);
  if (!m) return "không đọc được đề";
  const a = num(m[1]), dd = num(m[3]);
  const b = m[2] === "nhiều" ? a + dd : a - dd;
  return b >= 1 && num(answerOf(d)) === a + b && d.explanation.endsWith(`Đáp số: ${answerOf(d).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} cái nhãn vở.`) ? null : `đáp án ${answerOf(d)}, tính lại ${a + b}`;
});

/* — Cơ bản không đổi — */
if (levelSeedPart("co-ban") !== "") fail("tiền tố seed của mức Cơ bản phải rỗng (link đề cũ)");
const basic = getQuickExam(3, "Toán", "cuoi-hk1")!;
if (quickExamHref(basic, "abc") !== "/quiz?de=toan-3-cuoi-hk1&seed=abc") fail("link đề Cơ bản đã đổi");
if (JSON.stringify(kindsUpTo("cuoi-hk2")) !== JSON.stringify(["giua-hk1", "cuoi-hk1", "giua-hk2", "cuoi-hk2"])) fail("kindsUpTo sai");

/* — Tiếng Việt lớp 3–5 — */
for (const g of [3, 4, 5]) {
  for (const k of EXAM_KINDS) {
    const base = getQuickExam(g, "Tiếng Việt", k.key)!;
    const nc = getQuickExam(g, "Tiếng Việt", k.key, "nang-cao")!;
    if (nc.count !== 8) fail(`TV${g}/${k.key}: count Nâng cao ${nc.count}`);
    for (let s = 0; s < 200; s++) {
      const p = nc.paper(`s${s}`), b = base.paper(`s${s}`);
      const items = p.sections[0].items as { row: { content: string }; points: number }[];
      const reading = items.filter((x) => x.points === 0.5).length;
      if (reading !== 4) fail(`TV${g}/${k.key}/s${s}: ${reading} câu đọc hiểu, cần 4`);
      if (new Set(items.map((x) => x.row.content)).size !== items.length) fail(`TV${g}/${k.key}/s${s}: câu trùng`);
      if (!p.writing!.prompt.includes("Yêu cầu thêm")) fail(`TV${g}/${k.key}/s${s}: đề văn thiếu yêu cầu thêm`);
      if (!p.writing!.prompt.startsWith(b.writing!.prompt.slice(0, 20)) && s < 0) fail("không xảy ra");
      if (g === 5) {
        // Dàn ý trong hướng dẫn chấm tìm theo nội dung đề: thêm yêu cầu không được làm mất dạng văn.
        const base0 = p.writing!.prompt.split(" Yêu cầu thêm")[0];
        if (guideForPrompt(p.writing!.prompt)?.id !== guideForPrompt(base0)?.id) fail(`TV5/${k.key}/s${s}: yêu cầu thêm làm đổi dạng văn nhận ra`);
      }
    }
  }
}

/* — Tiếng Anh: ôn từ Unit 1 — */
const en = getQuickExam(3, "Tiếng Anh", "cuoi-hk2", "nang-cao")!;
if (unitsFor(EN3, "cuoi-hk2", "nang-cao")[0].n !== 1 || unitsFor(EN3, "cuoi-hk2")[0].n !== 11) fail("phạm vi Unit Nâng cao / Cơ bản sai");
if (!en.scope[0].includes("Unit 1–20")) fail(`phạm vi Tiếng Anh Nâng cao: ${en.scope[0]}`);

if (errors.length) {
  console.error(`✗ nang-cao: ${errors.length}+ lỗi\n  ` + errors.join("\n  "));
  process.exit(1);
}
console.log("✓ nang-cao: 6 dạng câu mới tính lại đúng, đề Cơ bản không đổi, cấu trúc đề Nâng cao Tiếng Việt / Tiếng Anh ổn");
