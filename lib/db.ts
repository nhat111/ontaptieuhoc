import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { getSupabaseServer } from './supabase/server'
import type { Question as QuizQuestion, LessonMeta, QType } from './quizData'

// ---- Database row types ----

export type SubjectRow = {
  id: number
  name: string
  grade: number
  order_index: number
}

export type Subject = SubjectRow

export type Chapter = {
  id: number
  title: string
  subject_id: number
  order_index: number
}

export type Lesson = {
  id: number
  title: string
  index_label: string
  chapter_id: number
  status: 'completed' | 'active' | 'locked'
  order_index: number
}

export type Question = {
  id: number
  content: string
  options: string[]
  correct_answer: string
  explanation: string | null
}

// ---- Component types (used by server-side pages) ----

type ComponentLesson = {
  id: number
  index: string
  title: string
  questionCount: number
  status: 'completed' | 'active' | 'locked'
}

type ComponentChapter = {
  id: number
  title: string
  questionCount: number
  lessons: ComponentLesson[]
}

// ---- Leaderboard ----

export type LeaderboardEntry = {
  rank: number
  name: string
  /** Tổng điểm: mỗi bài lấy lần làm tốt nhất, quy ra thang 100, rồi cộng lại. */
  points: number
  avgScore: number
  lessonCount: number
}

/**
 * "ngotannhat1101@gmail.com" → "ngo***01". Giữ 2 ký tự cuối để hai người cùng
 * đầu email (trước đây cùng hiện "ngo***") còn phân biệt được, mà vẫn không lộ
 * địa chỉ.
 */
function maskEmail(email: string): string {
  const local = email.split('@')[0] || 'user'
  if (local.length <= 3) return local[0] + '**'
  if (local.length <= 6) return local.slice(0, 2) + '***'
  return local.slice(0, 3) + '***' + local.slice(-2)
}

/** Supabase trả tối đa 1000 dòng mỗi lần; đọc hết theo từng trang. */
async function fetchAllResults(sb: ReturnType<typeof getSupabaseServer>, lessonIds: number[]) {
  const rows: { user_id: string; lesson_id: number; score: number; total: number }[] = []
  const PAGE = 1000
  // Chia nhỏ danh sách bài để URL của .in() không quá dài.
  for (let i = 0; i < lessonIds.length; i += 200) {
    const chunk = lessonIds.slice(i, i + 200)
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await sb
        .from('quiz_results')
        .select('user_id, lesson_id, score, total')
        .in('lesson_id', chunk)
        .not('user_id', 'is', null)
        .order('id')
        .range(from, from + PAGE - 1)
      if (error) throw error
      rows.push(...((data ?? []) as typeof rows))
      if (!data || data.length < PAGE) break
    }
  }
  return rows
}

/**
 * Bảng xếp hạng một lớp.
 *
 * Xếp theo TỔNG điểm (mỗi bài tối đa 100, lấy lần làm tốt nhất), không theo
 * điểm trung bình: xếp theo trung bình thì làm đúng 1 bài may mắn là đứng đầu,
 * còn bé chăm làm nhiều bài lại tụt xuống — ngược với điều bảng xếp hạng nên
 * khuyến khích. Làm lại một bài không cộng thêm điểm, chỉ nâng điểm bài đó.
 */
export async function getLeaderboardByGrade(grade: number): Promise<LeaderboardEntry[]> {
  try {
    return await cachedLeaderboard(grade)
  } catch (e) {
    console.error('[getLeaderboardByGrade]', e)
    return []
  }
}

/**
 * Cache 5 phút, dùng chung mọi lượt xem: tính bảng xếp hạng phải đọc HẾT
 * quiz_results của lớp rồi tra email từng người — mỗi lượt là vài vòng tới
 * Supabase, trước đây lặp lại ở mỗi lần mở /lop/[grade]. Lỗi được ném ra
 * (không trả []) để unstable_cache không giữ một bảng rỗng suốt 5 phút.
 */
const cachedLeaderboard = unstable_cache(computeLeaderboard, ['leaderboard-by-grade'], {
  revalidate: 300,
})

