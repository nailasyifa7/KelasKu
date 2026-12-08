// ============================================================================
// KelasKu — Aplikasi Pelajar (student.html)
// ============================================================================

import { supabase, formatSupabaseError } from "../supabase.js";
import { requireRoleAuth } from "./auth.js";
import {
  esc,
  showToast,
  setAuthGateMessage,
  formatDateId,
  formatTodayBanner,
  renderAvatar,
  updateSidebarProfile,
  header,
  statCard,
  scorePct,
  statusClass,
  openModal,
  closeModal,
  bindGlobalModalAndShellListeners,
  openModuleReader,
  openProfileModal
} from "./ui.js";

const appState = {
  profile: null,
  currentPage: "dashboard",
  activeClassFilter: "all",
  searchQuery: "",
  loading: true,
  error: null,
  classes: [],
  materials: [],
  materialDone: {},
  assignments: [],
  submissions: {},
  quizzes: [],
  quizResults: [],
  consultations: [],
  announcements: [],
  feedbackList: [],
  teachersById: {},
  teachersList: []
};

let realtimeChannel = null;
let reloadTimer = null;

/* ==========================================================================
   DATA LOADING & REALTIME SYNC (SUPABASE)
   ========================================================================== */

async function loadStudentData({ silent = false } = {}) {
  if (!appState.profile) return;
  if (!silent) {
    appState.loading = true;
    appState.error = null;
    render();
  }

  try {
    const studentId = appState.profile.id;

    // 1. Kelas yang diikuti pelajar
    const { data: memberships, error: memErr } = await supabase
      .from("class_members")
      .select("class_id, joined_at")
      .eq("student_id", studentId);
    if (memErr) throw memErr;

    const classIds = (memberships || []).map(m => m.class_id);

    // 2. Detail kelas, materi, tugas, kuis (hanya kelas yang diikuti)
    let classes = [];
    let materials = [];
    let assignments = [];
    let quizzes = [];

    if (classIds.length > 0) {
      const [clsRes, matRes, asgRes, qzRes] = await Promise.all([
        supabase.from("classes").select("*").in("id", classIds).order("created_at", { ascending: true }),
        supabase.from("materials").select("*").in("class_id", classIds).order("created_at", { ascending: true }),
        supabase.from("assignments").select("*").in("class_id", classIds).order("created_at", { ascending: false }),
        supabase.from("quizzes").select("*").in("class_id", classIds).order("created_at", { ascending: true })
      ]);
      if (clsRes.error) throw clsRes.error;
      if (matRes.error) throw matRes.error;
      if (asgRes.error) throw asgRes.error;
      if (qzRes.error) throw qzRes.error;

      classes = clsRes.data || [];
      materials = matRes.data || [];
      assignments = asgRes.data || [];
      quizzes = qzRes.data || [];
    }

    // 3. Data pribadi pelajar & daftar pengajar (seluruh query diamankan oleh RLS)
    const [progRes, subRes, qRes, conRes, ancRes, fbRes, tchRes] = await Promise.all([
      supabase.from("material_progress").select("material_id, completed").eq("student_id", studentId),
      supabase.from("submissions").select("*").eq("student_id", studentId),
      supabase.from("quiz_results").select("*").eq("student_id", studentId).order("completed_at", { ascending: true }),
      supabase.from("consultations").select("*").eq("student_id", studentId).order("created_at", { ascending: true }),
      supabase.from("announcements").select("*").order("created_at", { ascending: false }),
      supabase.from("feedback").select("*").eq("student_id", studentId).order("created_at", { ascending: false }),
      supabase.from("profiles").select("id, full_name, email, avatar_url, role").eq("role", "teacher")
    ]);

    if (progRes.error) throw progRes.error;
    if (subRes.error) throw subRes.error;
    if (qRes.error) throw qRes.error;
    if (conRes.error) throw conRes.error;
    if (ancRes.error) throw ancRes.error;
    if (fbRes.error) throw fbRes.error;

    const materialDone = {};
    (progRes.data || []).forEach(p => {
      if (p.completed) materialDone[p.material_id] = true;
    });

    const submissions = {};
    (subRes.data || []).forEach(s => {
      submissions[s.assignment_id] = s;
    });

    const teachersList = tchRes.data || [];
    const teachersById = {};
    teachersList.forEach(t => { teachersById[t.id] = t; });

    appState.classes = classes;
    appState.materials = materials;
    appState.materialDone = materialDone;
    appState.assignments = assignments;
    appState.submissions = submissions;
    appState.quizzes = quizzes;
    appState.quizResults = qRes.data || [];
    appState.consultations = conRes.data || [];
    appState.announcements = ancRes.data || [];
    appState.feedbackList = fbRes.data || [];
    appState.teachersList = teachersList;
    appState.teachersById = teachersById;
    appState.loading = false;
    appState.error = null;
  } catch (err) {
    console.error("Gagal memuat data pelajar:", err);
    appState.loading = false;
    appState.error = formatSupabaseError(err, "Gagal memuat data belajar dari Supabase.");
  }

  render();
}

function scheduleRealtimeReload() {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => {
    loadStudentData({ silent: true });
  }, 350);
}

