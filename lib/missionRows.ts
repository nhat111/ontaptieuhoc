// lib/missionRows.ts — phía server: danh sách bài và câu hỏi của nhiệm vụ mỗi ngày (lib/mission.ts).
// Tách riêng vì kéo theo bộ sinh câu (nặng), trang /nhiem-vu phía trình duyệt không cần.

import { buildWorksheetQuestions, type GenQuestionRow } from "./mathGen";
import { MISSION_SIZE, type MissionBai, type MissionSubject } from "./mission";
import { baiLabel, sgkLessons, sgkProgressKey, sgkReady, sgkSpecs } from "./sgk";

/** Các bài theo sách của lớp làm được trên máy, theo thứ tự sách. Lớp chưa có sách môn đó → []. */
export function missionBaiList(grade: number, subject: MissionSubject = "toan"): MissionBai[] {
  return sgkLessons(grade, subject)
    .filter(({ lesson }) => sgkReady(grade, lesson, subject))
    .map(({ lesson }) => ({ so: lesson.so, label: baiLabel(lesson), ten: lesson.ten, key: sgkProgressKey(grade, lesson.so, subject) }));
}

/** Câu bài chính / câu ôn: bài đang học chiếm phần lớn, phần còn lại ôn hai bài liền trước. */
const MAIN = 3;

/**
 * 5 câu của nhiệm vụ ngày `day`, bài chính `so`. Cùng lớp + bài + ngày → cùng bộ câu,
 * nên link thách bạn mở lại đúng nhiệm vụ đó. Trả về null nếu bài không có / chưa làm được.
 */
export function buildMissionRows(
  grade: number, so: number, day: string, subject: MissionSubject = "toan",
): { rows: GenQuestionRow[]; bai: MissionBai; review: MissionBai[] } | null {
  const list = missionBaiList(grade, subject);
  const i = list.findIndex((b) => b.so === so);
  if (i < 0) return null;
  const lessons = new Map(sgkLessons(grade, subject).map(({ lesson }) => [lesson.so, lesson]));
  const specsOf = (b: MissionBai) => sgkSpecs(grade, lessons.get(b.so)!, subject);
  const review = list.slice(Math.max(0, i - 2), i);

  // Seed Toán giữ nguyên như trước khi có môn Tiếng Việt: link nhiệm vụ đã chia sẻ không đổi.
  const seed = subject === "toan" ? `nv|${grade}|${so}|${day}` : `nv|${subject}|${grade}|${so}|${day}`;
  if (!review.length) return { rows: buildWorksheetQuestions(specsOf(list[i]), MISSION_SIZE, seed), bai: list[i], review };

  const reviewSpecs = review.flatMap(specsOf).filter((s, k, all) => all.findIndex((x) => x.id === s.id) === k);
  const same = (a: GenQuestionRow, b: GenQuestionRow) => a.content === b.content && a.options.join() === b.options.join();
  const main = buildWorksheetQuestions(specsOf(list[i]), MAIN, `${seed}|bai`);
  const rows = [...main, ...buildWorksheetQuestions(reviewSpecs, MISSION_SIZE - MAIN + 2, `${seed}|on`)
    .filter((r) => !main.some((m) => same(m, r)))
    .slice(0, MISSION_SIZE - MAIN)];
  // Bài đầu sách (Tiếng Việt lớp 1: mới vài âm) có thể ra ít câu khác nhau hơn: bù từ cả bài đang học
  // lẫn bài ôn. Chỉ chạy khi thiếu, nên bộ câu Toán đã có (luôn đủ) không đổi.
  if (rows.length < MISSION_SIZE) {
    for (const r of buildWorksheetQuestions([...specsOf(list[i]), ...reviewSpecs], MISSION_SIZE * 3, `${seed}|bu`)) {
      if (rows.length >= MISSION_SIZE) break;
      if (!rows.some((m) => same(m, r))) rows.push(r);
    }
  }
  return { rows, bai: list[i], review };
}
