// Tạo đề nhanh mức Nâng cao: chọn mức, link có &muc=nc, đề mở lại đúng và làm đúng hết ra 10/10.
import { expect, test } from "@playwright/test";
import { getQuickExam } from "../lib/quickExam";
import { buildQuickExamRows } from "../lib/quickExam";

test("chọn Nâng cao ở /tao-de: tên đề, link làm bài có &muc=nc", async ({ page }) => {
  await page.goto(`/tao-de?lop=3&loai=giua-hk1&mon=${encodeURIComponent("Toán")}`);
  await expect(page.getByText("Đề kiểm tra giữa học kì I – Toán lớp 3", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Nâng cao/ }).click();
  await expect(page.getByText("Đề kiểm tra giữa học kì I – Toán lớp 3 (nâng cao)", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Tạo đề" }).click();
  await page.getByRole("link", { name: /Làm bài trên máy/ }).click();
  await expect(page).toHaveURL(/\/quiz\?de=toan-3-giua-hk1&seed=[a-z0-9]+&muc=nc$/);
  await expect(page.getByText(/nâng cao/).first()).toBeVisible();
});

test("đề Nâng cao mở lại đúng bộ câu và trả lời đúng hết thì 16/16", async ({ page }) => {
  const spec = getQuickExam(3, "Toán", "giua-hk1", "nang-cao")!;
  const rows = buildQuickExamRows(spec, "e2e");
  await page.goto("/quiz?de=toan-3-giua-hk1&seed=e2e&muc=nc");
  await page.getByRole("button", { name: /Bắt đầu làm bài/ }).click();
  for (const [i, r] of rows.entries()) {
    const card = page.locator(`#question-${i}`);
    if (r.type === "mcq") {
      const text = r.correct_answer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      await card.getByRole("radio", { name: new RegExp(`^[A-F] ${text}$`) }).click();
    } else {
      await card.getByRole("textbox").fill(r.correct_answer.split("|")[0]);
    }
  }
  const btn = page.getByRole("button", { name: "Nộp bài" });
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  await expect(page).toHaveURL(/\/result$/);
  await expect(page.getByText(`${rows.length}/${rows.length}`, { exact: true })).toBeVisible();
});
