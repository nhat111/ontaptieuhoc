// Báo cáo học tập: đếm sai ở đây thì phụ huynh thấy tiến độ không đúng thực tế.

import { test } from "node:test";
import assert from "node:assert/strict";
import { busiestGrade, levelLabel, summarizeBook, type ReportBook } from "../lib/studyReport";

const lesson = (so: number) => ({ so, label: `Bài ${so}`, ten: `T${so}`, href: `/b/${so}`, progressKey: `k-${so}` });
const book: ReportBook = {
  grade: 3, subject: "Toán", topicLabel: "Chủ đề", href: "/lop/3/toan",
  topics: [
    { so: 1, ten: "A", lessons: [lesson(1), lesson(2), lesson(3)] },
    { so: 2, ten: "B", lessons: [lesson(4), lesson(5)] },
  ],
};
const rec = (best: number, attempts = 1) => ({ best, last: best, attempts });

test("sách chưa làm: tất cả chưa làm, gợi ý bài đầu tiên, không có điểm trung bình", () => {
  const s = summarizeBook(book, {});
  assert.deepEqual([s.total, s.done, s.doing, s.untouched, s.attempts, s.avgBest], [5, 0, 0, 5, 0, null]);
  assert.equal(s.next?.so, 1);
  assert.equal(s.weak.length, 0);
});

test("đếm xong / đang dở / chưa làm đúng ngưỡng 80", () => {
  const s = summarizeBook(book, { "k-1": rec(80), "k-2": rec(79, 3), "k-4": rec(100, 2) });
  assert.deepEqual([s.done, s.doing, s.untouched, s.attempts], [2, 1, 2, 6]);
  assert.equal(s.avgBest, Math.round((80 + 79 + 100) / 3));
  assert.deepEqual(s.topics.map((t) => [t.done, t.started]), [[1, 2], [1, 1]]);
});

test("gợi ý ưu tiên bài đang dở, rồi mới tới bài chưa làm", () => {
  const s = summarizeBook(book, { "k-1": rec(90), "k-3": rec(70) });
  assert.equal(s.next?.so, 3);
  const t = summarizeBook(book, { "k-1": rec(90), "k-2": rec(95), "k-3": rec(85) });
  assert.equal(t.next?.so, 4);
});

test("xong hết thì không còn gợi ý", () => {
  const all = Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`k-${n}`, rec(100)]));
  assert.equal(summarizeBook(book, all).next, null);
});

test("cần ôn lại: chỉ bài đã làm dưới 60, thấp nhất lên trước; bài xong không vào", () => {
  const s = summarizeBook(book, { "k-1": rec(50), "k-2": rec(20), "k-3": rec(60), "k-4": rec(90) });
  assert.deepEqual(s.weak.map((w) => w.so), [2, 1]);
});

test("bản ghi 0 lần làm coi như chưa làm", () => {
  const s = summarizeBook(book, { "k-1": rec(0, 0) });
  assert.equal(s.untouched, 5);
  assert.equal(s.avgBest, null);
});

test("nhãn mức và lớp học nhiều nhất", () => {
  assert.equal(levelLabel(null), "Chưa làm bài nào");
  assert.equal(levelLabel(80), "Giỏi");
  assert.equal(levelLabel(60), "Khá");
  assert.equal(levelLabel(59), "Cần cố gắng thêm");
  const a = summarizeBook(book, { "k-1": rec(90) });
  const b = { ...summarizeBook(book, { "k-1": rec(90), "k-2": rec(50) }), grade: 4 };
  assert.equal(busiestGrade([a, b]), 4);
  assert.equal(busiestGrade([summarizeBook(book, {})]), null);
});