async function computeLeaderboard(grade: number): Promise<LeaderboardEntry[]> {
  const sb = getSupabaseServer()

  const { data: lessons, error: lessonErr } = await sb
    .from('lessons')
    .select('id, chapters!inner(subjects!inner(grade))')
    .eq('chapters.subjects.grade', grade)
  if (lessonErr) throw lessonErr
  if (!lessons?.length) return []

  const results = await fetchAllResults(sb, lessons.map((l: any) => l.id))
  if (!results.length) return []

  // Điểm tốt nhất (thang 100) của mỗi (người, bài)
  const userBest = new Map<string, Map<number, number>>()
  for (const r of results) {
    if (!r.user_id || !(r.total > 0)) continue
    const pct = Math.min(100, Math.max(0, (r.score / r.total) * 100))
    if (!userBest.has(r.user_id)) userBest.set(r.user_id, new Map())
    const lm = userBest.get(r.user_id)!
    if (!lm.has(r.lesson_id) || pct > lm.get(r.lesson_id)!) lm.set(r.lesson_id, pct)
  }

  const stats = [...userBest.entries()]
    .map(([userId, lm]) => {
      const scores = [...lm.values()]
      const sum = scores.reduce((a, b) => a + b, 0)
      return { userId, lessonCount: scores.length, points: Math.round(sum), avgScore: Math.round(sum / scores.length) }
    })
    .sort((a, b) => b.points - a.points || b.avgScore - a.avgScore || b.lessonCount - a.lessonCount)
    .slice(0, 10)

  // Chỉ tra email của ≤10 người trong bảng, thay vì listUsers (chỉ lấy được
  // 1000 người đầu, quá số đó thì tên hiện "user").
  const emails = await Promise.all(
    stats.map(async (s) => {
      const { data } = await sb.auth.admin.getUserById(s.userId)
      return data?.user?.email ?? ''
    })
  )

  return stats.map((s, i) => ({
    rank: i + 1,
    name: maskEmail(emails[i] || 'user'),
    points: s.points,
    avgScore: s.avgScore,
    lessonCount: s.lessonCount,
  }))
}

// ---- Subjects ----
//
// The subject catalogue lives in `lib/subjects.ts`, not in the DB — see that
// file. The `subjects` table is still the FK target for `chapters.subject_id`,
// so it is resolved by the (grade, name) pair rather than by a hard-coded id
// (ids are SERIAL and differ between databases).

/**
 * Id of the `subjects` row for a (grade, name) pair, creating it when missing
 * so a subject added to `lib/subjects.ts` works without a manual SQL insert.
 * Write paths only — reads filter through an embedded join instead.
 */
export async function ensureSubjectId(grade: number, name: string): Promise<number | null> {
  return (await ensureSubjectIdResult(grade, name)).id
}

/**
 * Bản có kèm lý do thất bại. Nuốt lỗi rồi trả null khiến người dùng chỉ thấy
 * "không tạo được" mà không biết vì sao — write path cần nói rõ nguyên nhân.
 */
export async function ensureSubjectIdResult(
  grade: number,
  name: string
): Promise<{ id: number | null; error?: string }> {
  try {
    const sb = getSupabaseServer()

    const { data: existing, error: selErr } = await sb
      .from('subjects')
      .select('id')
      .eq('grade', grade)
      .eq('name', name)
      .limit(1)
      .maybeSingle()
    if (selErr) {
      console.error('[ensureSubjectId] select', selErr)
      return { id: null, error: `Không đọc được bảng subjects: ${selErr.message}` }
    }
    if (existing) return { id: existing.id }

    const { data: created, error } = await sb
      .from('subjects')
      .insert({ name, grade, order_index: 0 })
      .select('id')
      .single()
    if (error) {
      console.error('[ensureSubjectId] insert', error)
      return { id: null, error: describeWriteError('subjects', error) }
    }
    if (!created?.id) {
      return { id: null, error: 'Insert vào bảng "subjects" không trả về id nào.' }
    }
    return { id: created.id }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('[ensureSubjectId]', msg)
    return { id: null, error: msg }
  }
}

/**
 * Đổi lỗi Postgres thành câu tiếng Việt kèm cách sửa.
 *
 * `23505` trên khoá chính là bẫy hay gặp nhất ở DB này: `schema.sql` seed dữ
 * liệu bằng id cố định nên SERIAL bị tụt lại, insert sau đó đụng id đã tồn tại.
 */
function describeWriteError(table: string, error: { code?: string; message: string }): string {
  if (error.code === '23505' && /_pkey/.test(error.message)) {
    return (
      `Bảng "${table}" bị lệch bộ đếm id (SERIAL) nên insert trùng khoá chính. ` +
      `Chạy trong Supabase SQL editor: ` +
      `SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 1));`
    )
  }
  if (error.code === '42P01') return `Chưa có bảng "${table}" trong DB — chạy schema.sql trước.`
  if (error.code === '42703') return `Bảng "${table}" thiếu cột mà app cần: ${error.message}`
  return `Ghi vào "${table}" thất bại: ${error.message}`
}