function subscribeStudentRealtime() {
  if (!supabase || !appState.profile) return;
  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
  }
  const studentId = appState.profile.id;

  realtimeChannel = supabase
    .channel(`student-sync-${studentId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "materials" }, scheduleRealtimeReload)
    .on("postgres_changes", { event: "*", schema: "public", table: "assignments" }, scheduleRealtimeReload)
    .on("postgres_changes", { event: "*", schema: "public", table: "quizzes" }, scheduleRealtimeReload)
    .on("postgres_changes", { event: "*", schema: "public", table: "announcements" }, scheduleRealtimeReload)
    .on("postgres_changes", { event: "*", schema: "public", table: "class_members", filter: `student_id=eq.${studentId}` }, scheduleRealtimeReload)
    .on("postgres_changes", { event: "*", schema: "public", table: "submissions", filter: `student_id=eq.${studentId}` }, scheduleRealtimeReload)
    .on("postgres_changes", { event: "*", schema: "public", table: "consultations", filter: `student_id=eq.${studentId}` }, scheduleRealtimeReload)
    .on("postgres_changes", { event: "*", schema: "public", table: "feedback", filter: `student_id=eq.${studentId}` }, scheduleRealtimeReload)
    .subscribe();
}

/* ==========================================================================
   HELPERS: SCORES, TOPICS & RECOMMENDATIONS
   ========================================================================== */

function classById(id) {
  return appState.classes.find(c => c.id === id) || null;
}

function materialById(id) {
  return appState.materials.find(m => m.id === id) || null;
}

function quizById(id) {
  return appState.quizzes.find(q => q.id === id) || null;
}

function latestAttempt(type) {
  return [...appState.quizResults].reverse().find(r => r.quiz_type === type) || null;
}

function latestPractice() {
  return latestAttempt("practice");
}

function topicScoreFromResult(result, materialId) {
  const s = result?.topic_scores?.[materialId];
  if (!s || !s.total) return null;
  return scorePct(s.correct, s.total);
}

function initialTopicScore(materialId) {
  const initialResults = appState.quizResults.filter(r => r.quiz_type === "initial");
  for (let i = initialResults.length - 1; i >= 0; i--) {
    const pct = topicScoreFromResult(initialResults[i], materialId);
    if (pct !== null) return pct;
  }
  return null;
}

function latestTopicScore(materialId) {
  const all = [...appState.quizResults].reverse();
  for (const r of all) {
    const pct = topicScoreFromResult(r, materialId);
    if (pct !== null) return pct;
  }
  return null;
}

function latestPracticeTopicScore(materialId) {
  const practiceResults = [...appState.quizResults].reverse().filter(r => r.quiz_type === "practice");
  for (const r of practiceResults) {
    const pct = topicScoreFromResult(r, materialId);
    if (pct !== null) return pct;
  }
  return null;
}

function topicStatus(materialId) {
  const before = initialTopicScore(materialId);
  const after = latestPracticeTopicScore(materialId);
  if (after === null) {
    if (appState.materialDone[materialId]) return "Siap dievaluasi";
    return before !== null && before < 60 ? "Perlu dipelajari" : "Belum dievaluasi ulang";
  }
  if (after >= 80 && (before === null || after >= before)) return "Hasil cukup konsisten";
  if (before !== null && after > before) return "Ada perkembangan";
  if (after < 60) return "Perlu latihan lagi";
  return "Sedang dilatih";
}

function recommendedTopics() {
  return appState.materials
    .filter(m => {
      const score = latestTopicScore(m.id);
      if (score === null) return !appState.materialDone[m.id];
      return score < 80;
    })
    .sort((a, b) => (latestTopicScore(a.id) ?? 40) - (latestTopicScore(b.id) ?? 40));
}

function setPage(page) {
  appState.currentPage = page;
  render();
  document.querySelector(".sidebar")?.classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ==========================================================================
   RENDER PAGES
   ========================================================================== */

function renderLoadingState() {
  return `
    <div class="card card-pad" style="text-align:center;padding:48px 24px">
      <div class="spinner-soft" style="margin:0 auto 14px"></div>
      <strong style="display:block;font-size:15px">Memuat data belajarmu dari Supabase...</strong>
      <p class="muted small" style="margin-top:6px">Menyelaraskan kelas, materi, tugas, kuis, dan pesan pengajar.</p>
    </div>
  `;
}

function renderErrorBanner() {
  if (!appState.error) return "";
  return `
    <div class="auth-alert-error" style="margin-bottom:18px">
      <span>⚠️</span>
      <div style="flex:1">
        <strong>Gagal Memuat Data</strong><br>
        ${esc(appState.error)}
      </div>
      <button class="secondary-btn btn-sm" id="retryLoadBtn" type="button">Coba Lagi</button>
    </div>
  `;
}

function renderJoinClassPrompt() {
  return `
    <section class="card card-pad" style="background:linear-gradient(135deg,#fff8fb,#f5f2ff);border-color:#f2d8e5;margin-bottom:19px">
      <div class="card-heading" style="margin-bottom:10px">
        <div>
          <h2>Gabung ke Kelas dengan Kode Kelas</h2>
          <p>Masukkan kode kelas yang dibagikan oleh pengajar Anda untuk mengakses materi, tugas, dan kuis.</p>
        </div>
        <span class="pill pink">Pendaftaran Kelas</span>
      </div>
      <form id="joinClassForm" class="searchbar" style="margin-bottom:0">
        <input id="joinClassCodeInput" required placeholder="Masukkan kode kelas (contoh: DP-2026-X1)" aria-label="Kode kelas">
        <button class="primary-btn" type="submit" id="joinClassSubmitBtn">+ Gabung Kelas</button>
      </form>
    </section>
  `;
}

function renderDashboard() {
  const userName = appState.profile?.full_name || "Pelajar";
  const firstName = userName.split(/\s+/)[0] || userName;
  const initial = latestAttempt("initial");
  const practice = latestPractice();
  const initialPct = initial ? initial.score : null;
  const practicePct = practice ? practice.score : null;
  const recommended = recommendedTopics();
  const focus = recommended[0] || appState.materials[0] || null;
  const answeredHelpCount = appState.consultations.filter(c => c.status === "answered").length;

  return `
    ${renderErrorBanner()}

    <!-- Banner Sambutan Pelajar -->
    <section class="welcome-banner">
      <div class="welcome-copy">
        <p class="eyebrow">${esc(formatTodayBanner())} · Semangat Belajar Mandiri</p>
        <h2>Hai, ${esc(firstName)}! Siap bertumbuh hari ini? <span>✿</span></h2>
        <p>Belajar pemrograman nggak harus langsung sempurna. Mari ambil satu langkah kecil: pelajari topik yang direkomendasikan dan uji pemahaman lewat kuis latihan.</p>
        <div class="button-row">
          ${focus ? `
            <button class="primary-btn" data-action="read-topic" data-id="${focus.id}">📖 Baca Modul (${esc(focus.title)})</button>
            <button class="secondary-btn" data-action="open-topic" data-id="${focus.id}">Ringkasan Topik</button>
          ` : `
            <button class="primary-btn" data-action="open-join-class">+ Gabung Kelas dengan Kode</button>
            <button class="secondary-btn" data-page="classes">Kelas &amp; Materi</button>
          `}
          <button class="soft-btn" data-page="progress">Lihat Perkembanganku</button>
        </div>
      </div>
      <div class="welcome-art" aria-hidden="true">✿</div>
    </section>

    <!-- Pengumuman Pengajar -->
    ${appState.announcements.length > 0 ? appState.announcements.slice(0, 2).map(anc => {
      const teacher = appState.teachersById[anc.teacher_id];
      const cls = anc.class_id ? classById(anc.class_id) : null;
      return `
        <div class="broadcast-card">
          <div class="broadcast-icon">📢</div>
          <div style="flex:1">
            <div style="font-size:10px;font-weight:800;color:#398d6d;text-transform:uppercase;letter-spacing:.8px">
              Pengumuman dari ${esc(teacher?.full_name || "Pengajar")} ${cls ? `· ${esc(cls.class_name)}` : ""} · ${esc(formatDateId(anc.created_at))}
            </div>
            <strong style="font-size:13px;display:block;margin:3px 0">${esc(anc.title)}</strong>
            <p style="font-size:11.5px;color:#5a6d65;margin:0;line-height:1.6">${esc(anc.content)}</p>
          </div>
        </div>
      `;
    }).join("") : ""}

    <!-- Statistik Belajar Pelajar -->
    <div class="grid stats-grid">
      ${statCard("▤", "pink", "Kelas Diikuti", `${appState.classes.length}`, appState.classes.length ? "Ruang belajarmu aktif" : "Belum bergabung kelas")}
      ${statCard("✎", "purple", "Skor Kuis Awal", initialPct === null ? "—" : `${initialPct}%`, initial ? `${initial.total_correct}/${initial.total_questions} soal benar` : "Belum dikerjakan")}
      ${statCard("♡", "mint", "Topik Rekomendasi", `${recommended.length}`, recommended.length ? "Perlu dipelajari / latihan" : "Semua topik tuntas")}
    </div>

    <!-- Grid Konten Dashboard Pelajar -->
    <div class="grid dashboard-grid">
      <div class="grid">
        <!-- Lanjutkan Belajar -->
        <section class="card card-pad">
          <div class="card-heading">
            <div>
              <h2>Lanjutkan Belajar</h2>
              <p>Materi prioritas yang sedang kamu pelajari</p>
            </div>
            <button class="text-btn" data-page="classes">Semua kelas →</button>
          </div>
          ${focus ? `
            <div class="continue-card">
              <div class="course-thumb">${esc(focus.icon || "◇")}</div>
              <div class="continue-info">
                <strong>${esc(focus.title)}</strong>
                <p>${esc(focus.description)}</p>
                <div class="progress-track">
                  <div class="progress-fill" style="width:${Math.max(15, latestTopicScore(focus.id) ?? (appState.materialDone[focus.id] ? 60 : 25))}%"></div>
                </div>
                <div class="progress-caption">
                  <span>${appState.materialDone[focus.id] ? "Materi selesai dibaca" : "Materi belum selesai"}</span>
                  <span>${latestTopicScore(focus.id) !== null ? `${latestTopicScore(focus.id)}%` : "Belum kuis"}</span>
                </div>
              </div>
              <div style="display:flex;gap:7px;align-items:center;flex-shrink:0;flex-wrap:wrap">
                <button class="primary-btn btn-sm" data-action="read-topic" data-id="${focus.id}">📖 Baca Modul</button>
                <button class="soft-btn btn-sm" data-action="open-topic" data-id="${focus.id}">Ringkasan</button>
              </div>
            </div>
          ` : `
            <div class="empty-state">
              <div class="empty-icon">▤</div>
              <strong>Belum ada materi di ruang belajarmu.</strong>
              <p>Gabung ke kelas dengan kode kelas untuk mulai membaca materi.</p>
            </div>
          `}
        </section>

        <!-- Rekomendasi Topik Pintar -->
        <section class="card card-pad">
          <div class="card-heading">
            <div>
              <h2>Rekomendasi Topik Pintar</h2>
              <p>Berdasarkan hasil kuis &amp; progres materi per topik</p>
            </div>
            <span class="pill pink">${recommended.length} topik</span>
          </div>
          ${recommended.length ? recommended.slice(0, 2).map(m => `
            <div class="recommend-card" style="margin-bottom:12px">
              <div class="recommend-top">
                <div class="recommend-icon">${esc(m.icon || "✦")}</div>
                <div style="flex:1">
                  <h3>${esc(m.title)}</h3>
                  <p>${latestTopicScore(m.id) !== null
                    ? `Skor topik terakhir ${latestTopicScore(m.id)}%. Buka modul lengkap lalu kerjakan kuis latihan untuk memperkuat pemahaman.`
                    : `Materi ini belum ditandai selesai. Baca modulnya secara bertahap untuk membuka pemahaman inti.`}</p>
                  <div style="display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap">
                    <button class="primary-btn btn-sm" data-action="read-topic" data-id="${m.id}">📖 Baca Modul</button>
                    <button class="text-btn" data-action="open-topic" data-id="${m.id}">Ringkasan Topik →</button>
                  </div>
                </div>
                <span class="pill ${statusClass(topicStatus(m.id))}">${esc(topicStatus(m.id))}</span>
              </div>
            </div>
          `).join("") : `
            <div class="empty-state">
              <div class="empty-icon">✦</div>
              <strong>${appState.materials.length ? "Semua topik dikuasai dengan baik!" : "Belum ada topik"}</strong>
              <p>${appState.materials.length ? "Kamu bisa meninjau ulang materi kapan saja untuk menjaga konsistensi." : "Gabung kelas untuk melihat rekomendasi belajar."}</p>
            </div>
          `}
        </section>
      </div>

      <div class="grid">
        <!-- Aktivitas Belajar & Tugas -->
        <section class="card card-pad">
          <div class="card-heading">
            <div>
              <h2>Aktivitas Belajarmu</h2>
              <p>Tugas aktif dari pengajar</p>
            </div>
            <button class="text-btn" data-page="tasks">Lihat semua →</button>
          </div>
          ${appState.assignments.length ? appState.assignments.slice(0, 3).map(asg => {
            const sub = appState.submissions[asg.id];
            return `
              <div class="task-row">
                <div class="task-check">${sub ? "✓" : "✎"}</div>
                <div class="task-info">
                  <strong>${esc(asg.title)}</strong>
                  <small>${asg.deadline ? `Tenggat: ${esc(formatDateId(asg.deadline))}` : esc(asg.status || "Aktif")} · ${sub ? (sub.grade !== null ? `Nilai: ${sub.grade}` : "Sudah dikumpulkan") : "Belum dikumpulkan"}</small>
                </div>
                <button class="${sub ? "soft-btn" : "primary-btn"} btn-sm" data-action="submit-assignment" data-id="${asg.id}">
                  ${sub ? "Lihat" : "Kerjakan"}
                </button>
              </div>
            `;
          }).join("") : `
            <div class="empty-state" style="padding:20px">
              <p style="margin:0">Belum ada tugas baru dari pengajar.</p>
            </div>
          `}
        </section>

        <!-- Ringkasan Hasil & Balasan Pengajar -->
        <section class="card card-pad">
          <div class="card-heading">
            <div>
              <h2>Ringkasan Capaian</h2>
              <p>Perbandingan skor kuis awal vs kuis latihan</p>
            </div>
            <span class="pill purple">Hasil Mandiri</span>
          </div>
          <div class="grid comparison-grid">
            <div>
              <div class="stat-label">Kuis Awal</div>
              <div class="stat-value">${initialPct === null ? "—" : `${initialPct}%`}</div>
            </div>
            <div>
              <div class="stat-label">Kuis Latihan</div>
              <div class="stat-value">${practicePct === null ? "—" : `${practicePct}%`}</div>
            </div>
          </div>
          <p class="muted small" style="margin-top:10px">
            ${practicePct === null
              ? "Kerjakan kuis latihan untuk memantau peningkatan pemahamanmu."
              : initialPct === null
                ? `Skor kuis latihan terakhirmu adalah ${practicePct}%.`
                : `Perubahan hasil: ${practicePct - initialPct >= 0 ? "+" : ""}${practicePct - initialPct} poin persentase.`}
          </p>
          <div class="divider"></div>
          <div class="button-row">
            <button class="primary-btn" data-page="tasks">Kuis Latihan</button>
            <button class="secondary-btn" data-page="help">
              Tanya Pengajar ${answeredHelpCount > 0 ? `(${answeredHelpCount} Balasan)` : ""}
            </button>
          </div>
        </section>
      </div>
    </div>
  `;
}

function renderClasses() {
  const q = appState.searchQuery.trim().toLowerCase();
  const classFilter = appState.activeClassFilter || "all";

  const filteredClasses = appState.classes.filter(c => {
    if (classFilter !== "all" && c.id !== classFilter) return false;
    if (!q) return true;
    return `${c.class_name} ${c.description} ${c.class_code}`.toLowerCase().includes(q);
  });

  const filteredMaterials = appState.materials.filter(m => {
    const cls = classById(m.class_id);
    if (classFilter !== "all" && m.class_id !== classFilter) return false;
    if (!q) return true;
    return `${m.title} ${m.description} ${m.summary || ""} ${cls?.class_name || ""}`.toLowerCase().includes(q);
  });

  return `
    ${renderErrorBanner()}

    ${header(
      "Ruang Belajarmu",
      "Kelas & Materi Belajarmu",
      "Cari materi, filter berdasarkan kelas, baca modul lengkap, dan tandai materi selesai untuk membuka kuis latihan."
    )}

    ${renderJoinClassPrompt()}

    <div class="searchbar">
      <input id="classSearch" value="${esc(appState.searchQuery)}" placeholder="Cari kelas, nama topik, atau materi..." aria-label="Cari kelas atau topik">
      <button class="secondary-btn" id="clearSearch" type="button">Bersihkan</button>
    </div>

    ${appState.classes.length > 0 ? `
      <div class="filter-chips">
        <button class="filter-chip ${classFilter === "all" ? "active" : ""}" data-class-filter="all">Semua Kelas (${appState.classes.length})</button>
        ${appState.classes.map(c => `
          <button class="filter-chip ${classFilter === c.id ? "active" : ""}" data-class-filter="${c.id}">${esc(c.class_name)}</button>
        `).join("")}
      </div>
    ` : ""}

    ${filteredClasses.length > 0 ? `
      <div class="grid class-grid" id="classGrid">
        ${filteredClasses.map(c => {
          const matCount = appState.materials.filter(m => m.class_id === c.id).length;
          const teacher = appState.teachersById[c.teacher_id];
          return `
            <article class="card class-card" style="--accent:${esc(c.color || "#fce1ed")}">
              <div class="class-symbol">${esc(c.icon || "⌘")}</div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                <span class="pill purple">${esc(c.class_code)}</span>
              </div>
              <h3>${esc(c.class_name)}</h3>
              <p>${esc(c.description)}</p>
              <div class="button-row">
                <button class="primary-btn" data-action="open-class" data-id="${c.id}">Buka Modul Kelas</button>
              </div>
              <div class="class-meta">
                <span>${matCount} topik materi</span>
                <span>${esc(teacher?.full_name || "Pengajar")}</span>
              </div>
            </article>
          `;
        }).join("")}
      </div>
    ` : `
      <div class="empty-state">
        <div class="empty-icon">▤</div>
        <strong>${appState.classes.length === 0 ? "Kamu belum bergabung ke kelas mana pun" : "Tidak ada kelas yang cocok dengan pencarianmu"}</strong>
        <p>${appState.classes.length === 0 ? "Masukkan kode kelas dari pengajar di kolom atas untuk mulai belajar." : "Coba kata kunci atau filter kelas yang berbeda."}</p>
      </div>
    `}

    <section class="section-gap">
      <div class="card card-pad">
        <div class="card-heading">
          <div>
            <h2>Daftar Topik Pembelajaran Mandiri</h2>
            <p>Pilih topik untuk membaca modul lengkap dan menandai materi selesai</p>
          </div>
          <span class="pill pink">${filteredMaterials.length} Materi</span>
        </div>
        ${filteredMaterials.length > 0 ? `
          <div class="topic-list">
            ${filteredMaterials.map(m => {
              const cls = classById(m.class_id);
              const isDone = Boolean(appState.materialDone[m.id]);
              return `
                <div class="topic-item">
                  <div class="topic-symbol" style="background:${esc(m.color || "#fce1ed")}">${esc(m.icon || "✦")}</div>
                  <div class="topic-main">
                    <strong>${esc(m.title)}</strong>
                    <p>${esc(m.description)}</p>
                    <small class="muted" style="display:block;margin-top:3px">
                      📄 ${esc(m.file_name || "Modul_Materi.pdf")} · ${esc(m.estimated_time || "6 menit baca")} · ${esc(cls?.class_name || "Kelas")}
                    </small>
                  </div>
                  <div class="topic-right">
                    <span class="pill ${isDone ? "green" : statusClass(topicStatus(m.id))}">
                      ${isDone ? "✓ Selesai Dibaca" : esc(topicStatus(m.id))}
                    </span>
                    <div style="margin-top:7px;display:flex;gap:7px;align-items:center;justify-content:flex-end;flex-wrap:wrap">
                      <button class="primary-btn btn-sm" data-action="read-topic" data-id="${m.id}">📖 Baca Modul</button>
                      <button class="soft-btn btn-sm" data-action="open-topic" data-id="${m.id}">Ringkasan</button>
                    </div>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : `
          <div class="empty-state">
            <div class="empty-icon">📖</div>
            Belum ada materi yang tersedia untuk filter ini.
          </div>
        `}
      </div>
    </section>
  `;
}

function renderTasks() {
  return `
    ${renderErrorBanner()}

    ${header(
      "Ruang Belajarmu",
      "Tugas & Kuis Belajar",
      "Kumpulkan tugas kelas dari pengajar dan kerjakan kuis interaktif dengan penilaian otomatis di server."
    )}

    <div class="grid dashboard-grid">
      <div class="grid">
        <!-- Daftar Tugas -->
        <section class="card card-pad">
          <div class="card-heading">
            <div>
              <h2>Tugas Kelas dari Pengajar</h2>
              <p>Kumpulkan jawabanmu sebelum tenggat waktu</p>
            </div>
            <span class="pill pink">${appState.assignments.length} Tugas</span>
          </div>
          ${appState.assignments.length ? appState.assignments.map(asg => {
            const cls = classById(asg.class_id);
            const sub = appState.submissions[asg.id];
            const isGraded = sub && sub.grade !== null && sub.grade !== undefined;
            return `
              <div class="task-row">
                <div class="task-check">${isGraded ? "★" : sub ? "✓" : "✎"}</div>
                <div class="task-info">
                  <strong>${esc(asg.title)}</strong>
                  <small>
                    ${esc(cls?.class_name || "Kelas")} · ${asg.deadline ? `Tenggat: ${esc(formatDateId(asg.deadline))}` : esc(asg.status || "Wajib")}
                  </small>
                  <small style="color:#6d5968">${esc(asg.description)}</small>
                  ${isGraded ? `<small style="color:#2d8162;font-weight:700">Nilai: ${sub.grade}/100 ${sub.feedback ? `— "${esc(sub.feedback)}"` : ""}</small>` : ""}
                </div>
                <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
                  <span class="pill ${isGraded ? "green" : sub ? "purple" : "pink"}">
                    ${isGraded ? `Nilai ${sub.grade}` : sub ? "Sudah Dikumpulkan" : "Belum Dikumpulkan"}
                  </span>
                  <button class="${sub ? "soft-btn" : "primary-btn"} btn-sm" data-action="submit-assignment" data-id="${asg.id}">
                    ${sub ? "Lihat / Ubah" : "Kumpulkan Tugas"}
                  </button>
                </div>
              </div>
            `;
          }).join("") : `
            <div class="empty-state">
              <div class="empty-icon">✓</div>
              Belum ada tugas dari pengajar di kelas yang kamu ikuti.
            </div>
          `}
        </section>

        <section class="notice">
          <strong>Keamanan &amp; Kejujuran Evaluasi:</strong> Soal kuis diambil langsung dari server tanpa kunci jawaban di browser. Setelah kamu mengirim jawaban, server Supabase otomatis menghitung skormu dan menampilkan pembahasan tiap soal.
        </section>
      </div>

      <div class="grid">
        <!-- Daftar Kuis Kelas & Topik -->
        <section class="card card-pad">
          <div class="card-heading">
            <div>
              <h2>Kuis Interaktif</h2>
              <p>Pilih kuis kelas atau kuis per topik materi</p>
            </div>
            <span class="pill purple">${appState.quizzes.length} Kuis</span>
          </div>

          ${appState.quizzes.length ? appState.quizzes.map(qz => {
            const cls = classById(qz.class_id);
            const hasInitial = appState.quizResults.some(r => r.quiz_id === qz.id && r.quiz_type === "initial");
            return `
              <div class="recommend-card" style="margin-bottom:12px">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
                  <div>
                    <span class="pill ${qz.quiz_type === "initial" ? "purple" : "pink"}">${qz.quiz_type === "initial" ? "Diagnostik Awal" : "Kuis Latihan"}</span>
                    <h3 style="margin-top:8px">${esc(qz.title)}</h3>
                    <p style="margin-bottom:10px">Kelas: ${esc(cls?.class_name || "Umum")}</p>
                  </div>
                </div>
                <div class="button-row">
                  <button class="primary-btn btn-sm" data-action="start-quiz" data-id="${qz.id}" data-quiz-type="${!hasInitial && qz.quiz_type === "initial" ? "initial" : "practice"}">
                    Mulai Kuis →
                  </button>
                </div>
              </div>
            `;
          }).join("") : `
            <div class="empty-state" style="padding:20px;margin-bottom:14px">
              Belum ada kuis yang dibuat oleh pengajar.
            </div>
          `}

          ${appState.materials.length > 0 && appState.quizzes.length > 0 ? `
            <div class="divider"></div>
            <strong style="font-size:12px;display:block;margin-bottom:10px">Latihan Cepat per Topik Materi:</strong>
            <div class="topic-list">
              ${appState.materials.map(m => `
                <div class="topic-item" style="padding:10px 12px">
                  <div class="topic-symbol" style="width:34px;height:34px;font-size:15px;background:${esc(m.color || "#fce1ed")}">${esc(m.icon || "◇")}</div>
                  <div class="topic-main">
                    <strong style="font-size:12px">${esc(m.title)}</strong>
                  </div>
                  <button class="soft-btn btn-sm" data-action="start-topic-quiz" data-id="${m.id}">Kuis Topik</button>
                </div>
              `).join("")}
            </div>
          ` : ""}
        </section>
      </div>
    </div>
  `;
}

function renderProgress() {
  const initial = latestAttempt("initial");
  const practice = latestPractice();
  const before = initial ? initial.score : null;
  const after = practice ? practice.score : null;

  return `
    ${renderErrorBanner()}

    ${header(
      "Ruang Belajarmu",
      "Perkembangan Belajar Saya",
      "Pantau perbandingan skor kuis awal vs kuis latihan, riwayat evaluasi, serta umpan balik personal dari pengajar."
    )}

    <!-- Kartu Perbandingan Kuis Awal vs Latihan -->
    <div class="grid comparison-grid">
      <div class="card comparison-card">
        <div class="stat-label">Kuis Diagnostik Awal</div>
        <div class="big">${before === null ? "—" : `${before}%`}</div>
        <p class="muted small">${initial ? `${initial.total_correct} dari ${initial.total_questions} jawaban benar` : "Belum ada data kuis awal"}</p>
      </div>
      <div class="card comparison-card">
        <div class="stat-label">Kuis Latihan Terakhir</div>
        <div class="big">${after === null ? "—" : `${after}%`}</div>
        <p class="${after === null ? "muted small" : (before === null || after >= before) ? "change-up" : "change-down"}">
          ${after === null
            ? "Belum dikerjakan"
            : before === null
              ? `${practice.total_correct} dari ${practice.total_questions} jawaban benar`
              : `${after - before >= 0 ? "+" : ""}${after - before} poin persentase dari kuis awal`}
        </p>
      </div>
    </div>

    <!-- Umpan Balik Personal dari Pengajar -->
    <section class="card card-pad section-gap" style="background: linear-gradient(135deg, #fbf9ff, #fff5f9); border-color:#e8dcf5;">
      <div class="card-heading">
        <div>
          <h2>Umpan Balik dari Pengajar</h2>
          <p>Catatan bimbingan individual yang ditulis pengajar untukmu</p>
        </div>
        <span class="pill purple">${appState.feedbackList.length} Catatan</span>
      </div>
      ${appState.feedbackList.length ? appState.feedbackList.map(fb => {
        const teacher = appState.teachersById[fb.teacher_id];
        return `
          <div class="message-item" style="margin-bottom:10px">
            <div style="display:flex;align-items:center;gap:9px;margin-bottom:6px">
              ${renderAvatar(teacher, "teacher", 28)}
              <strong>${esc(teacher?.full_name || "Pengajar")}</strong>
              <span class="teacher-tag">Pengajar</span>
              <span class="muted small" style="margin-left:auto">${esc(formatDateId(fb.created_at, true))}</span>
            </div>
            <p style="margin:0">"${esc(fb.content)}"</p>
          </div>
        `;
      }).join("") : `
        <p class="muted small" style="margin:0">Belum ada umpan balik personal dari pengajar.</p>
      `}
    </section>

    <!-- Detail Perkembangan per Topik -->
    <section class="card card-pad section-gap">
      <div class="card-heading">
        <div>
          <h2>Tingkat Pemahaman per Topik</h2>
          <p>Perbandingan nilai sebelum dan sesudah belajar mandiri</p>
        </div>
        <span class="pill purple">Berdasarkan Hasil Kuis</span>
      </div>
      ${appState.materials.length ? `
        <div class="topic-list">
          ${appState.materials.map(m => {
            const b = initialTopicScore(m.id);
            const a = latestPracticeTopicScore(m.id);
            const latest = a !== null ? a : b;
            return `
              <div class="topic-item">
                <div class="topic-symbol" style="background:${esc(m.color || "#fce1ed")}">${esc(m.icon || "◇")}</div>
                <div class="topic-main">
                  <strong>${esc(m.title)}</strong>
                  <p>${b === null ? "Belum ada hasil awal" : `Kuis Awal: ${b}%`} · ${a === null ? "Kuis Latihan: Belum" : `Kuis Latihan: ${a}%`}</p>
                  <div class="progress-track" style="margin-top:9px;max-width:260px">
                    <div class="progress-fill" style="width:${latest ?? 0}%"></div>
                  </div>
                </div>
                <div class="topic-right">
                  <div class="topic-score">${latest ?? 0}%</div>
                  <span class="pill ${statusClass(topicStatus(m.id))}">${esc(topicStatus(m.id))}</span>
                  <div style="margin-top:7px">
                    <button class="text-btn" data-action="open-topic" data-id="${m.id}">Belajar →</button>
                  </div>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      ` : `<div class="empty-state">Gabung kelas untuk melihat perkembangan per topik.</div>`}
    </section>

    <!-- Riwayat Percobaan Kuis -->
    <section class="card card-pad section-gap">
      <div class="card-heading">
        <div>
          <h2>Riwayat Pengerjaan Kuis</h2>
          <p>Seluruh hasil evaluasi tersimpan aman di database Supabase</p>
        </div>
      </div>
      ${appState.quizResults.length ? [...appState.quizResults].reverse().map(r => {
        const qz = quizById(r.quiz_id);
        return `
          <div class="task-row">
            <div class="task-check">${r.quiz_type === "initial" ? "◎" : "↗"}</div>
            <div class="task-info">
              <strong>${esc(qz?.title || (r.quiz_type === "initial" ? "Kuis Diagnostik Awal" : "Kuis Latihan Mandiri"))}</strong>
              <small>${esc(formatDateId(r.completed_at, true))} · ${r.total_correct}/${r.total_questions} butir benar</small>
            </div>
            <span class="pill ${r.quiz_type === "initial" ? "purple" : "pink"}">${r.score}%</span>
          </div>
        `;
      }).join("") : `<div class="empty-state">Belum ada riwayat pengerjaan kuis tersimpan.</div>`}
    </section>
  `;
}

function renderHelp() {
  // Pengajar yang relevan dari kelas yang diikuti, atau seluruh pengajar
  const classTeacherIds = new Set(appState.classes.map(c => c.teacher_id));
  const relevantTeachers = appState.teachersList.filter(t => classTeacherIds.has(t.id));
  const teacherOptions = relevantTeachers.length > 0 ? relevantTeachers : appState.teachersList;

  return `
    ${renderErrorBanner()}

    ${header(
      "Ruang Belajarmu",
      "Tanya Pengajar",
      "Ada materi yang belum kamu pahami? Kirimkan pertanyaanmu langsung ke pengajar dan baca balasannya secara langsung."
    )}

    <div class="grid dashboard-grid">
      <section class="card card-pad">
        <div class="card-heading">
          <div>
            <h2>Kirim Pertanyaan Baru</h2>
            <p>Pertanyaan akan langsung masuk ke dashboard pengajar</p>
          </div>
          <span class="pill pink">Konsultasi Terarah</span>
        </div>

        ${teacherOptions.length > 0 ? `
          <form id="helpForm" class="form-grid">
            <div class="field full">
              <label for="helpTeacher">Tujuan Pengajar</label>
              <select id="helpTeacher" required>
                ${teacherOptions.map(t => `<option value="${t.id}">${esc(t.full_name)} (${esc(t.email)})</option>`).join("")}
              </select>
            </div>
            <div class="field full">
              <label for="helpTopic">Topik Pembelajaran Terkait</label>
              <select id="helpTopic">
                <option value="">Umum / Pertanyaan Kelas</option>
                ${appState.materials.map(m => `<option value="${m.id}" data-class-id="${m.class_id}" data-teacher-id="${m.teacher_id}">${esc(m.title)}</option>`).join("")}
              </select>
            </div>
            <div class="field full">
              <label for="helpText">Pertanyaanmu</label>
              <textarea id="helpText" placeholder="Tuliskan kendala atau bagian materi yang ingin kamu tanyakan..." required minlength="8"></textarea>
            </div>
            <div class="field full">
              <button class="primary-btn" type="submit" id="helpSubmitBtn">Kirim Pertanyaan ke Pengajar →</button>
            </div>
          </form>
        ` : `
          <div class="empty-state">
            Belum ada akun pengajar terdaftar di sistem untuk dikirimi konsultasi.
          </div>
        `}
      </section>

      <section class="card card-pad">
        <div class="card-heading">
          <div>
            <h2>Tips Bertanya yang Efektif</h2>
            <p>Supaya pengajar bisa menjawab dengan cepat &amp; tepat</p>
          </div>
        </div>
        <div class="question-card">
          <h3>1. Sebutkan konteks topik</h3>
          <p>Pilih materi yang sedang kamu pelajari agar pengajar langsung memahami konteks pertanyaanmu.</p>
        </div>
        <div class="question-card">
          <h3>2. Ceritakan bagian yang membingungkan</h3>
          <p>Sertakan contoh potongan kode atau asumsi awalmu agar pengajar dapat meluruskan konsep dengan tepat.</p>
        </div>
      </section>
    </div>

    <section class="card card-pad section-gap">
      <div class="card-heading">
        <div>
          <h2>Daftar Pertanyaan &amp; Balasan Pengajar</h2>
          <p>Riwayat konsultasi belajarmu yang tersimpan di Supabase</p>
        </div>
        <span class="pill purple">${appState.consultations.length} Pertanyaan</span>
      </div>

      ${appState.consultations.length ? [...appState.consultations].reverse().map(c => {
        const teacher = appState.teachersById[c.teacher_id];
        const isAnswered = c.status === "answered" && c.answer;
        return `
          <article class="consult-card">
            <div class="consult-head">
              <div class="consult-user">
                ${renderAvatar(appState.profile, "", 34)}
                <div>
                  <strong>${esc(appState.profile?.full_name || "Saya")}</strong>
                  <span class="muted small" style="margin-left:7px">Topik: <strong>${esc(c.topic_name || "Umum")}</strong> · Kepada: ${esc(teacher?.full_name || "Pengajar")}</span>
                </div>
              </div>
              <span class="pill ${isAnswered ? "green" : "pink"}">${isAnswered ? "Dijawab" : "Menunggu balasan"}</span>
            </div>

            <div class="consult-body">${esc(c.question)}</div>
            <div class="message-meta">
              <span>📅 ${esc(formatDateId(c.created_at, true))}</span>
            </div>

            ${isAnswered ? `
              <div class="consult-reply">
                <div class="consult-reply-head">
                  ${renderAvatar(teacher, "teacher", 26)}
                  <strong style="font-size:12px">${esc(teacher?.full_name || "Pengajar")}</strong>
                  <span class="teacher-tag">Pengajar</span>
                  <span class="muted small" style="margin-left:auto">${esc(formatDateId(c.answered_at, true))}</span>
                </div>
                <p>${esc(c.answer)}</p>
              </div>
            ` : `
              <div style="margin-top:11px;font-size:11px;color:#a4899c">
                ⏳ <em>Pertanyaan telah masuk ke antrean pengajar dan menunggu balasan.</em>
              </div>
            `}
          </article>
        `;
      }).join("") : `
        <div class="empty-state">
          <div class="empty-icon">♡</div>
          Belum ada pertanyaan yang diajukan. Gunakan formulir di atas untuk berkonsultasi.
        </div>
      `}
    </section>
  `;
}

/* ==========================================================================
   MODALS & ACTIONS (TOPIC SUMMARY, MODULE READER, ASSIGNMENT SUBMIT, QUIZ)
   ========================================================================== */

function openTopicSummary(materialId) {
  const m = materialById(materialId);
  if (!m) return;
  const cls = classById(m.class_id);
  const before = initialTopicScore(m.id);
  const after = latestPracticeTopicScore(m.id);
  const isDone = Boolean(appState.materialDone[m.id]);

  openModal(`
    <p class="eyebrow">Rekomendasi Belajar Mandiri · ${esc(cls?.class_name || "Kelas")}</p>
    <h2>${esc(m.title)}</h2>
    <p>${esc(m.description)}</p>

    <div class="notice">
      <strong>Informasi Pedagogis:</strong><br>
      ${before !== null && before < 80
        ? `Hasil kuis awal pada topik ini mencapai ${before}%. Disarankan membaca bab materi lengkap lalu menguji pemahaman melalui kuis.`
        : "Topik ini siap dipelajari. Buka modul lengkap dan tandai selesai setelah membacanya."}
    </div>

    <div class="divider"></div>
    <h3 style="font:800 15px Manrope">Ringkasan Konsep Materi</h3>
    <p style="white-space:pre-line;line-height:1.7">${esc(m.summary || m.content || m.description)}</p>

    <div class="card card-pad module-doc-card" id="openDocFromSummary" style="background:#fff8fb;box-shadow:none;margin:14px 0">
      <div class="topic-item" style="padding:0;border:0;background:transparent">
        <div class="topic-symbol" style="background:${esc(m.color || "#fce1ed")}">▤</div>
        <div class="topic-main">
          <strong style="color:var(--pink-600)">${esc(m.file_name || "Modul_Materi.pdf")}</strong>
          <p>Lampiran modul ajar lengkap · Klik untuk membuka bab materi &amp; contoh kode ↗</p>
        </div>
        <span class="pill pink">📖 Buka Modul ↗</span>
      </div>
    </div>

    <div class="grid comparison-grid">
      <div class="card comparison-card">
        <div class="stat-label">Kuis Awal</div>
        <div class="big">${before === null ? "—" : `${before}%`}</div>
      </div>
      <div class="card comparison-card">
        <div class="stat-label">Kuis Latihan Terakhir</div>
        <div class="big">${after === null ? "—" : `${after}%`}</div>
      </div>
    </div>

    <div class="divider"></div>
    <div class="button-row">
      <button class="primary-btn" id="openReaderDirect" type="button">📖 Buka &amp; Baca Modul Lengkap</button>
      <button class="secondary-btn" id="markMaterialDoneBtn" type="button">
        ${isDone ? "✓ Materi Sudah Selesai Dibaca" : "Tandai Materi Selesai"}
      </button>
      <button class="secondary-btn" id="topicQuizBtn" type="button" ${isDone ? "" : "disabled"}>
        ${isDone ? "Kerjakan Kuis Topik Ini →" : "Tandai Selesai untuk Membuka Kuis"}
      </button>
      <button class="soft-btn" id="topicAskBtn" type="button">Tanya Pengajar</button>
    </div>
  `);

  const launchReader = () => {
    closeModal();
    launchMaterialReader(m.id);
  };

  document.getElementById("openDocFromSummary")?.addEventListener("click", launchReader);
  document.getElementById("openReaderDirect")?.addEventListener("click", launchReader);

  document.getElementById("markMaterialDoneBtn")?.addEventListener("click", async () => {
    await toggleMaterialDone(m.id, !isDone);
    closeModal();
    openTopicSummary(m.id);
  });

  document.getElementById("topicQuizBtn")?.addEventListener("click", () => {
    closeModal();
    startTopicQuiz(m.id);
  });

  document.getElementById("topicAskBtn")?.addEventListener("click", () => {
    closeModal();
    setPage("help");
    const sel = document.getElementById("helpTopic");
    if (sel) sel.value = m.id;
  });
}

async function toggleMaterialDone(materialId, nextDone) {
  try {
    const studentId = appState.profile.id;
    const { error } = await supabase
      .from("material_progress")
      .upsert({
        material_id: materialId,
        student_id: studentId,
        completed: nextDone,
        completed_at: new Date().toISOString()
      }, { onConflict: "material_id,student_id" });

    if (error) throw error;
    appState.materialDone[materialId] = nextDone;
    showToast(
      nextDone ? "Materi ditandai selesai! Kuis topik siap dikerjakan." : "Status materi diubah ke belum selesai.",
      "success"
    );
    render();
    return nextDone;
  } catch (err) {
    showToast(formatSupabaseError(err, "Gagal memperbarui status materi."), "error");
    return Boolean(appState.materialDone[materialId]);
  }
}

function launchMaterialReader(materialId) {
  const m = materialById(materialId);
  if (!m) return;
  const cls = classById(m.class_id);

  openModuleReader({
    material: m,
    className: cls?.class_name || "Kelas Pembelajaran",
    isTeacher: false,
    isDone: Boolean(appState.materialDone[m.id]),
    onBackToSummary: () => openTopicSummary(m.id),
    onToggleDone: (nextVal) => toggleMaterialDone(m.id, nextVal),
    onStartQuiz: () => startTopicQuiz(m.id)
  });
}

function openJoinClassModal() {
  openModal(`
    <p class="eyebrow">Pendaftaran Kelas</p>
    <h2>Gabung ke Kelas dengan Kode Kelas</h2>
    <p>Masukkan kode kelas yang dibagikan oleh pengajar Anda untuk mulai mengakses materi, tugas, dan kuis.</p>

    <form id="joinClassModalForm" class="form-grid" style="margin-top:14px">
      <div class="field full">
        <label for="joinClassModalCode">Kode Kelas</label>
        <input id="joinClassModalCode" required placeholder="Contoh: DP-2026-X1">
      </div>
      <div class="field full button-row">
        <button class="primary-btn" type="submit" id="joinClassModalBtn">+ Gabung Kelas</button>
        <button class="secondary-btn" type="button" id="cancelJoinClassModal">Batal</button>
      </div>
    </form>
  `);

  document.getElementById("cancelJoinClassModal")?.addEventListener("click", closeModal);
  document.getElementById("joinClassModalForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = document.getElementById("joinClassModalCode").value.trim();
    const btn = document.getElementById("joinClassModalBtn");
    if (!code) return;
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Memproses...";
    }
    try {
      const { data: joinedClass, error } = await supabase.rpc("join_class_by_code", {
        p_class_code: code
      });
      if (error) throw error;
      closeModal();
      showToast(`Berhasil bergabung ke kelas "${joinedClass?.class_name || code}"!`, "success");
      await loadStudentData({ silent: true });
    } catch (err) {
      showToast(formatSupabaseError(err, "Kode kelas tidak valid."), "error");
      if (btn) {
        btn.disabled = false;
        btn.textContent = "+ Gabung Kelas";
      }
    }
  });
}

