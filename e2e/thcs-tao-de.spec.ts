// Tạo đề nhanh THCS: đề rút từ kho đề đã nhập. E2E chạy với Supabase giả (kho rỗng),
// nên chỉ kiểm giao diện khi chưa đủ câu và việc /quiz không vỡ với đề THCS thiếu kho.
import { expect, test } from "@playwright/test";

test("lớp 7: không có bước chọn loại đề, môn chưa đủ câu báo rõ và chỉ sang các đề có sẵn", async ({ page }) => {
  await page.goto("/tao-de?lop=7");
  await expect(page.getByRole("heading", { name: "Chọn loại đề" })).toHaveCount(0);
  await expect(page.getByText(/chưa có đề tạo tự động/)).toBeVisible();
  await expect(page.getByText(/chưa đủ 10 câu/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Xem đề Toán lớp 7/ })).toHaveAttribute("href", /view=exam/);
  // Lớp tiểu học vẫn còn bước chọn loại đề.
  await page.getByRole("button", { name: "Lớp 3", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Chọn loại đề" })).toBeVisible();
});

test("/quiz?de=thcs-… khi kho chưa đủ câu: thông báo, không lỗi", async ({ page }) => {
  await page.goto("/quiz?de=thcs-7-toan&seed=abc");
  await expect(page.getByText("Chưa đủ câu hỏi để tạo đề Toán lớp 7")).toBeVisible();
  await expect(page.getByRole("link", { name: /Xem đề Toán lớp 7/ })).toBeVisible();
});