/**
 * Chương mặc định của một môn, tạo nếu chưa có.
 *
 * `lessons.chapter_id` là NOT NULL, và `/lop/[grade]` nhóm bài theo chương nên
 * bài không thuộc chương nào sẽ không bao giờ hiện lên web. Vì vậy khi người
 * dùng không chọn chương, ta gom vào một chương mặc định thay vì nới ràng buộc
 * — bài vẫn hiển thị bình thường và có thể đổi tên chương sau.
 */
export async function ensureDefaultChapterId(
  grade: number,
  subjectName: string,
  lessonType: 'lesson' | 'exam' = 'lesson'
): Promise<number | null> {
  return (await ensureDefaultChapterIdResult(grade, subjectName, lessonType)).id
}

/** Bản có kèm lý do thất bại — xem ensureSubjectIdResult. */
export async function ensureDefaultChapterIdResult(
  grade: number,
  subjectName: string,
  lessonType: 'lesson' | 'exam' = 'lesson'
): Promise<{ id: number | null; error?: string }> {
  const title = lessonType === 'exam' ? 'Đề kiểm tra' : 'Chưa phân chương'

  try {
    const subject = await ensureSubjectIdResult(grade, subjectName)
    if (!subject.id) {
      return { id: null, error: subject.error ?? `Không tạo được môn "${subjectName}" lớp ${grade}.` }
    }

    const sb = getSupabaseServer()
    const { data: existing, error: selErr } = await sb
      .from('chapters')
      .select('id')
      .eq('subject_id', subject.id)
      .eq('title', title)
      .limit(1)
      .maybeSingle()
    if (selErr) {
      console.error('[ensureDefaultChapterId] select', selErr)
      return { id: null, error: `Không đọc được bảng chapters: ${selErr.message}` }
    }
    if (existing) return { id: existing.id }

    const { data: created, error } = await sb
      .from('chapters')
      .insert({ title, subject_id: subject.id, order_index: 999 })
      .select('id')
      .single()
    if (error) {
      console.error('[ensureDefaultChapterId] insert', error)
      return { id: null, error: describeWriteError('chapters', error) }
    }
    if (!created?.id) {
      return { id: null, error: 'Insert vào bảng "chapters" không trả về id nào.' }
    }
    return { id: created.id }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('[ensureDefaultChapterId]', msg)
    return { id: null, error: msg }
  }
}

// ---- Chapters (server-side, returns rich component types for server pages) ----

export async function getChaptersWithLessons(
  grade: number,
  subjectName: string,
  lessonType: 'lesson' | 'exam' = 'lesson'
): Promise<ComponentChapter[]> {
  try {
    const sb = getSupabaseServer()

    // One round trip: `subjects!inner` makes the subject filters restrict the
    // chapters, and the lessons are embedded. Filters/order on `lessons` only
    // narrow the embedded rows, never the chapters (empty ones are dropped below).
    let query = sb
      .from('chapters')
      .select(
        'id, title, order_index, subjects!inner(grade, name), lessons(id, title, index_label, status, order_index, type, questions(count))'
      )
      .eq('subjects.grade', grade)
      .eq('subjects.name', subjectName)
      .order('order_index')
      .order('order_index', { referencedTable: 'lessons' })

    if (lessonType === 'exam') {
      query = query.eq('lessons.type', 'exam') as typeof query
    } else {
      query = query.or('type.eq.lesson,type.is.null', { referencedTable: 'lessons' }) as typeof query
    }

    const { data: chapters } = await query
    if (!chapters?.length) return []

    return chapters
      .map((ch: any) => {
        const chLessons: ComponentLesson[] = ((ch.lessons ?? []) as any[])
          .map((l: any) => ({
            id: l.id,
            index: l.index_label,
            title: l.title,
            questionCount: l.questions?.[0]?.count ?? 0,
            status: l.status as ComponentLesson['status'],
          }))
        return {
          id: ch.id,
          title: ch.title,
          questionCount: chLessons.reduce((s, l) => s + l.questionCount, 0),
          lessons: chLessons,
        }
      })
      .filter((ch: ComponentChapter) => ch.lessons.length > 0)
  } catch {
    return []
  }
}

// ---- Server-side quiz functions (for server components) ----