function openClassModal(classId) {
  const c = classById(classId);
  if (!c) return;
  const classMaterials = appState.materials.filter(m => m.class_id === c.id);

  openModal(`
    <p class="eyebrow">Modul Kurikulum Kelas · Kode: ${esc(c.class_code)}</p>
    <h2>${esc(c.class_name)}</h2>
    <p>${esc(c.description)}</p>

    <div class="topic-list" style="margin:16px 0">
      ${classMaterials.length ? classMaterials.map(m => `
        <div class="topic-item">
          <div class="topic-symbol" style="background:${esc(m.color || "#fce1ed")}">${esc(m.icon || "◇")}</div>
          <div class="topic-main">
            <strong>${esc(m.title)}</strong>
            <p>${esc(m.description)}</p>
            <small class="muted">📄 ${esc(m.file_name || "Modul.pdf")} · ${esc(m.estimated_time || "6 menit baca")}</small>
          </div>
          <div style="display:flex;gap:7px;align-items:center;flex-wrap:wrap">
            <button class="primary-btn btn-sm" data-modal-read="${m.id}">📖 Buka Modul</button>
            <button class="soft-btn btn-sm" data-modal-topic="${m.id}">Ringkasan</button>
          </div>
        </div>
      `).join("") : `
        <div class="empty-state">Belum ada materi yang ditambahkan pengajar di kelas ini.</div>
      `}
    </div>

    <div class="button-row">
      <button class="secondary-btn" type="button" id="closeClassModalBtn">Tutup</button>
    </div>
  `);

  document.getElementById("closeClassModalBtn")?.addEventListener("click", closeModal);
  document.querySelectorAll("[data-modal-read]").forEach(btn => {
    btn.addEventListener("click", () => {
      closeModal();
      launchMaterialReader(btn.dataset.modalRead);
    });
  });
  document.querySelectorAll("[data-modal-topic]").forEach(btn => {
    btn.addEventListener("click", () => {
      closeModal();
      openTopicSummary(btn.dataset.modalTopic);
    });
  });
}

