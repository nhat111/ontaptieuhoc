// Báo cáo học tập: đọc tiến độ trên máy (localStorage) và tổng hợp đúng theo lớp / môn.
import { expect, test } from "@playwright/test";
import { sgkLessons, sgkProgressKey, sgkReady } from "../lib/sgk";

const ready3 = sgkLessons(3).filter((x) => sgkReady(3, x.lesson));

test("chưa làm bài nào: hiện lời mời làm bài, không báo số liệu giả", async ({ page }) => {
  await page.goto("/bao-cao-hoc-tap");
  await expect(page.getByRole("heading", { name: "Báo cáo học tập của bé" })).toBeVisible();
  await expect(page.getByText(/chưa có bài nào được làm/)).toBeVisible();
});

test("có tiến độ: lớp có nhiều bài nhất được chọn, đếm xong / ôn lại / gợi ý đúng", async ({ page }) => {
  const [a, b, c] = ready3;
  const progress = {
    [sgkProgressKey(3, a.lesson.so)]: { best: 90, last: 90, attempts: 2 },
    [sgkProgressKey(3, b.lesson.so)]: { best: 40, last: 40, attempts: 1 },
  };
  await page.addInitScript((p) => localStorage.setItem("ontap_lesson_progress_v1", JSON.stringify(p)), progress);
  await page.goto("/bao-cao-hoc-tap");

  await expect(page.getByRole("tab", { name: "Lớp 3" })).toHaveAttribute("aria-selected", "true");
  const toan = page.locator("section", { has: page.getByRole("heading", { name: "Toán 3" }) });
  await expect(toan.getByText(`1/${ready3.length} bài xong`)).toBeVisible();
  await expect(toan.getByText(/Đang dở 1 · Chưa làm \d+ · Tổng 3 lượt/)).toBeVisible();
  // Bài đang dở là gợi ý làm tiếp; bài 40% nằm trong "Nên ôn lại".
  await expect(toan.getByText(`Nên làm tiếp: Bài ${b.lesson.so}.`)).toBeVisible();
  await expect(toan.getByText("40%", { exact: true })).toBeVisible();
  expect(c).toBeTruthy();

  await page.getByRole("tab", { name: "Lớp 1" }).click();
  await expect(page.getByRole("heading", { name: "Toán 1" })).toBeVisible();
  await expect(page.getByText("Chưa làm bài nào").first()).toBeVisible();
});