/** Một dòng `questions` của DB → câu hỏi của trang quiz (đọc `explanation` JSON: ảnh, lời giải, giọng đọc). */
function mapQuestionRow(q: any): QuizQuestion {
  let images: { url: string; position: 'before' | 'after' }[] = []
  let imageUrl: string | undefined
  let explanation: string | undefined
  let audioUrl: string | undefined
  try {
    const exp = typeof q.explanation === 'string' ? JSON.parse(q.explanation) : q.explanation
    if (Array.isArray(exp?.images)) {
      images = exp.images
        .filter((img: any) => img && typeof img.url === 'string' && img.url)
        .map((img: any) => ({
          url: img.url as string,
          position: img.position === 'before' ? 'before' : 'after',
        }))
    } else if (exp?.imageUrl) {
      images = [{ url: exp.imageUrl, position: 'after' }]
    }
    if (exp?.imageUrl) imageUrl = exp.imageUrl
    else if (images[0]?.url) imageUrl = images[0].url
    if (typeof exp?.solution === 'string' && exp.solution.trim()) explanation = exp.solution
    if (typeof exp?.audioUrl === 'string' && exp.audioUrl.trim()) audioUrl = exp.audioUrl
  } catch {}
  return {
    id: q.id,
    type: ((q.type as QType | null) ?? 'mcq') as QType,
    question: q.content,
    options: (q.options ?? []) as string[],
    correctAnswer: q.correct_answer,
    images,
    imageUrl,
    explanation,
    audioUrl,
  }
}

// `cache` de-dupes these two per request: /quiz calls each of them twice, once
// from generateMetadata and once from the page body.
export const getQuestionsFromDB = cache(async function getQuestionsFromDB(
  lessonId: number
): Promise<QuizQuestion[]> {
  try {
    const { data } = await getSupabaseServer()
      .from('questions')
      .select('id, content, options, correct_answer, type, explanation')
      .eq('lesson_id', lessonId)
      .order('order_index')

    return (data ?? []).map(mapQuestionRow)
  } catch {
    return []
  }
})

export const getLessonMetaFromDB = cache(async function getLessonMetaFromDB(
  lessonId: number
): Promise<LessonMeta> {
  try {
    // Bài → chương → môn trong một lượt (trước đây 3 lượt nối tiếp).
    const { data: lesson } = await getSupabaseServer()
      .from('lessons')
      .select('id, title, duration_minutes, chapters(subjects(grade, name))')
      .eq('id', lessonId)
      .single()
    if (!lesson) return { id: lessonId, title: `Bài ${lessonId}` }

    const subject = (lesson as any).chapters?.subjects
    const grade: number | null = subject?.grade ?? null
    const subjectName: string | null = subject?.name ?? null

    return {
      id: lesson.id,
      title: lesson.title,
      grade,
      subjectName,
      durationMinutes: (lesson as any).duration_minutes ?? 15,
    }
  } catch {}
  return { id: lessonId, title: `Bài ${lessonId}` }
})

// ---- All exams (for /de-thi) ----

export type ExamListItem = {
  id: number
  title: string
  indexLabel: string
  durationMinutes: number
  questionCount: number
  grade: number
  subjectName: string
}

export async function getAllExams(): Promise<ExamListItem[]> {
  try {
    const sb = getSupabaseServer()
    // Đề + chương + môn trong một lượt (trước đây 3 lượt nối tiếp).
    const { data: lessons } = await sb
      .from('lessons')
      .select('id, title, index_label, duration_minutes, questions(count), chapters(subjects(name, grade))')
      .eq('type', 'exam')
      .order('id', { ascending: false })

    if (!lessons?.length) return []

    return (lessons as any[]).map((l) => {
      const subject = l.chapters?.subjects
      return {
        id: l.id,
        title: l.title,
        indexLabel: l.index_label,
        durationMinutes: l.duration_minutes ?? 15,
        questionCount: l.questions?.[0]?.count ?? 0,
        grade: (subject as any)?.grade ?? 0,
        subjectName: (subject as any)?.name ?? '',
      }
    })
  } catch {
    return []
  }
}

// ---- Tạo đề nhanh THCS: kho câu từ các đề đã nhập ----

/** Số câu có trong các đề kiểm tra đã nhập của lớp 6–9, theo khoá `lớp|môn` (cho trang /tao-de). */
export async function getThcsPoolSizes(): Promise<Record<string, number>> {
  const out: Record<string, number> = {}
  for (const e of await getAllExams()) {
    if (e.grade < 6 || !e.subjectName) continue
    const k = `${e.grade}|${e.subjectName}`
    out[k] = (out[k] ?? 0) + e.questionCount
  }
  return out
}