function openAssignmentModal(assignmentId) {
  const asg = appState.assignments.find(a => a.id === assignmentId);
  if (!asg) return;
  const sub = appState.submissions[asg.id];
  const cls = classById(asg.class_id);

  openModal(`
    <p class="eyebrow">Penugasan Kelas · ${esc(cls?.class_name || "Kelas")}</p>
    <h2>${esc(asg.title)}</h2>
    <p>${esc(asg.description)}</p>
    <p class="muted small">Tenggat waktu: <strong>${asg.deadline ? esc(formatDateId(asg.deadline, true)) : "Fleksibel"}</strong></p>

    ${sub && sub.grade !== null && sub.grade !== undefined ? `
      <div class="notice" style="background:#edfbf4;border-color:#b3ebcf;color:#237654;margin:14px 0">
        <strong>Hasil Penilaian Pengajar:</strong><br>
        Nilai: <strong>${sub.grade} / 100</strong><br>
        ${sub.feedback ? `Catatan Pengajar: "${esc(sub.feedback)}"` : ""}
      </div>
    ` : ""}

    <form id="assignmentSubmitForm" class="form-grid" style="margin-top:14px">
      <div class="field full">
        <label for="submissionContentInput">Jawaban / Ringkasan Tugas Anda</label>
        <textarea id="submissionContentInput" required minlength="5" rows="5" placeholder="Tuliskan jawaban, penjelasan logika, atau tautan hasil pekerjaan Anda...">${esc(sub?.submission_content || "")}</textarea>
      </div>
      <div class="field full button-row">
        <button class="primary-btn" type="submit" id="saveSubmissionBtn">
          ${sub ? "Perbarui Pengumpulan Tugas" : "Kirim Jawaban Tugas"}
        </button>
        <button class="secondary-btn" type="button" id="cancelSubBtn">Tutup</button>
      </div>
    </form>
  `);

  document.getElementById("cancelSubBtn")?.addEventListener("click", closeModal);
  document.getElementById("assignmentSubmitForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const content = document.getElementById("submissionContentInput").value.trim();
    const btn = document.getElementById("saveSubmissionBtn");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Menyimpan...";
    }
    try {
      const { data, error } = await supabase
        .from("submissions")
        .upsert({
          assignment_id: asg.id,
          student_id: appState.profile.id,
          submission_content: content,
          submitted_at: new Date().toISOString()
        }, { onConflict: "assignment_id,student_id" })
        .select("*")
        .single();

      if (error) throw error;
      appState.submissions[asg.id] = data;
      closeModal();
      render();
      showToast("Jawaban tugas berhasil dikirim ke pengajar!", "success");
    } catch (err) {
      showToast(formatSupabaseError(err, "Gagal mengumpulkan tugas."), "error");
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Kirim Jawaban Tugas";
      }
    }
  });
}

