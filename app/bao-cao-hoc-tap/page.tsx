import type { Metadata } from "next";
import Header from "@/components/Header";
import StudyReport from "@/components/report/StudyReport";
import { SGK_BOOKS, TV_BOOKS, baiLabel, sgkHref, sgkProgressKey, sgkReady } from "@/lib/sgk";
import type { ReportBook } from "@/lib/studyReport";

// Báo cáo lấy từ tiến độ trên máy của bé — không có gì để máy tìm kiếm lập chỉ mục.
export const metadata: Metadata = { title: "Báo cáo học tập của bé", robots: { index: false, follow: true } };

/** Dữ liệu thuần (không kèm generator) cho phần client: chỉ các bài làm được trên máy. */
function reportBooks(): ReportBook[] {
  return [...SGK_BOOKS, ...TV_BOOKS]
    .map((b) => ({
      grade: b.grade, subject: b.subject, topicLabel: b.topicLabel ?? "Chủ đề", href: sgkHref(b.grade, b.slug),
      topics: b.topics.map((t) => ({
        so: t.so, ten: t.ten,
        lessons: t.bai.filter((l) => sgkReady(b.grade, l, b.slug)).map((l) => ({
          so: l.so, label: baiLabel(l), ten: l.ten, href: sgkHref(b.grade, b.slug, l.so), progressKey: sgkProgressKey(b.grade, l.so, b.slug),
        })),
      })).filter((t) => t.lessons.length > 0),
    }))
    .sort((a, b) => a.grade - b.grade || (a.subject === "Toán" ? -1 : 1));
}

export default function StudyReportPage() {
  return (
    <div className="min-h-screen bg-slate-50 print:bg-white">
      <div className="print:hidden"><Header /></div>
      <StudyReport books={reportBooks()} />
    </div>
  );
}