/** Mọi câu của các đề kiểm tra đã nhập cho (lớp, môn) — kèm id bài để rải đều khi rút đề. */
export const getThcsPool = cache(async function getThcsPool(grade: number, subject: string) {
  try {
    const { data } = await getSupabaseServer()
      .from('lessons')
      .select('id, questions(id, content, options, correct_answer, type, explanation), chapters!inner(subjects!inner(grade, name))')
      .eq('type', 'exam')
      .eq('chapters.subjects.grade', grade)
      .eq('chapters.subjects.name', subject)
    return ((data ?? []) as any[]).flatMap((l) =>
      ((l.questions ?? []) as any[]).map((q) => ({ ...mapQuestionRow(q), lessonId: l.id as number }))
    )
  } catch {
    return []
  }
})

// ---- Trang chủ: số liệu thật ----

export type GradeStats = Record<number, { lessons: number; exams: number }>

/**
 * Số bài học / đề kiểm tra ĐÃ CÓ câu hỏi theo từng lớp. Trang chủ hiện số này
 * thay cho con số viết cứng — phụ huynh bấm vào lớp thấy trống thì mất tin ngay.
 * Lỗi thì trả rỗng: trang chủ hiện "Đang cập nhật" chứ không vỡ.
 */
/** Bài học (không phải đề) bị ẩn khỏi trang lớp — xem hidesOldLessons trong lib/sgk. */
export type HideLesson = (grade: number, subject: string) => boolean

export async function getGradeStats(hide?: HideLesson): Promise<GradeStats> {
  try {
    const { data } = await getSupabaseServer()
      .from('lessons')
      .select('type, questions(count), chapters!inner(subjects!inner(grade, name))')
    const stats: GradeStats = {}
    for (const l of (data ?? []) as any[]) {
      if ((l.questions?.[0]?.count ?? 0) === 0) continue
      const grade = l.chapters?.subjects?.grade as number | undefined
      if (!grade) continue
      if (l.type !== 'exam' && hide?.(grade, l.chapters?.subjects?.name)) continue
      const s = (stats[grade] ??= { lessons: 0, exams: 0 })
      if (l.type === 'exam') s.exams++
      else s.lessons++
    }
    return stats
  } catch {
    return {}
  }
}

// ---- Sitemap ----

/**
 * Ids of every lesson that actually has questions — a `/quiz?lessonId=` page
 * with no questions is a dead end, so it is kept out of the sitemap.
 */
export async function getIndexableLessonIds(hide?: HideLesson): Promise<number[]> {
  try {
    const { data } = await getSupabaseServer()
      .from('lessons')
      .select('id, type, questions(count), chapters!inner(subjects!inner(grade, name))')
      .order('id')
    return (data ?? [])
      .filter((l: any) => (l.questions?.[0]?.count ?? 0) > 0)
      .filter((l: any) => l.type === 'exam' || !hide?.(l.chapters?.subjects?.grade, l.chapters?.subjects?.name))
      .map((l: any) => l.id as number)
  } catch {
    return []
  }
}

// ---- Chapter dashboard ----

export type ChapterContext = {
  chapterId: number
  chapterTitle: string
  subjectId: number
  subjectName: string
  grade: number
}

export type ChapterLesson = {
  id: number
  title: string
  indexLabel: string
  type: 'lesson' | 'exam' | null
  durationMinutes: number
  questionCount: number
}

export async function getChapterContext(chapterId: number): Promise<ChapterContext | null> {
  try {
    const sb = getSupabaseServer()
    const { data: chapter } = await sb
      .from('chapters')
      .select('id, title, subject_id')
      .eq('id', chapterId)
      .single()
    if (!chapter) return null
    const { data: subject } = await sb
      .from('subjects')
      .select('id, name, grade')
      .eq('id', chapter.subject_id)
      .single()
    if (!subject) return null
    return {
      chapterId: chapter.id,
      chapterTitle: chapter.title,
      subjectId: subject.id,
      subjectName: subject.name,
      grade: subject.grade,
    }
  } catch {
    return null
  }
}

export async function getLessonsInChapter(chapterId: number): Promise<ChapterLesson[]> {
  try {
    const sb = getSupabaseServer()
    const { data } = await sb
      .from('lessons')
      .select('id, title, index_label, type, duration_minutes, questions(count)')
      .eq('chapter_id', chapterId)
      .order('id', { ascending: true })
    if (!data) return []
    return (data as any[]).map((l) => ({
      id: l.id,
      title: l.title,
      indexLabel: l.index_label,
      type: (l.type === 'exam' ? 'exam' : l.type === 'lesson' ? 'lesson' : null) as ChapterLesson['type'],
      durationMinutes: l.duration_minutes ?? 15,
      questionCount: l.questions?.[0]?.count ?? 0,
    }))
  } catch {
    return []
  }
}