/* ==========================================================================
   QUIZ ENGINE (TANPA KUNCI JAWABAN DI BROWSER)
   ========================================================================== */

async function startQuizById(quizId, quizType = "practice", materialId = null) {
  const qz = quizById(quizId);
  if (!qz) return showToast("Kuis tidak ditemukan.", "error");

  openModal(`
    <div style="text-align:center;padding:24px 0">
      <div class="spinner-soft" style="margin:0 auto 12px"></div>
      <p style="margin:0">Mengambil soal kuis dari server Supabase...</p>
    </div>
  `);

  try {
    const { data: questions, error } = await supabase.rpc("get_quiz_questions_for_student", {
      p_quiz_id: quizId,
      p_material_id: materialId
    });

    if (error) throw error;
    if (!questions || questions.length === 0) {
      closeModal();
      return showToast("Belum ada butir soal untuk kuis atau topik ini.", "error");
    }

    const cls = classById(qz.class_id);
    const mat = materialId ? materialById(materialId) : null;

    const questionHtml = questions.map((q, i) => {
      const topic = q.material_id ? materialById(q.material_id) : null;
      const opts = Array.isArray(q.options) ? q.options : [];
      return `
        <div class="question-card card" style="margin:12px 0;padding:18px">
          <p class="eyebrow">Pertanyaan ${i + 1} dari ${questions.length}${topic ? ` · ${esc(topic.title)}` : ""}</p>
          <h3 style="font-size:14px;margin:6px 0 12px">${esc(q.question)}</h3>
          <div class="quiz-options">
            ${opts.map((opt, j) => `
              <label class="quiz-option">
                <input type="radio" name="q_${q.id}" value="${j}">
                <span>${esc(opt)}</span>
              </label>
            `).join("")}
          </div>
        </div>
      `;
    }).join("");

    openModal(`
      <p class="eyebrow">${quizType === "initial" ? "Kuis Diagnostik Awal" : "Kuis Latihan Mandiri"} · ${esc(cls?.class_name || "Kelas")}</p>
      <h2>${mat ? esc(mat.title) : esc(qz.title)}</h2>
      <p>Pilih satu jawaban terbaik untuk setiap soal. Evaluasi dilakukan otomatis dan aman di server.</p>

      <form id="quizForm">
        ${questionHtml}
        <div class="button-row" style="margin-top:18px">
          <button type="submit" class="primary-btn" id="submitQuizBtn">Kirim Jawaban &amp; Periksa Hasil →</button>
          <button type="button" class="secondary-btn" id="cancelQuizBtn">Nanti Dulu</button>
        </div>
      </form>
    `);

    document.getElementById("cancelQuizBtn")?.addEventListener("click", closeModal);
    document.getElementById("quizForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const answers = {};
      let unanswered = 0;

      questions.forEach(q => {
        const checked = document.querySelector(`input[name="q_${q.id}"]:checked`);
        if (!checked) {
          unanswered++;
        } else {
          answers[q.id] = Number(checked.value);
        }
      });

      if (unanswered > 0) {
        return showToast(`Masih ada ${unanswered} pertanyaan yang belum dijawab.`, "error");
      }

      const submitBtn = document.getElementById("submitQuizBtn");
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Menilai jawaban di server...";
      }

      try {
        const { data: evalData, error: evalErr } = await supabase.rpc("submit_quiz_attempt", {
          p_quiz_id: quizId,
          p_answers: answers,
          p_quiz_type: quizType
        });

        if (evalErr) throw evalErr;

        if (evalData?.result) {
          appState.quizResults.push(evalData.result);
        }

        closeModal();
        renderQuizEvaluationResult(evalData);
        render();
        showToast("Hasil kuis berhasil disimpan ke Supabase!", "success");
      } catch (err) {
        showToast(formatSupabaseError(err, "Gagal mengirim jawaban kuis."), "error");
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Kirim Jawaban & Periksa Hasil →";
        }
      }
    });
  } catch (err) {
    closeModal();
    showToast(formatSupabaseError(err, "Gagal memuat soal kuis."), "error");
  }
}

