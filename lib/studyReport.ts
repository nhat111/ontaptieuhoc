// Báo cáo học tập của bé: gộp tiến độ từng bài trên máy (lib/lessonProgress.ts) theo sách,
// chủ đề — để phụ huynh nhìn một chỗ thấy bé đã học đến đâu, bài nào nên làm tiếp, bài nào
// cần ôn lại. Hàm thuần, không đọc localStorage hay generator (trang truyền dữ liệu thuần vào).

import { DONE_PERCENT, lessonState, type LessonProgressMap } from "./lessonProgress";

/** Dưới mức này (đã làm mà chưa xong) thì xếp vào "cần ôn lại". */
export const WEAK_PERCENT = 60;

export type ReportLesson = { so: number; label: string; ten: string; href: string; progressKey: string };
export type ReportTopic = { so: number; ten: string; lessons: ReportLesson[] };
/** Một cuốn sách; chỉ chứa các bài làm được trên máy. */
export type ReportBook = {
  grade: number;
  subject: string;
  /** Tên chủ đề/chủ điểm cho nhãn hiển thị. */
  topicLabel: string;
  href: string;
  topics: ReportTopic[];
};

export type TopicSummary = { so: number; ten: string; total: number; done: number; started: number };
export type LessonRef = ReportLesson & { best: number; topicSo: number };
export type BookSummary = {
  grade: number;
  subject: string;
  topicLabel: string;
  href: string;
  total: number;
  done: number;
  /** Đã làm nhưng chưa tới mức xong. */
  doing: number;
  /** Chưa làm lần nào. */
  untouched: number;
  attempts: number;
  /** Điểm tốt nhất trung bình của các bài đã làm (0–100), null nếu chưa làm bài nào. */
  avgBest: number | null;
  topics: TopicSummary[];
  /** Bài nên làm tiếp: bài đang dở gần nhất trong sách, không có thì bài chưa làm đầu tiên. */
  next: LessonRef | null;
  /** Bài đã làm mà điểm tốt nhất còn thấp, thấp nhất lên trước. */
  weak: LessonRef[];
};

export function summarizeBook(book: ReportBook, progress: LessonProgressMap): BookSummary {
  let total = 0, done = 0, doing = 0, attempts = 0, bestSum = 0, tried = 0;
  const topics: TopicSummary[] = [];
  const weak: LessonRef[] = [];
  let firstDoing: LessonRef | null = null;
  let firstNew: LessonRef | null = null;

  for (const t of book.topics) {
    let tDone = 0, tStarted = 0;
    for (const l of t.lessons) {
      const rec = progress[l.progressKey];
      const state = lessonState(rec);
      total++;
      const ref: LessonRef = { ...l, best: rec?.best ?? 0, topicSo: t.so };
      if (state === "done") { done++; tDone++; }
      if (state === "doing") {
        doing++;
        if (!firstDoing) firstDoing = ref;
        if (ref.best < WEAK_PERCENT) weak.push(ref);
      }
      if (state === "new" && !firstNew) firstNew = ref;
      if (rec && rec.attempts > 0) {
        tStarted++; tried++; attempts += rec.attempts; bestSum += rec.best;
      }
    }
    topics.push({ so: t.so, ten: t.ten, total: t.lessons.length, done: tDone, started: tStarted });
  }
  weak.sort((a, b) => a.best - b.best || a.so - b.so);

  return {
    grade: book.grade, subject: book.subject, topicLabel: book.topicLabel, href: book.href,
    total, done, doing, untouched: total - done - doing, attempts,
    avgBest: tried > 0 ? Math.round(bestSum / tried) : null,
    topics, next: firstDoing ?? firstNew, weak: weak.slice(0, 5),
  };
}

/** Đọc điểm thành lời cho phụ huynh, cùng các mức với trang kết quả (Giỏi ≥ 80). */
export function levelLabel(avgBest: number | null): string {
  if (avgBest === null) return "Chưa làm bài nào";
  if (avgBest >= DONE_PERCENT) return "Giỏi";
  if (avgBest >= WEAK_PERCENT) return "Khá";
  return "Cần cố gắng thêm";
}

/** Lớp có nhiều bài đã làm nhất (bằng nhau → lớp nhỏ hơn); không có hoạt động → null. */
export function busiestGrade(summaries: BookSummary[]): number | null {
  const byGrade = new Map<number, number>();
  for (const s of summaries) byGrade.set(s.grade, (byGrade.get(s.grade) ?? 0) + s.done + s.doing);
  let best: number | null = null;
  for (const [g, n] of [...byGrade].sort((a, b) => a[0] - b[0])) {
    if (n > 0 && (best === null || n > (byGrade.get(best) ?? 0))) best = g;
  }
  return best;
}
