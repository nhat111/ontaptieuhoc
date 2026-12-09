// Đề nhanh THCS: sai ở đây thì đề có câu chấm không ra, câu trùng, hoặc link đề mở ra đề khác.

import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreAnswer } from "../lib/quizData";
import {
  THCS_COUNT, cleanPool, parseThcsId, pickThcsQuestions, thcsExamCount, thcsExamId, thcsMinutes, usableQuestion, type PoolQuestion,
} from "../lib/thcsExam";

let n = 0;
const mcq = (lessonId: number, text = `Câu ${++n}`): PoolQuestion => ({
  id: ++n, lessonId, type: "mcq", question: text, options: ["A1", "B1", "C1", "D1"], correctAnswer: "B1",
});

test("khoá đề: lớp 6–9 + môn đúng lớp, khoá lạ bị từ chối", () => {
  assert.equal(thcsExamId(7, "Toán"), "thcs-7-toan");
  assert.equal(thcsExamId(8, "Khoa học tự nhiên"), "thcs-8-khoa-hoc-tu-nhien");
  assert.deepEqual(parseThcsId("thcs-7-toan"), { grade: 7, subject: "Toán" });
  assert.deepEqual(parseThcsId("thcs-9-lich-su-va-dia-li"), { grade: 9, subject: "Lịch sử và Địa lí" });
  for (const bad of ["thcs-5-toan", "thcs-7-mon-la", "toan-3-cuoi-hk1", "thcs-7-", undefined, null]) assert.equal(parseThcsId(bad), null);
});

test("câu chấm được: mcq phải có đáp án nằm trong lựa chọn, multi/numeric đọc đúng", () => {
  const base = { id: 1, question: "Q", options: ["a", "b"], correctAnswer: "a" };
  assert.ok(usableQuestion({ ...base, type: "mcq" }));
  assert.ok(!usableQuestion({ ...base, type: "mcq", correctAnswer: "z" }));
  assert.ok(!usableQuestion({ ...base, type: "mcq", options: ["a"] }));
  assert.ok(usableQuestion({ ...base, type: "multi", correctAnswer: JSON.stringify(["a", "b"]) }));
  assert.ok(!usableQuestion({ ...base, type: "multi", correctAnswer: JSON.stringify(["a", "z"]) }));
  assert.ok(!usableQuestion({ ...base, type: "multi", correctAnswer: "a" }));
  assert.ok(usableQuestion({ ...base, type: "numeric", options: [], correctAnswer: "3,5" }));
  assert.ok(!usableQuestion({ ...base, type: "numeric", options: [], correctAnswer: "ba" }));
  assert.ok(usableQuestion({ ...base, type: "short", options: [], correctAnswer: "Hà Nội" }));
  assert.ok(!usableQuestion({ ...base, type: "short", options: [], correctAnswer: " " }));
  assert.ok(!usableQuestion({ ...base, question: "  ", type: "short", correctAnswer: "x" }));
});

test("kho: bỏ câu hỏng và câu trùng nội dung (kể cả khác hoa thường / khoảng trắng)", () => {
  const a = mcq(1, "Số nguyên tố nhỏ nhất là?");
  const dup = { ...mcq(2, "  số nguyên tố  nhỏ nhất là? "), id: 99 };
  const bad = { ...mcq(2, "Câu hỏng"), correctAnswer: "không có" };
  assert.deepEqual(cleanPool([a, dup, bad]).map((q) => q.question), [a.question]);
});

test("cùng seed + cùng kho → cùng đề; khác seed → thường khác", () => {
  const pool = [1, 2, 3].flatMap((l) => Array.from({ length: 15 }, () => mcq(l)));
  const x = pickThcsQuestions(pool, "abc", THCS_COUNT);
  const y = pickThcsQuestions([...pool].reverse(), "abc", THCS_COUNT);
  assert.deepEqual(x, y);
  assert.notDeepEqual(x.map((q) => q.question), pickThcsQuestions(pool, "xyz", THCS_COUNT).map((q) => q.question));
});

test("đề đủ số câu, không trùng, đánh số 1..n, mỗi câu chấm đúng khi chọn đáp án đúng", () => {
  const pool = [1, 2].flatMap((l) => Array.from({ length: 30 }, () => mcq(l)));
  const qs = pickThcsQuestions(pool, "k1", THCS_COUNT);
  assert.equal(qs.length, THCS_COUNT);
  assert.deepEqual(qs.map((q) => q.id), Array.from({ length: THCS_COUNT }, (_, i) => i + 1));
  assert.equal(new Set(qs.map((q) => q.question)).size, THCS_COUNT);
  for (const q of qs) assert.ok(scoreAnswer(q, q.correctAnswer));
  assert.ok(!("lessonId" in qs[0]));
});

test("rải đều giữa các đề: đề ngắn không bị chiếm hết bởi đề dài", () => {
  const long = Array.from({ length: 100 }, () => mcq(1));
  const short = Array.from({ length: 5 }, () => mcq(2));
  const qs = pickThcsQuestions([...long, ...short], "s", 10);
  const fromShort = qs.filter((q) => short.some((s) => s.question === q.question)).length;
  assert.equal(fromShort, 5);
});

test("kho nhỏ hơn số câu tối đa thì lấy hết; số câu và thời gian", () => {
  const pool = Array.from({ length: 12 }, () => mcq(1));
  assert.equal(pickThcsQuestions(pool, "a", thcsExamCount(12)).length, 12);
  assert.equal(thcsExamCount(500), THCS_COUNT);
  assert.equal(thcsMinutes(20), 40);
  assert.equal(thcsMinutes(10), 20);
  assert.equal(thcsMinutes(3), 15);
});