async function startTopicQuiz(materialId) {
  const mat = materialById(materialId);
  if (!mat) return;
  const classQuizzes = appState.quizzes.filter(q => q.class_id === mat.class_id);
  const targetQuiz = classQuizzes[0] || appState.quizzes[0];
  if (!targetQuiz) {
    return showToast("Belum ada kuis pada kelas untuk topik ini.", "error");
  }
  await startQuizById(targetQuiz.id, "practice", materialId);
}

function renderQuizEvaluationResult(evalData) {
  const result = evalData?.result;
  const reviews = evalData?.reviews || [];
  if (!result) return;

  const topicEntries = Object.entries(result.topic_scores || {});
  const topicRows = topicEntries.map(([matId, s]) => {
    const m = matId !== "general" ? materialById(matId) : null;
    const pct = scorePct(s.correct, s.total);
    return `
      <div class="task-row">
        <div class="topic-symbol" style="background:${esc(m?.color || "#fce1ed")}">${esc(m?.icon || "◇")}</div>
        <div class="task-info">
          <strong>${esc(m?.title || "Materi Umum")}</strong>
          <small>${s.correct} dari ${s.total} butir benar</small>
        </div>
        <span class="pill ${pct >= 80 ? "green" : pct >= 60 ? "purple" : "pink"}">${pct}%</span>
      </div>
    `;
  }).join("");

  const reviewRows = reviews.map((rev, idx) => `
    <div class="message-item" style="border-color:${rev.is_correct ? "#b3ebcf" : "#ffd4e0"};background:${rev.is_correct ? "#f6fdf9" : "#fff9fb"}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px">
        <strong>Soal #${idx + 1}: ${esc(rev.question)}</strong>
        <span class="pill ${rev.is_correct ? "green" : "pink"}">${rev.is_correct ? "✓ Benar" : "✕ Kurang Tepat"}</span>
      </div>
      ${rev.explanation ? `<p style="margin:4px 0 0;font-size:11.5px;color:#5a4a56"><strong>Pembahasan:</strong> ${esc(rev.explanation)}</p>` : ""}
    </div>
  `).join("");

  openModal(`
    <div class="quiz-result">
      <p class="eyebrow">Hasil Evaluasi Kuis Selesai</p>
      <div class="result-score">${result.score}<small>%</small></div>
      <p class="result-message">
        Kamu menjawab ${result.total_correct} dari ${result.total_questions} pertanyaan dengan benar.
      </p>
    </div>

    ${topicRows ? `
      <div class="divider"></div>
      <h3 style="font:800 14px Manrope">Rincian Nilai per Topik</h3>
      <div class="topic-list">${topicRows}</div>
    ` : ""}

    ${reviewRows ? `
      <div class="divider"></div>
      <h3 style="font:800 14px Manrope;margin-bottom:10px">Pembahasan Jawaban</h3>
      ${reviewRows}
    ` : ""}

    <div class="button-row" style="margin-top:19px">
      <button class="primary-btn" id="viewProgressAfterQuiz" type="button">Lihat Perkembangan</button>
      <button class="secondary-btn" id="viewDashboardAfterQuiz" type="button">Kembali ke Beranda</button>
    </div>
  `, true);

  document.getElementById("viewProgressAfterQuiz")?.addEventListener("click", () => {
    closeModal();
    setPage("progress");
  });
  document.getElementById("viewDashboardAfterQuiz")?.addEventListener("click", () => {
    closeModal();
    setPage("dashboard");
  });
}

