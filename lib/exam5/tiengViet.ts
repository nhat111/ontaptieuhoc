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

export const TV_CONTENT: Record<number, TvContent> = { 3: TV3, 4: TV4, 5: TV5 };

function mcqRow(m: TvMcq, r: Rng): GenQuestionRow {
  return {
    content: m.q, type: "mcq", options: shuffle(r, m.options), correct_answer: m.answer,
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
  const passage = pick(r, passagesFor(c, kind));
  const [t8, t9] = c.ltvcByKind[kind];
  const q = (m: TvMcq, points: number): PaperQuestion => ({ row: mcqRow(m, r), points });

  // Đề Cơ bản giữ nguyên thứ tự dùng số ngẫu nhiên như trước (link đã chia sẻ không đổi).
  // Nâng cao: bỏ hai câu nhớ lại đầu bài (câu hỏi đọc hiểu xếp từ dễ đến khó), thêm một câu luyện từ và
  // câu thứ ba rút từ cả hai chủ đề của kì — đọc hiểu 2 điểm + luyện từ và câu 4 điểm + câu mở 1 điểm.
  const used = new Set([passage.ltvc.q]);
  const bankNc = (topic: string) => {
    const m = pick(r, c.ltvcBank[topic].filter((x) => !used.has(x.q)));
    used.add(m.q);
    return m;
  };
  const head: PaperQuestion[] = nc
    ? [...passage.questions.slice(2).map((m) => q(m, 0.5)), q(passage.ltvc, 1), q(bankNc(t8), 1), q(bankNc(t9), 1), q(bankNc(pick(r, [t8, t9])), 1)]
    : [
      ...passage.questions.map((m) => q(m, 0.5)),
      q(passage.ltvc, 1),
      q(pick(r, c.ltvcBank[t8].filter((m) => m.q !== passage.ltvc.q)), 1),
      q(pick(r, c.ltvcBank[t9].filter((m) => m.q !== passage.ltvc.q)), 1),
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
    writing: { title: "B. KIỂM TRA VIẾT", prompt: pick(r, c.writing[kind]) + (nc ? ` ${NC_WRITING[c.grade]}` : ""), points: 10, minutes: 40 },
  };
}
