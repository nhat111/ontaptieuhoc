"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { ArrowRight, CheckCircle2, Printer, RotateCcw, Sparkles } from "lucide-react";
import { gradeTheme } from "@/lib/gradeTheme";
import { getProgress, getServerProgress, subscribeProgress } from "@/lib/lessonProgress";
import { busiestGrade, levelLabel, summarizeBook, type ReportBook } from "@/lib/studyReport";

// Báo cáo học tập của bé: đọc tiến độ trên máy này (không đăng nhập, không gửi đi đâu).
// Server render ra rỗng (getServerProgress) nên không lệch hydration.

export default function StudyReport({ books }: { books: ReportBook[] }) {
  const progress = useSyncExternalStore(subscribeProgress, getProgress, getServerProgress);
  const summaries = useMemo(() => books.map((b) => summarizeBook(b, progress)), [books, progress]);
  const grades = useMemo(() => [...new Set(books.map((b) => b.grade))].sort((a, b) => a - b), [books]);
  const [picked, setPicked] = useState<number | null>(null);
  const grade = picked ?? busiestGrade(summaries) ?? grades[0];
  const theme = gradeTheme(grade);
  const shown = summaries.filter((s) => s.grade === grade);
  const started = summaries.some((s) => s.done + s.doing > 0);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Báo cáo học tập của bé</h1>
          <p className="mt-2 leading-relaxed text-slate-600">
            Tổng hợp các bài <b>Toán</b> và <b>Tiếng Việt theo từng bài</b> con đã làm trên máy này. Bài tính là <b>xong</b> khi con được từ 80% trở lên.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 shadow-soft hover:border-primary-300 print:hidden"
        >
          <Printer className="h-4 w-4" aria-hidden /> In báo cáo
        </button>
      </div>

      <div role="tablist" aria-label="Chọn lớp" className="mb-5 flex flex-wrap gap-2 print:hidden">
        {grades.map((g) => {
          const t = gradeTheme(g);
          const on = g === grade;
          return (
            <button
              key={g}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setPicked(g)}
              className={`min-h-10 rounded-xl border px-4 text-sm font-bold ${on ? `${t.soft} ${t.border} ${t.text}` : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}
            >
              Lớp {g}
            </button>
          );
        })}
      </div>
      <h2 className="mb-3 hidden text-xl font-extrabold text-slate-900 print:block">Lớp {grade}</h2>

      {!started && (
        <p className="mb-5 rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-sm leading-relaxed text-slate-600">
          Máy này chưa có bài nào được làm. Con làm bài ở trang <Link href="/lop/1/toan" className="font-bold text-primary-700 hover:underline">Toán theo từng bài</Link> hoặc
          {" "}<Link href="/nhiem-vu" className="font-bold text-primary-700 hover:underline">Nhiệm vụ mỗi ngày</Link>, báo cáo sẽ tự cập nhật.
          Tiến độ chỉ lưu trên thiết bị này, đổi máy hoặc xoá dữ liệu trình duyệt thì mất.
        </p>
      )}

      <div className="space-y-5">
        {shown.map((s) => (
          <section key={s.subject} className="break-inside-avoid rounded-3xl border border-slate-200 bg-white p-5 shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-extrabold text-slate-900">{s.subject} {s.grade}</h3>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${theme.soft} ${theme.text}`}>
                {levelLabel(s.avgBest)}{s.avgBest !== null && ` · TB ${s.avgBest}%`}
              </span>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-success-500" style={{ width: `${s.total ? (s.done / s.total) * 100 : 0}%` }} />
              </div>
              <span className="text-sm font-bold tabular-nums text-slate-700">{s.done}/{s.total} bài xong</span>
            </div>
            <p className="mt-2 text-sm text-slate-500">
              Đang dở {s.doing} · Chưa làm {s.untouched} · Tổng {s.attempts} lượt làm bài
            </p>

            {s.next && (
              <Link href={s.next.href} className="mt-4 flex items-center gap-3 rounded-2xl bg-primary-50 p-3.5 hover:bg-primary-100/70 print:hidden">
                <Sparkles className="h-5 w-5 flex-shrink-0 text-primary-600" aria-hidden />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-extrabold text-slate-900">Nên làm tiếp: {s.next.label}. {s.next.ten}</span>
                  <span className="block text-slate-500">{s.next.best > 0 ? `Điểm tốt nhất hiện ${s.next.best}%` : "Bài tiếp theo chưa làm"}</span>
                </span>
                <ArrowRight className="h-4 w-4 flex-shrink-0 text-primary-600" aria-hidden />
              </Link>
            )}

            {s.weak.length > 0 && (
              <div className="mt-4">
                <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-coral-700">
                  <RotateCcw className="h-4 w-4" aria-hidden /> Nên ôn lại
                </h4>
                <ul className="mt-1.5 divide-y divide-slate-100">
                  {s.weak.map((w) => (
                    <li key={w.so}>
                      <Link href={w.href} className="flex items-center gap-3 py-2 text-sm hover:text-primary-700">
                        <span className="min-w-0 flex-1 font-semibold text-slate-800">{w.label}. {w.ten}</span>
                        <span className="font-bold tabular-nums text-coral-600">{w.best}%</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <details className="mt-4" open={false}>
              <summary className="cursor-pointer text-sm font-bold text-slate-600 print:hidden">Xem theo {s.topicLabel.toLowerCase()}</summary>
              <ul className="mt-2 space-y-2 print:block">
                {s.topics.map((t) => (
                  <li key={t.so} className="flex items-center gap-3 text-sm">
                    <span className="min-w-0 flex-1 truncate text-slate-700">{t.so}. {t.ten}</span>
                    <div className="h-2 w-24 flex-shrink-0 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-success-500" style={{ width: `${(t.done / t.total) * 100}%` }} />
                    </div>
                    <span className="inline-flex w-14 flex-shrink-0 items-center justify-end gap-1 text-xs font-semibold tabular-nums text-slate-500">
                      {t.done === t.total && <CheckCircle2 className="h-3.5 w-3.5 text-success-600" aria-hidden />}
                      {t.done}/{t.total}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          </section>
        ))}
      </div>
      <p className="mt-6 text-xs leading-relaxed text-slate-400">
        Số liệu chỉ lấy từ trình duyệt này; không gửi lên máy chủ. Các bài trong kho đề, trò chơi và phiếu in không nằm trong báo cáo.
      </p>
    </main>
  );
}