/* ==========================================================================
   MAIN RENDER & EVENT BINDING
   ========================================================================== */

function render() {
  const scopeEl = document.getElementById("breadcrumbScope");
  if (scopeEl) scopeEl.textContent = "Ruang Belajarmu";

  const breadcrumbNames = {
    dashboard: "Beranda",
    classes: "Kelas & Materi",
    tasks: "Tugas & Kuis",
    progress: "Perkembanganku",
    help: "Tanya Pengajar"
  };
  const currentBread = document.getElementById("breadcrumbCurrent");
  if (currentBread) currentBread.textContent = breadcrumbNames[appState.currentPage] || "Beranda";

  // Update sidebar nav active states & badge
  document.querySelectorAll("#navMenu .nav-item").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === appState.currentPage);
  });

  const answeredCount = appState.consultations.filter(c => c.status === "answered").length;
  const badge = document.getElementById("navHelpBadge");
  if (badge) {
    badge.style.display = answeredCount > 0 ? "inline-block" : "none";
    badge.textContent = String(answeredCount);
  }

  const content = document.getElementById("content");
  if (!content) return;

  if (appState.loading) {
    content.innerHTML = renderLoadingState();
    return;
  }

  const pages = {
    dashboard: renderDashboard,
    classes: renderClasses,
    tasks: renderTasks,
    progress: renderProgress,
    help: renderHelp
  };

  content.innerHTML = (pages[appState.currentPage] || renderDashboard)();
  bindDynamicEvents();
}

