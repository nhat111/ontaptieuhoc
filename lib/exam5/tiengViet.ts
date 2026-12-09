// lib/exam5/tiengViet.ts
// Đề kiểm tra Tiếng Việt lớp 3, 4 và 5 theo cấu trúc đề giấy thường gặp:
//   A. Kiểm tra đọc (10 điểm): I. Đọc thành tiếng (3 điểm, giáo viên kiểm tra riêng);
//      II. Đọc hiểu và kiến thức tiếng Việt (7 điểm): câu 1–6 đọc hiểu (0,5 điểm/câu),
//      câu 7 luyện từ và câu gắn với bài đọc, câu 8–9 luyện từ và câu theo kì, câu 10 câu
//      hỏi mở (1 điểm/câu).
//   B. Kiểm tra viết (10 điểm): một đề tập làm văn.
// Nội dung viết tay ở ./tvContent.ts (lớp 5), ./tvContent4.ts (lớp 4), ./tvContent3.ts (lớp 3); ở đây chỉ chọn
// bài, xáo đáp án và dựng tờ đề. Câu 10 và phần viết không có đáp án máy chấm được → chỉ
// in, không vào bài làm trên máy.

import { mulberry32, pick, seedFrom, shuffle, type Rng } from "../mathGen/core";
import type { GenQuestionRow } from "../mathGen";
import type { ExamKind } from "../quickExam";
import type { ExamPaper, PaperQuestion } from "./paper";
import { TV5, type TvContent, type TvMcq } from "./tvContent";
import { TV4 } from "./tvContent4";
import { TV3 } from "./tvContent3";
import { levelSeedPart, type ExamLevel } from "./level";
import { isDungSaiMcq, khungRng, scopeKinds, tvDungSai } from "./daDang";

export const TV_CONTENT: Record<number, TvContent> = { 3: TV3, 4: TV4, 5: TV5 };

function mcqRow(m: TvMcq, r: Rng): GenQuestionRow {
  return {
    content: m.q, type: "mcq", options: isDungSaiMcq(m.options) ? m.options : shuffle(r, m.options), correct_answer: m.answer,
    explanation: JSON.stringify({ solution: m.explain }),
  };
}

export const passagesFor = (c: TvContent, kind: ExamKind) => c.passages.filter((p) => p.kinds.includes(kind));

/**
 * Yêu cầu thêm cho đề văn mức Nâng cao. Không chứa từ khoá nhận dạng dạng văn trong
 * lib/lamVan.ts → guideForPrompt (kể, tả …), để hướng dẫn chấm vẫn tìm đúng dàn ý.
 */
const NC_WRITING: Record<number, string> = {
  3: "Yêu cầu thêm: bài viết có ít nhất một hình ảnh so sánh và một câu văn nói lên cảm xúc của em.",
  4: "Yêu cầu thêm: bài viết có ít nhất một hình ảnh so sánh hoặc nhân hoá và một câu có trạng ngữ.",
  5: "Yêu cầu thêm: bài viết có ít nhất một hình ảnh so sánh hoặc nhân hoá; mở bài gián tiếp hoặc kết bài mở rộng.",
};

export function buildTiengViet(c: TvContent, kind: ExamKind, kindLabel: string, seed: string, level: ExamLevel = "co-ban"): ExamPaper {
  const nc = level === "nang-cao";
  // Lớp 5 giữ tiền tố "tv5|" như trước: link đề cũ (?de=…&seed=…) mở lại đúng đề.
  const r = mulberry32(seedFrom(`tv${c.grade}|${kind}|${levelSeedPart(level)}${seed}`));
  // Khung riêng của từng seed (lib/exam5/daDang.ts), chọn bằng RNG riêng nên không lệch dòng số của `r`.
  const vr = khungRng(`tv${c.grade}${levelSeedPart(level)}`, kind, seed);
  const scope = scopeKinds(kind);
  const scopePassages = [...new Set(scope.flatMap((k) => passagesFor(c, k)))];
  const passage = pick(r, vr() < 0.4 ? scopePassages : passagesFor(c, kind));
  const topics = [...new Set(scope.flatMap((k) => c.ltvcByKind[k]))];
  const [own8, own9] = c.ltvcByKind[kind];
  // Hai chủ đề luyện từ và câu: của kì, hoặc đổi sang chủ đề khác trong phạm vi kì (không trùng nhau).
  const t8 = vr() < 0.5 ? own8 : topics[Math.floor(vr() * topics.length)];
  let t9 = vr() < 0.5 ? own9 : topics[Math.floor(vr() * topics.length)];
  if (t9 === t8 && topics.length > 1 && vr() < 0.7) t9 = topics.find((t) => t !== t8)!;
  // Tối đa 2 câu đọc hiểu / luyện từ và câu đổi sang "Đúng hay sai?" (không đổi câu đầu: câu dễ nhất).
  let ds = 0;
  const q = (m: TvMcq, points: number, allowDs = true): PaperQuestion => {
    if (allowDs && ds < 2 && vr() < 0.3) { ds++; m = tvDungSai(m, vr); }
    return { row: mcqRow(m, r), points };
  };

  const used = new Set([passage.ltvc.q]);
  const bank = (topic: string) => {
    const m = pick(r, c.ltvcBank[topic].filter((x) => !used.has(x.q)));
    used.add(m.q);
    return m;
  };
  // Cơ bản: câu 1–6 đọc hiểu, câu 7 luyện từ và câu trên bài, câu 8–9 theo kì.
  // Nâng cao: bỏ hai câu nhớ lại đầu bài (câu hỏi đọc hiểu xếp từ dễ đến khó), thêm một câu luyện từ và
  // câu thứ ba rút từ cả hai chủ đề — đọc hiểu 2 điểm + luyện từ và câu 4 điểm + câu mở 1 điểm.
  const head: PaperQuestion[] = nc
    ? [...passage.questions.slice(2).map((m, i) => q(m, 0.5, i > 0)), q(passage.ltvc, 1, false), q(bank(t8), 1), q(bank(t9), 1), q(bank(pick(r, [t8, t9])), 1)]
    : [
      ...passage.questions.map((m, i) => q(m, 0.5, i > 0)),
      q(passage.ltvc, 1, false),
      q(bank(t8), 1),
      q(bank(t9), 1),
    ];
  const items: PaperQuestion[] = [
    ...head,
    {
      row: { content: passage.open.q, type: "short", options: [], correct_answer: "", explanation: JSON.stringify({ solution: passage.open.hint }) },
      points: 1, work: "lines", lines: 3, open: { answerHint: passage.open.hint },
    },
  ];

  return {
    title: `Đề kiểm tra ${kindLabel.replace(/^./, (ch) => ch.toLowerCase())} – Tiếng Việt lớp ${c.grade}`,
    subject: "Tiếng Việt", grade: c.grade, kindLabel, minutes: 35,
    reading: { title: passage.title, text: passage.text },
    readAloudPoints: 3,
    sections: [{
      title: "II. ĐỌC HIỂU VÀ KIẾN THỨC TIẾNG VIỆT",
      note: "Đọc bài văn trên rồi khoanh vào chữ đặt trước câu trả lời đúng hoặc làm theo yêu cầu.",
      label: "Câu", items,
    }],
    writing: { title: "B. KIỂM TRA VIẾT", prompt: pick(r, vr() < 0.35 ? [...new Set(scope.flatMap((k) => c.writing[k]))] : c.writing[kind]) + (nc ? ` ${NC_WRITING[c.grade]}` : ""), points: 10, minutes: 40 },
  };
}