function bindDynamicEvents() {
  document.querySelectorAll("[data-page]").forEach(el => {
    el.addEventListener("click", () => setPage(el.dataset.page));
  });

  document.querySelectorAll("[data-action]").forEach(el => {
    el.addEventListener("click", () => {
      const action = el.dataset.action;
      const id = el.dataset.id;
      if (action === "read-topic") launchMaterialReader(id);
      if (action === "open-topic") openTopicSummary(id);
      if (action === "open-class") openClassModal(id);
      if (action === "open-join-class") openJoinClassModal();
      if (action === "submit-assignment") openAssignmentModal(id);
      if (action === "start-quiz") startQuizById(id, el.dataset.quizType || "practice");
      if (action === "start-topic-quiz") startTopicQuiz(id);
    });
  });

  document.getElementById("retryLoadBtn")?.addEventListener("click", () => loadStudentData());

  // Pencarian kelas & materi
  const searchInput = document.getElementById("classSearch");
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      appState.searchQuery = searchInput.value;
      render();
      // Pertahankan fokus pada input pencarian setelah re-render
      const refreshed = document.getElementById("classSearch");
      if (refreshed) {
        refreshed.focus();
        const len = refreshed.value.length;
        refreshed.setSelectionRange(len, len);
      }
    });
  }

  document.getElementById("clearSearch")?.addEventListener("click", () => {
    appState.searchQuery = "";
    appState.activeClassFilter = "all";
    render();
  });

  document.querySelectorAll("[data-class-filter]").forEach(btn => {
    btn.addEventListener("click", () => {
      appState.activeClassFilter = btn.dataset.classFilter;
      render();
    });
  });

  // Gabung kelas dengan kode
  document.getElementById("joinClassForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("joinClassCodeInput");
    const btn = document.getElementById("joinClassSubmitBtn");
    const code = input?.value.trim();
    if (!code) return;

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Memproses...";
    }
    try {
      const { data: joinedClass, error } = await supabase.rpc("join_class_by_code", {
        p_class_code: code
      });
      if (error) throw error;
      showToast(`Berhasil bergabung ke kelas "${joinedClass?.class_name || code}"!`, "success");
      await loadStudentData({ silent: true });
    } catch (err) {
      showToast(formatSupabaseError(err, "Kode kelas tidak valid."), "error");
      if (btn) {
        btn.disabled = false;
        btn.textContent = "+ Gabung Kelas";
      }
    }
  });

  // Sinkronkan pilihan topik dengan pengajar terkait
  document.getElementById("helpTopic")?.addEventListener("change", (e) => {
    const opt = e.target.selectedOptions[0];
    const teacherId = opt?.dataset?.teacherId;
    const teacherSel = document.getElementById("helpTeacher");
    if (teacherId && teacherSel) {
      const hasOption = [...teacherSel.options].some(o => o.value === teacherId);
      if (hasOption) teacherSel.value = teacherId;
    }
  });

  // Kirim konsultasi ke pengajar
  document.getElementById("helpForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const teacherId = document.getElementById("helpTeacher")?.value;
    const materialSelect = document.getElementById("helpTopic");
    const materialId = materialSelect?.value || null;
    const selectedOpt = materialSelect?.selectedOptions[0];
    const classId = selectedOpt?.dataset?.classId || null;
    const topicName = materialId ? (materialById(materialId)?.title || "Umum") : "Umum";
    const question = document.getElementById("helpText")?.value.trim();

    if (!question || question.length < 8) {
      return showToast("Tuliskan pertanyaan minimal 8 karakter agar pengajar mudah memahami.", "error");
    }

    const submitBtn = document.getElementById("helpSubmitBtn");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Mengirim...";
    }

    try {
      const { data: inserted, error } = await supabase
        .from("consultations")
        .insert({
          student_id: appState.profile.id,
          teacher_id: teacherId,
          class_id: classId,
          material_id: materialId,
          topic_name: topicName,
          question,
          status: "pending"
        })
        .select("*")
        .single();

      if (error) throw error;
      appState.consultations.push(inserted);
      render();
      showToast("Pertanyaanmu berhasil terkirim ke pengajar!", "success");
    } catch (err) {
      showToast(formatSupabaseError(err, "Gagal mengirim pertanyaan."), "error");
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Kirim Pertanyaan ke Pengajar →";
      }
    }
  });
}

/* ==========================================================================
   BOOTSTRAP
   ========================================================================== */

async function initStudentApp() {
  bindGlobalModalAndShellListeners({
    onLogout: async () => {
      if (realtimeChannel && supabase) {
        await supabase.removeChannel(realtimeChannel);
      }
    }
  });

  document.querySelectorAll("#navMenu .nav-item").forEach(btn => {
    btn.addEventListener("click", () => setPage(btn.dataset.page));
  });
  document.querySelector(".brand")?.addEventListener("click", (e) => {
    e.preventDefault();
    setPage("dashboard");
  });

  const openProfile = () => {
    if (!appState.profile) return;
    openProfileModal(appState.profile, {
      onProfileUpdated: (updated) => {
        appState.profile = updated;
        render();
      }
    });
  };
  document.getElementById("openProfileBtn")?.addEventListener("click", openProfile);
  document.getElementById("topbarProfileBtn")?.addEventListener("click", openProfile);
  document.getElementById("refreshDataBtn")?.addEventListener("click", () => {
    loadStudentData();
    showToast("Menyegarkan data dari Supabase...");
  });

  const authResult = await requireRoleAuth("student", {
    onStatus: (msg) => setAuthGateMessage(msg, true),
    onRoleVerified: (freshProfile) => {
      appState.profile = freshProfile;
      updateSidebarProfile(freshProfile);
    },
    onError: (msg) => {
      setAuthGateMessage(msg, true);
    }
  });

  if (!authResult) return;

  appState.profile = authResult.profile;
  updateSidebarProfile(authResult.profile);
  setAuthGateMessage("", false);

  await loadStudentData();
  subscribeStudentRealtime();
}

initStudentApp();

