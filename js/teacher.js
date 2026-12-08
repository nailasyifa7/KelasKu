// ============================================================================
// KelasKu — Aplikasi Pengajar (teacher.html)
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
  searchQuery: "",
  activeTaskTab: "questions", // "questions" | "assignments"
  activeStatusFilter: "all",
  activeHelpFilter: "all",
  loading: true,
  error: null,
  classes: [],
  classMembers: [], // { id, class_id, student_id, joined_at }
  studentsById: {},
  materials: [],
  assignments: [],
  submissions: [],
  quizzes: [],
  questions: [],
  quizResults: [],
  consultations: [],
  announcements: [],
  feedbackList: []
};

let realtimeChannel = null;
let reloadTimer = null;

/* ==========================================================================
   STARTER CURRICULUM DATA (Opsional untuk Pengajar Baru)
   ========================================================================== */

function getStarterCurriculumPayload() {
  return {
    classes: [
      {
        key: "class1",
        class_name: "Dasar Pemrograman",
        description: "Memahami konsep logika inti: variabel, perulangan, dan percabangan kode.",
        class_code: `DP-${String(Date.now()).slice(-4)}`,
        icon: "⌘",
        color: "#fce1ed"
      },
      {
        key: "class2",
        class_name: "Logika Informatika",
        description: "Berlatih menyusun cara berpikir komputasional dan diagram alir algoritma.",
        class_code: `LI-${String(Date.now() + 1).slice(-4)}`,
        icon: "✳",
        color: "#eae5ff"
      },
      {
        key: "class3",
        class_name: "Pengembangan Web",
        description: "Mengenal arsitektur HTML semantik, estetika CSS modern, dan interaksi JS.",
        class_code: `PW-${String(Date.now() + 2).slice(-4)}`,
        icon: "◇",
        color: "#e1f5ec"
      }
    ],
    materials: [
      {
        key: "variabel",
        classKey: "class1",
        title: "Variabel & Tipe Data",
        description: "Mengenal data, tipe data, dan wadah penyimpanan memori",
        summary: "Variabel adalah nama representasi di memori komputer untuk menyimpan nilai data seperti angka, teks, maupun nilai kebenaran.",
        file_name: "Modul_01_Variabel_Dasar.pdf",
        estimated_time: "5 menit baca",
        icon: "◇",
        color: "#fce1ed",
        chapters: [
          {
            title: "Konsep Dasar & Analogi Kotak Berlabel",
            content: `<p>Dalam dunia pemrograman, <strong>variabel</strong> adalah konsep paling mendasar. Bayangkan variabel sebagai wadah bersekat di memori RAM yang diberi label nama khusus agar nilainya bisa disimpan, diakses, dan diperbarui kapan pun program membutuhkannya.</p><div class="callout-box callout-analogy"><span class="callout-icon">📦</span><div><span class="callout-title">Analogi Nyata: Kotak Sepatu Berlabel</span><p style="margin:0">Kotak bertuliskan <code>"sepatuOlahraga"</code> bisa diisi sepatu lari lalu diganti sepatu basket. Labelnya tetap sama, isinya dinamis.</p></div></div>`
          },
          {
            title: "Tipe Data Utama & Deklarasi Modern",
            content: `<p>Setiap data memiliki tipe: <strong>String</strong> (teks), <strong>Number</strong> (angka), <strong>Boolean</strong> (<code>true</code>/<code>false</code>), dan <strong>Array</strong> (koleksi data).</p><div class="code-box"><div class="code-box-header"><span class="code-lang">JavaScript — Deklarasi Variabel</span><button class="copy-code-btn" data-code="const namaSekolah = 'SMK Negeri 1';\nlet totalSiswa = 28;\nlet isKelasAktif = true;">📋 Salin Kode</button></div><pre><code>const namaSekolah = "SMK Negeri 1";\nlet totalSiswa = 28;\nlet isKelasAktif = true;</code></pre></div>`
          }
        ]
      },
      {
        key: "perulangan",
        classKey: "class1",
        title: "Perulangan Terstruktur (Looping)",
        description: "Mengulang instruksi secara otomatis, terstruktur, & efisien",
        summary: "Perulangan membantu komputer mengeksekusi sekumpulan perintah berulang kali tanpa harus menulis ulang kodenya (prinsip DRY).",
        file_name: "Modul_02_Perulangan_Terstruktur.pdf",
        estimated_time: "7 menit baca",
        icon: "↻",
        color: "#eae5ff",
        chapters: [
          {
            title: "Prinsip DRY & Struktur For Loop",
            content: `<p>Dengan perulangan, kita tidak perlu menulis perintah berulang (<strong>Don't Repeat Yourself</strong>). Gunakan <code>for</code> saat jumlah iterasi sudah diketahui pasti.</p><div class="code-box"><div class="code-box-header"><span class="code-lang">JavaScript — For Loop</span><button class="copy-code-btn" data-code="for (let i = 1; i <= 5; i++) {\n  console.log('Iterasi ke-' + i);\n}">📋 Salin Kode</button></div><pre><code>for (let i = 1; i <= 5; i++) {\n  console.log("Iterasi ke-" + i);\n}</code></pre></div>`
          },
          {
            title: "While Loop & Mencegah Infinite Loop",
            content: `<p>Gunakan <code>while</code> ketika iterasi bergantung pada kondisi. Pastikan variabel kondisi diperbarui agar tidak terjadi <em>infinite loop</em>.</p>`
          }
        ]
      },
      {
        key: "percabangan",
        classKey: "class1",
        title: "Logika Percabangan (Branching)",
        description: "Membuat alur keputusan logika if-else & multi-kondisi",
        summary: "Percabangan membuat program dapat menentukan tindakan berbeda berdasarkan evaluasi kondisi benar atau salah.",
        file_name: "Modul_03_Logika_Percabangan.pdf",
        estimated_time: "7 menit baca",
        icon: "⑂",
        color: "#ffe8d9",
        chapters: [
          {
            title: "Alur Keputusan if, else if, dan else",
            content: `<p>Di balik percabangan selalu ada evaluasi ekspresi boolean (<code>true</code> atau <code>false</code>).</p><div class="code-box"><div class="code-box-header"><span class="code-lang">JavaScript — Penentuan Predikat</span><button class="copy-code-btn" data-code="const nilai = 85;\nif (nilai >= 90) console.log('A');\nelse if (nilai >= 75) console.log('B');\nelse console.log('C');">📋 Salin Kode</button></div><pre><code>const nilai = 85;\nif (nilai >= 90) console.log("A");\nelse if (nilai >= 75) console.log("B");\nelse console.log("C");</code></pre></div>`
          },
          {
            title: "Nested If vs Operator Logika (&& / ||)",
            content: `<p>Gunakan <code>&&</code> jika dua syarat berdiri sejajar. Gunakan <em>nested if</em> jika syarat kedua baru boleh diperiksa setelah syarat pertama lolos.</p>`
          }
        ]
      },
      {
        key: "algoritma_flowchart",
        classKey: "class2",
        title: "Algoritma & Diagram Alir (Flowchart)",
        description: "Menyusun logika komputasional dan diagram pemodelan alur",
        summary: "Diagram alir (flowchart) adalah representasi grafis langkah penyelesaian masalah algoritma dengan simbol standar.",
        file_name: "Modul_LI_01_Algoritma_Flowchart.pdf",
        estimated_time: "6 menit baca",
        icon: "✳",
        color: "#eae5ff",
        chapters: [
          {
            title: "4 Pilar Berpikir Komputasional & Simbol Flowchart",
            content: `<p>Dekomposisi, Pengenalan Pola, Abstraksi, dan Algoritma. Simbol baku: Oval (Terminator), Persegi Panjang (Proses), Belah Ketupat (Decision), Jajar Genjang (Input/Output).</p>`
          }
        ]
      },
      {
        key: "web_semantik",
        classKey: "class3",
        title: "Struktur HTML Semantik & CSS Modern",
        description: "Membangun fondasi web semantik dengan estetika responsif",
        summary: "HTML semantik memberikan makna struktural untuk aksesibilitas dan SEO, dipadukan dengan CSS Flexbox untuk tata letak responsif.",
        file_name: "Modul_PW_01_HTML_CSS_Modern.pdf",
        estimated_time: "6 menit baca",
        icon: "◇",
        color: "#e1f5ec",
        chapters: [
          {
            title: "Tag Semantik HTML5 & CSS Flexbox",
            content: `<p>Gunakan <code>&lt;header&gt;</code>, <code>&lt;nav&gt;</code>, <code>&lt;main&gt;</code>, <code>&lt;article&gt;</code>, dan <code>&lt;footer&gt;</code> agar struktur halaman bermakna jelas.</p>`
          }
        ]
      }
    ],
    questions: [
      { materialKey: "variabel", question: "Dalam pemrograman, variabel digunakan untuk...", options: ["Menyimpan nilai atau data", "Menghapus seluruh program", "Mematikan komputer", "Mengganti sistem operasi"], correct_answer: 0, explanation: "Variabel menjadi tempat penyimpanan nilai di memori yang dapat dipanggil kembali." },
      { materialKey: "variabel", question: "Manakah contoh penamaan variabel yang paling deskriptif dan baik?", options: ["x1", "nilai_total_akhir", "????", "123nama"], correct_answer: 1, explanation: "Nama deskriptif seperti 'nilai_total_akhir' memudahkan pembacaan kode." },
      { materialKey: "perulangan", question: "Perulangan (looping) dalam kode program bertujuan untuk...", options: ["Mengulang eksekusi instruksi tertentu", "Membuat ukuran layar lebih besar", "Menghapus keyboard", "Mengganti kabel monitor"], correct_answer: 0, explanation: "Perulangan menghindari penulisan kode berulang (prinsip DRY)." },
      { materialKey: "perulangan", question: "Jika kondisi berhenti perulangan tidak pernah tercapai, apa yang terjadi?", options: ["Perulangan tak berujung (infinite loop)", "Variabel lokal otomatis terhapus", "Program otomatis selesai", "Input keyboard terkunci"], correct_answer: 0, explanation: "Infinite loop terjadi saat kondisi berhenti selalu bernilai benar." },
      { materialKey: "percabangan", question: "Konsep percabangan (branching) dalam program berfungsi untuk...", options: ["Mengambil keputusan tindakan berdasarkan evaluasi kondisi", "Menyimpan file secara otomatis", "Mengubah resolusi layar", "Mempercepat koneksi internet"], correct_answer: 0, explanation: "Percabangan memilih jalur instruksi berdasarkan nilai logika true/false." },
      { materialKey: "percabangan", question: "Dalam percabangan bersarang (nested if), kondisi kedua dievaluasi hanya jika...", options: ["Kondisi pada if terluar bernilai benar", "Semua kondisi sebelumnya salah", "Komputer sedang restart", "Tidak ada variabel aktif"], correct_answer: 0, explanation: "Nested if berada di dalam blok kondisi induk sehingga dievaluasi bila induk bernilai true." }
    ]
  };
}

async function seedStarterCurriculum() {
  const teacherId = appState.profile.id;
  const payload = getStarterCurriculumPayload();

  const { data: insertedClasses, error: clsErr } = await supabase
    .from("classes")
    .insert(payload.classes.map(c => ({
      class_name: c.class_name,
      description: c.description,
      class_code: c.class_code,
      icon: c.icon,
      color: c.color,
      teacher_id: teacherId
    })))
    .select("*");
  if (clsErr) throw clsErr;

  const classByKey = {};
  payload.classes.forEach((c, idx) => {
    classByKey[c.key] = insertedClasses[idx];
  });

  const { data: insertedMaterials, error: matErr } = await supabase
    .from("materials")
    .insert(payload.materials.map(m => ({
      class_id: classByKey[m.classKey].id,
      title: m.title,
      description: m.description,
      content: m.summary,
      summary: m.summary,
      file_name: m.file_name,
      estimated_time: m.estimated_time,
      icon: m.icon,
      color: m.color,
      chapters: m.chapters,
      teacher_id: teacherId
    })))
    .select("*");
  if (matErr) throw matErr;

  const matByKey = {};
  payload.materials.forEach((m, idx) => {
    matByKey[m.key] = insertedMaterials[idx];
  });

  const dpClass = classByKey.class1;
  const { data: createdQuiz, error: qzErr } = await supabase
    .from("quizzes")
    .insert({
      class_id: dpClass.id,
      title: "Kuis Diagnostik & Latihan Dasar Pemrograman",
      quiz_type: "practice",
      teacher_id: teacherId
    })
    .select("*")
    .single();
  if (qzErr) throw qzErr;

  const { error: qErr } = await supabase.from("questions").insert(
    payload.questions.map(q => ({
      quiz_id: createdQuiz.id,
      material_id: matByKey[q.materialKey]?.id || null,
      question: q.question,
      options: q.options,
      correct_answer: q.correct_answer,
      explanation: q.explanation
    }))
  );
  if (qErr) throw qErr;

  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString();
  const { error: asgErr } = await supabase.from("assignments").insert([
    {
      class_id: dpClass.id,
      title: "Ringkasan & Analisis Logika Percabangan",
      description: "Tuliskan perbedaan penggunaan operator && dan nested-if beserta contoh kasus nyata.",
      deadline: nextWeek,
      status: "Direkomendasikan",
      teacher_id: teacherId
    },
    {
      class_id: dpClass.id,
      title: "Refleksi Pemahaman Konsep Loop",
      description: "Jelaskan bagaimana cara mencegah infinite loop pada struktur while-loop.",
      deadline: nextWeek,
      status: "Opsional",
      teacher_id: teacherId
    }
  ]);
  if (asgErr) throw asgErr;

  const { error: ancErr } = await supabase.from("announcements").insert({
    teacher_id: teacherId,
    class_id: dpClass.id,
    title: "Selamat Datang di Kelas Dasar Pemrograman!",
    content: `Bagikan kode kelas ${dpClass.class_code} kepada peserta didik agar mereka dapat bergabung dan mulai mengakses modul materi.`
  });
  if (ancErr) throw ancErr;
}

/* ==========================================================================
   DATA LOADING & REALTIME SYNC
   ========================================================================== */

async function loadTeacherData({ silent = false } = {}) {
  if (!appState.profile) return;
  if (!silent) {
    appState.loading = true;
    appState.error = null;
    render();
  }

  try {
    const teacherId = appState.profile.id;

    // 1. Kelas, materi, tugas, kuis, pengumuman, konsultasi, feedback milik pengajar ini
    const [clsRes, matRes, asgRes, qzRes, conRes, ancRes, fbRes] = await Promise.all([
      supabase.from("classes").select("*").eq("teacher_id", teacherId).order("created_at", { ascending: true }),
      supabase.from("materials").select("*").eq("teacher_id", teacherId).order("created_at", { ascending: true }),
      supabase.from("assignments").select("*").eq("teacher_id", teacherId).order("created_at", { ascending: false }),
      supabase.from("quizzes").select("*").eq("teacher_id", teacherId).order("created_at", { ascending: true }),
      supabase.from("consultations").select("*").eq("teacher_id", teacherId).order("created_at", { ascending: true }),
      supabase.from("announcements").select("*").eq("teacher_id", teacherId).order("created_at", { ascending: false }),
      supabase.from("feedback").select("*").eq("teacher_id", teacherId).order("created_at", { ascending: false })
    ]);

    for (const r of [clsRes, matRes, asgRes, qzRes, conRes, ancRes, fbRes]) {
      if (r.error) throw r.error;
    }

    const classes = clsRes.data || [];
    const assignments = asgRes.data || [];
    const quizzes = qzRes.data || [];
    const consultations = conRes.data || [];

    const classIds = classes.map(c => c.id);
    const assignmentIds = assignments.map(a => a.id);
    const quizIds = quizzes.map(q => q.id);

    // 2. Anggota kelas, pengumpulan tugas, soal bank soal, dan hasil kuis
    let classMembers = [];
    let submissions = [];
    let questions = [];
    let quizResults = [];

    const [memRes, subRes, qRes, resRes] = await Promise.all([
      classIds.length
        ? supabase.from("class_members").select("*").in("class_id", classIds)
        : Promise.resolve({ data: [], error: null }),
      assignmentIds.length
        ? supabase.from("submissions").select("*").in("assignment_id", assignmentIds)
        : Promise.resolve({ data: [], error: null }),
      quizIds.length
        ? supabase.from("questions").select("*").in("quiz_id", quizIds).order("created_at", { ascending: true })
        : Promise.resolve({ data: [], error: null }),
      quizIds.length
        ? supabase.from("quiz_results").select("*").in("quiz_id", quizIds).order("completed_at", { ascending: true })
        : Promise.resolve({ data: [], error: null })
    ]);

    for (const r of [memRes, subRes, qRes, resRes]) {
      if (r.error) throw r.error;
    }

    classMembers = memRes.data || [];
    submissions = subRes.data || [];
    questions = qRes.data || [];
    quizResults = resRes.data || [];

    // 3. Profil seluruh siswa yang terlibat (anggota kelas / pengirim konsultasi / peserta kuis)
    const studentIds = Array.from(new Set([
      ...classMembers.map(m => m.student_id),
      ...consultations.map(c => c.student_id),
      ...quizResults.map(r => r.student_id),
      ...submissions.map(s => s.student_id)
    ].filter(Boolean)));

    const studentsById = {};
    if (studentIds.length > 0) {
      const { data: studentProfiles, error: stErr } = await supabase
        .from("profiles")
        .select("id, full_name, email, avatar_url, role, created_at")
        .in("id", studentIds);
      if (stErr) throw stErr;
      (studentProfiles || []).forEach(sp => {
        studentsById[sp.id] = sp;
      });
    }

    appState.classes = classes;
    appState.classMembers = classMembers;
    appState.studentsById = studentsById;
    appState.materials = matRes.data || [];
    appState.assignments = assignments;
    appState.submissions = submissions;
    appState.quizzes = quizzes;
    appState.questions = questions;
    appState.quizResults = quizResults;
    appState.consultations = consultations;
    appState.announcements = ancRes.data || [];
    appState.feedbackList = fbRes.data || [];
    appState.loading = false;
    appState.error = null;
  } catch (err) {
    console.error("Gagal memuat data pengajar:", err);
    appState.loading = false;
    appState.error = formatSupabaseError(err, "Gagal memuat data pengajar dari Supabase.");
  }

  render();
}

function scheduleRealtimeReload() {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => {
    loadTeacherData({ silent: true });
  }, 350);
}

function subscribeTeacherRealtime() {
  if (!supabase || !appState.profile) return;
  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
  }
  const teacherId = appState.profile.id;

  realtimeChannel = supabase
    .channel(`teacher-sync-${teacherId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "class_members" }, scheduleRealtimeReload)
    .on("postgres_changes", { event: "*", schema: "public", table: "submissions" }, scheduleRealtimeReload)
    .on("postgres_changes", { event: "*", schema: "public", table: "quiz_results" }, scheduleRealtimeReload)
    .on("postgres_changes", { event: "*", schema: "public", table: "consultations", filter: `teacher_id=eq.${teacherId}` }, scheduleRealtimeReload)
    .on("postgres_changes", { event: "*", schema: "public", table: "classes", filter: `teacher_id=eq.${teacherId}` }, scheduleRealtimeReload)
    .on("postgres_changes", { event: "*", schema: "public", table: "materials", filter: `teacher_id=eq.${teacherId}` }, scheduleRealtimeReload)
    .on("postgres_changes", { event: "*", schema: "public", table: "assignments", filter: `teacher_id=eq.${teacherId}` }, scheduleRealtimeReload)
    .subscribe();
}

/* ==========================================================================
   COMPUTED ANALYTICS & GRADEBOOK HELPERS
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

function getUniqueEnrolledStudents() {
  const uniqueIds = Array.from(new Set(appState.classMembers.map(m => m.student_id)));
  return uniqueIds.map(id => appState.studentsById[id]).filter(Boolean);
}

function computeMaterialMastery(materialId) {
  let totalCorrect = 0;
  let totalQ = 0;
  appState.quizResults.forEach(r => {
    const s = r.topic_scores?.[materialId];
    if (s && s.total > 0) {
      totalCorrect += Number(s.correct || 0);
      totalQ += Number(s.total || 0);
    }
  });
  if (totalQ === 0) return null;
  return scorePct(totalCorrect, totalQ);
}

function computeStudentAnalytics(studentId) {
  const results = appState.quizResults.filter(r => r.student_id === studentId);
  const initialResults = results.filter(r => r.quiz_type === "initial");
  const practiceResults = results.filter(r => r.quiz_type === "practice");

  const topicScores = {};
  results.forEach(r => {
    Object.entries(r.topic_scores || {}).forEach(([matId, s]) => {
      if (s && s.total > 0) {
        topicScores[matId] = scorePct(s.correct, s.total);
      }
    });
  });

  const latestResult = results[results.length - 1] || null;
  const overall = results.length
    ? Math.round(results.reduce((acc, r) => acc + Number(r.score || 0), 0) / results.length)
    : null;

  const initialAvg = initialResults.length
    ? Math.round(initialResults.reduce((acc, r) => acc + Number(r.score || 0), 0) / initialResults.length)
    : null;
  const practiceAvg = practiceResults.length
    ? Math.round(practiceResults.reduce((acc, r) => acc + Number(r.score || 0), 0) / practiceResults.length)
    : null;

  let status = "Belum ada kuis";
  if (overall !== null) {
    if (overall >= 80) status = "Hasil konsisten";
    else if (initialAvg !== null && practiceAvg !== null && practiceAvg > initialAvg) status = "Ada perkembangan";
    else if (overall >= 60) status = "Ada perkembangan";
    else status = "Perlu bimbingan";
  }

  const latestFeedback = appState.feedbackList.find(f => f.student_id === studentId) || null;
  const studentSubs = appState.submissions.filter(s => s.student_id === studentId);

  return {
    results,
    latestResult,
    topicScores,
    overall,
    initialAvg,
    practiceAvg,
    status,
    latestFeedback,
    submissionsCount: studentSubs.length
  };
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
      <strong style="display:block;font-size:15px">Memuat data Ruang Pengajar dari Supabase...</strong>
      <p class="muted small" style="margin-top:6px">Menyelaraskan kelas, materi, bank soal, tugas, dan konsultasi siswa.</p>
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

function renderStarterSeedCard() {
  return `
    <section class="card card-pad" style="background:linear-gradient(135deg,#f6f3ff,#fff5fa);border-color:#e2d8f8;margin-bottom:19px">
      <div class="card-heading" style="margin-bottom:8px">
        <div>
          <h2>Mulai Cepat Kurikulum KelasKu</h2>
          <p>Anda belum memiliki kelas di database. Muat paket kurikulum awal (3 kelas, 5 modul lengkap multi-bab, bank soal, dan tugas contoh) langsung ke akun Anda, atau buat kelas sendiri secara manual.</p>
        </div>
        <span class="pill purple">Opsional</span>
      </div>
      <div class="button-row">
        <button class="primary-btn" id="seedStarterBtn" type="button">✨ Muat Paket Kurikulum Awal KelasKu</button>
        <button class="secondary-btn" data-action="create-class" type="button">+ Buat Kelas Baru Manual</button>
      </div>
    </section>
  `;
}

function renderDashboard() {
  const teacherName = appState.profile?.full_name || "Pengajar";
  const enrolledStudents = getUniqueEnrolledStudents();
  const pendingConsults = appState.consultations.filter(c => c.status === "pending");

  const avgScore = appState.quizResults.length
    ? Math.round(appState.quizResults.reduce((acc, r) => acc + Number(r.score || 0), 0) / appState.quizResults.length)
    : null;

  const materialMasteries = appState.materials.map(m => ({
    material: m,
    rate: computeMaterialMastery(m.id)
  }));
  const lowestTopic = [...materialMasteries]
    .filter(x => x.rate !== null)
    .sort((a, b) => a.rate - b.rate)[0] || null;

  return `
    ${renderErrorBanner()}

    <!-- Banner Sambutan Pengajar -->
    <section class="welcome-banner" style="background: linear-gradient(115deg, #f3f0ff 0%, #fff4f9 60%, #eaf8f1 100%); border-color:#e4daf5;">
      <div class="welcome-copy">
        <p class="eyebrow" style="color:#7762c9">${esc(formatTodayBanner())} · ${esc(teacherName)}</p>
        <h2>Selamat datang di Ruang Pengajar! <span>👩‍🏫</span></h2>
        <p>Kelola kelas, susun materi modul multi-bab, kelola bank soal dan tugas, pantau perkembangan peserta didik, serta jawab konsultasi langsung.</p>
        <div class="button-row">
          <button class="primary-btn" data-action="create-topic">+ Tambah Materi Baru</button>
          <button class="secondary-btn" data-action="create-question">+ Buat Soal Kuis</button>
          <button class="soft-btn" data-page="help">
            Kotak Tanya Siswa ${pendingConsults.length > 0 ? `(${pendingConsults.length} Baru)` : ""}
          </button>
        </div>
      </div>
      <div class="welcome-art" style="background:linear-gradient(145deg, #c4b5fd, #8b5cf6)">✎</div>
    </section>

    ${appState.classes.length === 0 ? renderStarterSeedCard() : ""}

    <!-- KPI Pengajar -->
    <div class="grid stats-grid">
      ${statCard("👥", "purple", "Total Peserta Didik", `${enrolledStudents.length} Siswa`, `Tersebar di ${appState.classes.length} kelas`)}
      ${statCard("↗", "mint", "Rata-rata Skor Kuis", avgScore === null ? "—" : `${avgScore}%`, `${appState.quizResults.length} percobaan kuis tersimpan`)}
      ${statCard("♡", "pink", "Pertanyaan Masuk", `${pendingConsults.length} Menunggu`, "Perlu balasan pengajar")}
    </div>

    <div class="grid dashboard-grid">
      <div class="grid">
        <!-- Penguasaan Materi per Topik -->
        <section class="card card-pad">
          <div class="card-heading">
            <div>
              <h2>Penguasaan Materi per Topik</h2>
              <p>Rata-rata capaian siswa berdasarkan hasil kuis di Supabase</p>
            </div>
            <button class="text-btn" data-page="classes">Kelola Materi →</button>
          </div>
          ${appState.materials.length ? `
            <div class="topic-list">
              ${materialMasteries.slice(0, 6).map(({ material: m, rate }) => `
                <div class="topic-item">
                  <div class="topic-symbol" style="background:${esc(m.color || "#fce1ed")}">${esc(m.icon || "✦")}</div>
                  <div class="topic-main">
                    <strong>${esc(m.title)}</strong>
                    <p>${esc(m.description)}</p>
                    <div class="progress-track" style="margin-top:7px;max-width:240px">
                      <div class="progress-fill" style="width:${rate ?? 0}%"></div>
                    </div>
                  </div>
                  <div class="topic-right">
                    <div class="topic-score">${rate === null ? "Belum ada data" : `${rate}% Rerata`}</div>
                    <span class="pill ${rate === null ? "purple" : rate >= 80 ? "green" : rate >= 65 ? "purple" : "pink"}">
                      ${rate === null ? "Menunggu Kuis" : rate >= 80 ? "Tuntas" : rate >= 65 ? "Cukup" : "Perlu Remedial"}
                    </span>
                    <div style="margin-top:7px">
                      <button class="text-btn" data-action="edit-topic" data-id="${m.id}">Edit Materi</button>
                    </div>
                  </div>
                </div>
              `).join("")}
            </div>
          ` : `
            <div class="empty-state">Belum ada materi pembelajaran. Tambahkan kelas &amp; materi untuk mulai memantau topik.</div>
          `}
        </section>

        <!-- Analisis Diagnostik Kelas -->
        <section class="card card-pad">
          <div class="card-heading">
            <div>
              <h2>Analisis Diagnostik &amp; Pengumuman</h2>
              <p>Insight pengajaran berbasis data evaluasi nyata</p>
            </div>
            <span class="pill pink">${lowestTopic && lowestTopic.rate < 70 ? "Perlu Intervensi" : "Ringkasan"}</span>
          </div>
          <div class="notice">
            ${lowestTopic
              ? `Topik <strong>${esc(lowestTopic.material.title)}</strong> saat ini memiliki rata-rata capaian <strong>${lowestTopic.rate}%</strong>. ${lowestTopic.rate < 70 ? "Disarankan membuat pengumuman tips belajar atau menambah soal latihan." : "Capaian kelas pada topik ini tergolong baik."}`
              : "Belum ada hasil kuis siswa. Setelah siswa mengerjakan kuis, analisis topik tersulit akan tampil otomatis di sini."}
          </div>
          <div class="divider"></div>
          <div class="button-row">
            <button class="primary-btn btn-sm" data-action="broadcast-tip">+ Buat Pengumuman Kelas</button>
            <button class="secondary-btn btn-sm" data-page="progress">Buka Buku Nilai Lengkap</button>
          </div>
        </section>
      </div>

      <div class="grid">
        <!-- Antrean Pertanyaan Siswa -->
        <section class="card card-pad">
          <div class="card-heading">
            <div>
              <h2>Pertanyaan Siswa Terbaru</h2>
              <p>Konsultasi yang membutuhkan respon Anda</p>
            </div>
            <button class="text-btn" data-page="help">Semua (${appState.consultations.length}) →</button>
          </div>
          ${appState.consultations.length ? [...appState.consultations].reverse().slice(0, 4).map(c => {
            const st = appState.studentsById[c.student_id];
            const isAnswered = c.status === "answered";
            return `
              <div class="task-row">
                ${renderAvatar(st, "", 34)}
                <div class="task-info">
                  <strong>${esc(st?.full_name || "Pelajar")} · <span class="muted" style="font-weight:400">${esc(c.topic_name || "Umum")}</span></strong>
                  <small style="line-height:1.4">${esc(c.question.slice(0, 80))}${c.question.length > 80 ? "..." : ""}</small>
                </div>
                <div>
                  ${isAnswered
                    ? `<span class="pill green">Dijawab</span>`
                    : `<button class="primary-btn btn-sm" data-action="reply-help" data-id="${c.id}">Balas</button>`}
                </div>
              </div>
            `;
          }).join("") : `
            <div class="empty-state" style="padding:20px">Belum ada pertanyaan konsultasi dari siswa.</div>
          `}
        </section>

        <!-- Status Evaluasi & Bank Soal -->
        <section class="card card-pad">
          <div class="card-heading">
            <div>
              <h2>Status Tugas &amp; Bank Soal</h2>
              <p>Ringkasan evaluasi aktif</p>
            </div>
            <span class="pill purple">${appState.questions.length} Soal Aktif</span>
          </div>
          <div class="task-row">
            <div class="task-check">✓</div>
            <div class="task-info">
              <strong>${appState.quizzes.length} Kuis &amp; ${appState.assignments.length} Tugas</strong>
              <small>${appState.submissions.length} pengumpulan tugas · ${appState.quizResults.length} hasil kuis</small>
            </div>
            <span class="pill green">Terhubung</span>
          </div>
          <div class="divider"></div>
          <div class="button-row">
            <button class="primary-btn" data-page="tasks">Kelola Bank Soal</button>
            <button class="secondary-btn" data-action="create-question">+ Tambah Butir Soal</button>
          </div>
        </section>
      </div>
    </div>
  `;
}

function renderClasses() {
  const q = appState.searchQuery.trim().toLowerCase();
  const filteredClasses = appState.classes.filter(c => {
    if (!q) return true;
    return `${c.class_name} ${c.description} ${c.class_code}`.toLowerCase().includes(q);
  });
  const filteredMaterials = appState.materials.filter(m => {
    const cls = classById(m.class_id);
    if (!q) return true;
    return `${m.title} ${m.description} ${cls?.class_name || ""}`.toLowerCase().includes(q);
  });

  return `
    ${renderErrorBanner()}

    ${header(
      "Ruang Pengajar",
      "Manajemen Kelas & Bahan Ajar",
      "Buat dan kelola kelas, bagikan kode kelas ke pelajar, susun modul materi multi-bab, dan pantau daftar siswa terdaftar.",
      `
      <div class="button-row">
        <button class="primary-btn" data-action="create-topic">+ Tambah Materi Baru</button>
        <button class="secondary-btn" data-action="create-class">+ Buat Kelas Baru</button>
      </div>
      `
    )}

    ${appState.classes.length === 0 ? renderStarterSeedCard() : ""}

    <div class="searchbar">
      <input id="classSearch" value="${esc(appState.searchQuery)}" placeholder="Cari nama kelas, kode kelas, atau topik materi..." aria-label="Cari kelas">
      <button class="secondary-btn" id="clearSearch" type="button">Bersihkan</button>
    </div>

    ${filteredClasses.length ? `
      <div class="grid class-grid" id="classGrid">
        ${filteredClasses.map(c => {
          const memberCount = appState.classMembers.filter(m => m.class_id === c.id).length;
          const matCount = appState.materials.filter(m => m.class_id === c.id).length;
          return `
            <article class="card class-card" style="--accent:${esc(c.color || "#fce1ed")}">
              <div class="class-symbol">${esc(c.icon || "⌘")}</div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                <span class="pill purple" style="font-size:10px" title="Bagikan kode ini ke pelajar">Kode: ${esc(c.class_code)}</span>
                <span class="muted small">${memberCount} Siswa</span>
              </div>
              <h3 style="margin-top:8px">${esc(c.class_name)}</h3>
              <p>${esc(c.description)}</p>
              <div class="button-row">
                <button class="primary-btn btn-sm" data-action="view-students" data-id="${c.id}">Daftar Siswa (${memberCount})</button>
                <button class="secondary-btn btn-sm" data-action="edit-class" data-id="${c.id}">Edit</button>
                <button class="danger-btn btn-sm" data-action="delete-class" data-id="${c.id}">Hapus</button>
              </div>
              <div class="class-meta">
                <span>${matCount} Materi</span>
                <span>Pengajar: ${esc(appState.profile?.full_name || "Anda")}</span>
              </div>
            </article>
          `;
        }).join("")}
      </div>
    ` : `
      <div class="empty-state">
        <div class="empty-icon">▤</div>
        Belum ada kelas pembelajaran. Klik <strong>+ Buat Kelas Baru</strong> untuk memulai.
      </div>
    `}

    <section class="section-gap">
      <div class="card card-pad">
        <div class="card-heading">
          <div>
            <h2>Manajemen Materi &amp; Modul Pembelajaran</h2>
            <p>Tambah, edit, atau pratinjau modul materi yang tampil pada akun pelajar</p>
          </div>
          <button class="primary-btn btn-sm" data-action="create-topic">+ Tambah Materi</button>
        </div>
        ${filteredMaterials.length ? `
          <div class="topic-list">
            ${filteredMaterials.map(m => {
              const cls = classById(m.class_id);
              const rate = computeMaterialMastery(m.id);
              return `
                <div class="topic-item">
                  <div class="topic-symbol" style="background:${esc(m.color || "#fce1ed")}">${esc(m.icon || "✦")}</div>
                  <div class="topic-main">
                    <strong>${esc(m.title)}</strong>
                    <p>${esc(m.description)}</p>
                    <small class="muted" style="display:block;margin-top:4px">
                      📄 ${esc(m.file_name || "Modul.pdf")} · ${esc(m.estimated_time || "6 menit baca")} · ${esc(cls?.class_name || "Kelas")} · ${rate === null ? "Belum ada kuis" : `Rerata: ${rate}%`}
                    </small>
                  </div>
                  <div class="topic-right" style="display:flex;gap:7px;align-items:center;flex-wrap:wrap;justify-content:flex-end">
                    <button class="primary-btn btn-sm" data-action="read-topic" data-id="${m.id}">📖 Pratinjau</button>
                    <button class="secondary-btn btn-sm" data-action="edit-topic" data-id="${m.id}">Edit</button>
                    <button class="danger-btn btn-sm" data-action="delete-topic" data-id="${m.id}">Hapus</button>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : `
          <div class="empty-state">Belum ada materi pada kelas Anda.</div>
        `}
      </div>
    </section>
  `;
}

function renderTasks() {
  const tab = appState.activeTaskTab || "questions";

  return `
    ${renderErrorBanner()}

    ${header(
      "Ruang Pengajar",
      "Bank Soal & Manajemen Evaluasi",
      "Kelola kuis dan butir soal pilihan ganda (tambah, edit, hapus), serta terbitkan tugas kelas dan nilai pengumpulan siswa.",
      `
      <div class="button-row">
        <button class="primary-btn" data-action="create-question">+ Tambah Butir Soal</button>
        <button class="secondary-btn" data-action="create-quiz">+ Buat Kuis Baru</button>
        <button class="soft-btn" data-action="create-task">+ Buat Tugas Baru</button>
      </div>
      `
    )}

    <div class="filter-chips">
      <button class="filter-chip ${tab === "questions" ? "active" : ""}" data-task-tab="questions">
        Bank Soal Kuis (${appState.questions.length} Butir · ${appState.quizzes.length} Kuis)
      </button>
      <button class="filter-chip ${tab === "assignments" ? "active" : ""}" data-task-tab="assignments">
        Daftar Tugas Kelas (${appState.assignments.length} Tugas)
      </button>
    </div>

    ${tab === "questions" ? `
      <div class="card card-pad" style="margin-bottom:19px">
        <div class="card-heading">
          <div>
            <h2>Daftar Kuis Aktif</h2>
            <p>Kuis terhubung ke kelas; kunci jawaban soal hanya terlihat oleh pengajar</p>
          </div>
          <button class="secondary-btn btn-sm" data-action="create-quiz">+ Kuis Baru</button>
        </div>
        ${appState.quizzes.length ? `
          <div class="topic-list">
            ${appState.quizzes.map(qz => {
              const cls = classById(qz.class_id);
              const qCount = appState.questions.filter(q => q.quiz_id === qz.id).length;
              return `
                <div class="topic-item">
                  <div class="topic-symbol" style="background:#eae5ff">✎</div>
                  <div class="topic-main">
                    <strong>${esc(qz.title)}</strong>
                    <p>Kelas: ${esc(cls?.class_name || "Kelas")} · Tipe: ${qz.quiz_type === "initial" ? "Diagnostik Awal" : "Kuis Latihan"}</p>
                  </div>
                  <div style="display:flex;gap:7px;align-items:center">
                    <span class="pill purple">${qCount} Soal</span>
                    <button class="danger-btn btn-sm" data-action="delete-quiz" data-id="${qz.id}">Hapus Kuis</button>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : `<div class="empty-state">Belum ada kuis. Klik <strong>+ Buat Kuis Baru</strong> atau langsung tambah soal.</div>`}
      </div>

      <div class="card card-pad">
        <div class="card-heading">
          <div>
            <h2>Daftar Butir Soal Pilihan Ganda</h2>
            <p>Tambah, edit, atau hapus butir soal beserta kunci jawaban dan pembahasannya</p>
          </div>
          <button class="primary-btn btn-sm" data-action="create-question">+ Butir Soal Baru</button>
        </div>
        ${appState.questions.length ? `
          <div class="bank-list">
            ${appState.questions.map((q, idx) => {
              const mat = q.material_id ? materialById(q.material_id) : null;
              const qz = quizById(q.quiz_id);
              const opts = Array.isArray(q.options) ? q.options : [];
              return `
                <article class="bank-card">
                  <div class="bank-card-head">
                    <div style="flex:1">
                      <span class="pill purple" style="margin-bottom:6px">
                        Soal #${idx + 1} · ${esc(qz?.title || "Kuis")}${mat ? ` · ${esc(mat.title)}` : ""}
                      </span>
                      <h3 style="margin:4px 0 6px;font-size:13.5px">${esc(q.question)}</h3>
                    </div>
                    <div style="display:flex;gap:6px;flex-shrink:0">
                      <button class="secondary-btn btn-sm" data-action="edit-question" data-id="${q.id}">Edit</button>
                      <button class="danger-btn btn-sm" data-action="delete-question" data-id="${q.id}">Hapus</button>
                    </div>
                  </div>
                  <div class="bank-options-grid">
                    ${opts.map((opt, oIdx) => `
                      <div class="bank-opt ${oIdx === q.correct_answer ? "is-correct" : ""}">
                        <span>${String.fromCharCode(65 + oIdx)}.</span>
                        <span>${esc(opt)}</span>
                        ${oIdx === q.correct_answer ? `<span style="margin-left:auto">✓ Kunci</span>` : ""}
                      </div>
                    `).join("")}
                  </div>
                  <div class="bank-explanation">
                    <strong>Pembahasan Kunci:</strong> ${esc(q.explanation || "Belum ada penjelasan.")}
                  </div>
                </article>
              `;
            }).join("")}
          </div>
        ` : `<div class="empty-state">Belum ada butir soal di bank soal.</div>`}
      </div>
    ` : `
      <div class="card card-pad">
        <div class="card-heading">
          <div>
            <h2>Penugasan yang Diterbitkan ke Siswa</h2>
            <p>Lihat pengumpulan tugas siswa dan berikan nilai serta feedback</p>
          </div>
          <button class="primary-btn btn-sm" data-action="create-task">+ Terbitkan Tugas</button>
        </div>
        ${appState.assignments.length ? `
          <div class="topic-list">
            ${appState.assignments.map(asg => {
              const cls = classById(asg.class_id);
              const totalClassStudents = appState.classMembers.filter(m => m.class_id === asg.class_id).length;
              const subCount = appState.submissions.filter(s => s.assignment_id === asg.id).length;
              return `
                <div class="topic-item">
                  <div class="topic-symbol" style="background:#fce1ed">✓</div>
                  <div class="topic-main">
                    <strong>${esc(asg.title)}</strong>
                    <p>${esc(asg.description)}</p>
                    <small class="muted">${esc(cls?.class_name || "Kelas")} · Tenggat: ${asg.deadline ? esc(formatDateId(asg.deadline)) : "Fleksibel"}</small>
                  </div>
                  <div class="topic-right" style="display:flex;flex-direction:column;align-items:flex-end;gap:6px">
                    <span class="pill green">${subCount} / ${totalClassStudents} Mengumpulkan</span>
                    <div style="display:flex;gap:6px">
                      <button class="primary-btn btn-sm" data-action="view-task-submissions" data-id="${asg.id}">Pengumpulan &amp; Nilai</button>
                      <button class="danger-btn btn-sm" data-action="delete-task" data-id="${asg.id}">Hapus</button>
                    </div>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : `<div class="empty-state">Belum ada tugas yang diterbitkan.</div>`}
      </div>
    `}
  `;
}

function renderProgress() {
  const enrolledStudents = getUniqueEnrolledStudents();
  const rows = enrolledStudents.map(st => ({
    student: st,
    analytics: computeStudentAnalytics(st.id)
  }));

  const filter = appState.activeStatusFilter || "all";
  let filteredRows = rows;
  if (filter === "remedial") {
    filteredRows = rows.filter(r => r.analytics.status.includes("bimbingan"));
  } else if (filter === "progress") {
    filteredRows = rows.filter(r => r.analytics.status.includes("perkembangan"));
  } else if (filter === "consistent") {
    filteredRows = rows.filter(r => r.analytics.status.includes("konsisten"));
  }

  const allInitial = appState.quizResults.filter(r => r.quiz_type === "initial");
  const allPractice = appState.quizResults.filter(r => r.quiz_type === "practice");
  const avgInitial = allInitial.length ? Math.round(allInitial.reduce((a, r) => a + r.score, 0) / allInitial.length) : null;
  const avgPractice = allPractice.length ? Math.round(allPractice.reduce((a, r) => a + r.score, 0) / allPractice.length) : null;
  const passingCount = rows.filter(r => r.analytics.overall !== null && r.analytics.overall >= 75).length;

  const displayMaterials = appState.materials.slice(0, 4);

  return `
    ${renderErrorBanner()}

    ${header(
      "Ruang Pengajar",
      "Analisis Kelas & Buku Nilai Peserta Didik",
      "Pantau performa evaluasi seluruh siswa secara nyata dari Supabase, berikan umpan balik personal, dan unduh laporan nilai CSV.",
      `
      <div class="button-row">
        <button class="primary-btn btn-sm" id="exportGradesBtn" type="button">📥 Unduh Laporan Nilai (.csv)</button>
      </div>
      `
    )}

    <div class="grid stats-grid">
      ${statCard("📊", "purple", "Rerata Kuis Awal", avgInitial === null ? "—" : `${avgInitial}%`, `${allInitial.length} hasil diagnostik`)}
      ${statCard("🎯", "mint", "Rerata Kuis Latihan", avgPractice === null ? "—" : `${avgPractice}%`, `${allPractice.length} hasil latihan`)}
      ${statCard("✓", "pink", "Ketuntasan (≥75%)", `${passingCount} / ${enrolledStudents.length} Siswa`, enrolledStudents.length ? `${Math.round((passingCount / enrolledStudents.length) * 100)}% siswa tuntas` : "Belum ada siswa")}
    </div>

    <div class="filter-chips">
      <button class="filter-chip ${filter === "all" ? "active" : ""}" data-status-filter="all">Semua Siswa (${rows.length})</button>
      <button class="filter-chip ${filter === "remedial" ? "active" : ""}" data-status-filter="remedial">Perlu Bimbingan</button>
      <button class="filter-chip ${filter === "progress" ? "active" : ""}" data-status-filter="progress">Ada Perkembangan</button>
      <button class="filter-chip ${filter === "consistent" ? "active" : ""}" data-status-filter="consistent">Hasil Konsisten</button>
    </div>

    ${filteredRows.length ? `
      <div class="table-responsive">
        <table class="grade-table">
          <thead>
            <tr>
              <th>Peserta Didik</th>
              ${displayMaterials.map(m => `<th>${esc(m.title.slice(0, 18))}</th>`).join("")}
              <th>Rerata Kuis</th>
              <th>Status</th>
              <th>Tindakan</th>
            </tr>
          </thead>
          <tbody>
            ${filteredRows.map(({ student: st, analytics: an }) => `
              <tr>
                <td>
                  <div class="student-col">
                    ${renderAvatar(st, "", 34)}
                    <div>
                      <strong>${esc(st.full_name || "Pelajar")}</strong>
                      <small class="muted" style="display:block">${esc(st.email)}</small>
                    </div>
                  </div>
                </td>
                ${displayMaterials.map(m => {
                  const sc = an.topicScores[m.id];
                  if (sc === undefined) return `<td><span class="muted small">—</span></td>`;
                  return `<td><span class="score-badge ${sc >= 80 ? "high" : sc >= 60 ? "med" : "low"}">${sc}%</span></td>`;
                }).join("")}
                <td><strong>${an.overall === null ? "—" : `${an.overall}%`}</strong></td>
                <td><span class="pill ${statusClass(an.status)}">${esc(an.status)}</span></td>
                <td>
                  <button class="soft-btn btn-sm" data-action="student-detail" data-id="${st.id}">
                    Umpan Balik ✍️
                  </button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    ` : `
      <div class="empty-state">
        <div class="empty-icon">📊</div>
        ${enrolledStudents.length === 0 ? "Belum ada siswa terdaftar di kelas Anda." : "Tidak ada siswa dalam kategori filter ini."}
      </div>
    `}
  `;
}

function renderHelp() {
  const filter = appState.activeHelpFilter || "all";
  let list = appState.consultations;
  if (filter === "pending") list = list.filter(c => c.status === "pending");
  if (filter === "answered") list = list.filter(c => c.status === "answered");
  const pendingCount = appState.consultations.filter(c => c.status === "pending").length;

  return `
    ${renderErrorBanner()}

    ${header(
      "Ruang Pengajar",
      "Kotak Tanya-Jawab & Pengumuman Kelas",
      "Tanggapi pertanyaan konsultasi siswa dan siarkan pengumuman terbaru ke dashboard pelajar yang relevan.",
      `
      <div class="button-row">
        <button class="primary-btn btn-sm" data-action="broadcast-tip">+ Buat Pengumuman Kelas</button>
      </div>
      `
    )}

    <!-- Pengumuman Aktif -->
    <section class="card card-pad" style="margin-bottom:19px">
      <div class="card-heading">
        <div>
          <h2>Pengumuman Kelas Terkirim</h2>
          <p>Otomatis tampil di dashboard pelajar yang terdaftar</p>
        </div>
        <button class="soft-btn btn-sm" data-action="broadcast-tip">+ Pengumuman Baru</button>
      </div>
      ${appState.announcements.length ? appState.announcements.map(anc => {
        const cls = anc.class_id ? classById(anc.class_id) : null;
        return `
          <div class="message-item" style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
            <div>
              <span class="pill green" style="margin-bottom:5px">${cls ? esc(cls.class_name) : "Semua Kelas Anda"}</span>
              <strong style="display:block">${esc(anc.title)}</strong>
              <p style="margin:4px 0">${esc(anc.content)}</p>
              <small class="muted">${esc(formatDateId(anc.created_at, true))}</small>
            </div>
            <button class="danger-btn btn-sm" data-action="delete-announcement" data-id="${anc.id}">Hapus</button>
          </div>
        `;
      }).join("") : `<p class="muted small" style="margin:0">Belum ada pengumuman yang dikirim.</p>`}
    </section>

    <div class="filter-chips">
      <button class="filter-chip ${filter === "all" ? "active" : ""}" data-help-filter="all">Semua Pertanyaan (${appState.consultations.length})</button>
      <button class="filter-chip ${filter === "pending" ? "active" : ""}" data-help-filter="pending">Menunggu Balasan (${pendingCount})</button>
      <button class="filter-chip ${filter === "answered" ? "active" : ""}" data-help-filter="answered">Sudah Dibalas (${appState.consultations.length - pendingCount})</button>
    </div>

    <div class="card card-pad">
      <div class="card-heading">
        <div>
          <h2>Daftar Pertanyaan Masuk dari Siswa</h2>
          <p>Balasan Anda langsung tersimpan dan tampil di halaman pelajar</p>
        </div>
      </div>

      ${list.length ? [...list].reverse().map(c => {
        const st = appState.studentsById[c.student_id];
        const isAnswered = c.status === "answered" && c.answer;
        return `
          <article class="consult-card">
            <div class="consult-head">
              <div class="consult-user">
                ${renderAvatar(st, "", 36)}
                <div>
                  <strong>${esc(st?.full_name || "Pelajar")}</strong>
                  <div class="muted small">Topik: <strong>${esc(c.topic_name || "Umum")}</strong> · ${esc(formatDateId(c.created_at, true))}</div>
                </div>
              </div>
              <span class="pill ${isAnswered ? "green" : "pink"}">${isAnswered ? "Dijawab" : "Menunggu balasan"}</span>
            </div>

            <div class="consult-body">${esc(c.question)}</div>

            ${isAnswered ? `
              <div class="consult-reply">
                <div class="consult-reply-head">
                  ${renderAvatar(appState.profile, "teacher", 26)}
                  <strong style="font-size:12px">${esc(appState.profile?.full_name || "Anda")} (Balasan Anda):</strong>
                  <span class="muted small" style="margin-left:auto">${esc(formatDateId(c.answered_at, true))}</span>
                </div>
                <p>${esc(c.answer)}</p>
                <div style="margin-top:9px">
                  <button class="text-btn btn-sm" data-action="reply-help" data-id="${c.id}">Edit Jawaban ✍️</button>
                </div>
              </div>
            ` : `
              <div style="margin-top:14px;display:flex;justify-content:flex-end">
                <button class="primary-btn btn-sm" data-action="reply-help" data-id="${c.id}">Balas Pertanyaan Ini ✍️</button>
              </div>
            `}
          </article>
        `;
      }).join("") : `
        <div class="empty-state">
          <div class="empty-icon">✓</div>
          Tidak ada pertanyaan dalam kategori ini.
        </div>
      `}
    </div>
  `;
}

/* ==========================================================================
   MODALS: CRUD KELAS, MATERI, SOAL, TUGAS, NILAI, FEEDBACK, ROLE ADMIN
   ========================================================================== */

function openClassModal(classId = null) {
  const c = classId ? classById(classId) : {
    class_name: "",
    description: "",
    class_code: `KLS-${String(Date.now()).slice(-4)}`,
    color: "#fce1ed",
    icon: "⌘"
  };

  openModal(`
    <p class="eyebrow">Kurikulum Kelas</p>
    <h2>${classId ? "Edit Kelas Pembelajaran" : "Buat Kelas Pembelajaran Baru"}</h2>
    <p>Kelas akan tersimpan di Supabase dan dapat diikuti siswa menggunakan Kode Kelas.</p>

    <form id="classForm" class="form-grid">
      <div class="field full">
        <label for="cName">Nama Kelas</label>
        <input id="cName" required value="${esc(c.class_name)}" placeholder="Contoh: Struktur Data & Algoritma">
      </div>
      <div class="field full">
        <label for="cDesc">Deskripsi Kelas</label>
        <textarea id="cDesc" required placeholder="Tujuan pembelajaran dan kompetensi inti...">${esc(c.description)}</textarea>
      </div>
      <div class="field">
        <label for="cCode">Kode Kelas (Unik)</label>
        <input id="cCode" required value="${esc(c.class_code)}" placeholder="Contoh: DP-2026-X1">
      </div>
      <div class="field">
        <label for="cColor">Warna Aksen</label>
        <select id="cColor">
          <option value="#fce1ed" ${c.color === "#fce1ed" ? "selected" : ""}>Pink Lembut</option>
          <option value="#eae5ff" ${c.color === "#eae5ff" ? "selected" : ""}>Lavender</option>
          <option value="#e1f5ec" ${c.color === "#e1f5ec" ? "selected" : ""}>Mint Hijau</option>
          <option value="#ffe8d9" ${c.color === "#ffe8d9" ? "selected" : ""}>Peach Oranye</option>
        </select>
      </div>
      <div class="field full button-row" style="margin-top:8px">
        <button class="primary-btn" type="submit" id="saveClassBtn">${classId ? "Simpan Perubahan" : "Buat Kelas"}</button>
        <button class="secondary-btn" type="button" id="cancelClassBtn">Batal</button>
      </div>
    </form>
  `);

  document.getElementById("cancelClassBtn")?.addEventListener("click", closeModal);
  document.getElementById("classForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      class_name: document.getElementById("cName").value.trim(),
      description: document.getElementById("cDesc").value.trim(),
      class_code: document.getElementById("cCode").value.trim().toUpperCase(),
      color: document.getElementById("cColor").value,
      teacher_id: appState.profile.id
    };
    const btn = document.getElementById("saveClassBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Menyimpan..."; }

    try {
      if (classId) {
        const { error } = await supabase.from("classes").update(payload).eq("id", classId);
        if (error) throw error;
        showToast("Perubahan kelas berhasil disimpan!", "success");
      } else {
        const { error } = await supabase.from("classes").insert(payload);
        if (error) throw error;
        showToast(`Kelas "${payload.class_name}" berhasil dibuat!`, "success");
      }
      closeModal();
      await loadTeacherData({ silent: true });
    } catch (err) {
      showToast(formatSupabaseError(err, "Gagal menyimpan kelas."), "error");
      if (btn) { btn.disabled = false; btn.textContent = "Simpan"; }
    }
  });
}

async function deleteClass(classId) {
  const c = classById(classId);
  if (!c) return;
  if (!confirm(`Hapus kelas "${c.class_name}" beserta seluruh materi, tugas, dan kuis di dalamnya?`)) return;
  try {
    const { error } = await supabase.from("classes").delete().eq("id", classId);
    if (error) throw error;
    showToast(`Kelas "${c.class_name}" dihapus.`, "success");
    await loadTeacherData({ silent: true });
  } catch (err) {
    showToast(formatSupabaseError(err, "Gagal menghapus kelas."), "error");
  }
}

function openMaterialModal(materialId = null) {
  if (appState.classes.length === 0) {
    return showToast("Buat minimal 1 kelas terlebih dahulu sebelum menambahkan materi.", "error");
  }

  const m = materialId ? materialById(materialId) : {
    title: "",
    class_id: appState.classes[0].id,
    description: "",
    summary: "",
    content: "",
    file_name: "Modul_Baru.pdf",
    estimated_time: "6 menit baca",
    icon: "✦",
    color: "#fce1ed",
    chapters: []
  };

  const defaultChapterText = (Array.isArray(m.chapters) && m.chapters.length)
    ? m.chapters.map((ch, i) => `=== BAB ${i + 1}: ${ch.title} ===\n${String(ch.content || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}`).join("\n\n")
    : (m.content || m.summary || "");

  openModal(`
    <p class="eyebrow">Mode Pengajar · Manajemen Modul &amp; Materi</p>
    <h2>${materialId ? "Edit Modul Materi" : "Tambah Modul Materi Baru"}</h2>
    <p>Materi yang disimpan langsung tersedia bagi siswa yang terdaftar di kelas terkait.</p>

    <form id="materialForm" class="form-grid">
      <div class="field">
        <label for="mTitle">Judul Materi / Topik</label>
        <input id="mTitle" required value="${esc(m.title)}" placeholder="Contoh: Array & Koleksi Data">
      </div>
      <div class="field">
        <label for="mClass">Kelas Kurikulum</label>
        <select id="mClass" required>
          ${appState.classes.map(c => `<option value="${c.id}" ${m.class_id === c.id ? "selected" : ""}>${esc(c.class_name)}</option>`).join("")}
        </select>
      </div>
      <div class="field full">
        <label for="mDesc">Deskripsi Singkat</label>
        <input id="mDesc" required value="${esc(m.description)}" placeholder="Ringkasan 1 kalimat tentang topik ini">
      </div>
      <div class="field full">
        <label for="mSummary">Ringkasan Konsep Inti</label>
        <textarea id="mSummary" required style="min-height:70px">${esc(m.summary || m.description)}</textarea>
      </div>
      <div class="field full">
        <label for="mContent">Isi Materi Lengkap (Pisahkan bab dengan: === BAB 1: Judul ===)</label>
        <textarea id="mContent" style="min-height:140px;font-family:monospace;font-size:12px">${esc(defaultChapterText)}</textarea>
      </div>
      <div class="field">
        <label for="mFileName">Nama Berkas Modul</label>
        <input id="mFileName" required value="${esc(m.file_name || "Modul_Materi.pdf")}">
      </div>
      <div class="field">
        <label for="mTime">Estimasi Waktu Baca</label>
        <input id="mTime" value="${esc(m.estimated_time || "6 menit baca")}">
      </div>
      <div class="field">
        <label for="mIcon">Simbol / Ikon</label>
        <input id="mIcon" value="${esc(m.icon || "✦")}" maxlength="3">
      </div>
      <div class="field">
        <label for="mColor">Warna Kartu</label>
        <select id="mColor">
          <option value="#fce1ed" ${m.color === "#fce1ed" ? "selected" : ""}>Pink Lembut</option>
          <option value="#eae5ff" ${m.color === "#eae5ff" ? "selected" : ""}>Lavender</option>
          <option value="#e1f5ec" ${m.color === "#e1f5ec" ? "selected" : ""}>Mint Hijau</option>
          <option value="#ffe8d9" ${m.color === "#ffe8d9" ? "selected" : ""}>Peach Oranye</option>
        </select>
      </div>
      <div class="field full button-row" style="margin-top:8px">
        <button class="primary-btn" type="submit" id="saveMaterialBtn">${materialId ? "Simpan Perubahan" : "Simpan Materi"}</button>
        ${materialId ? `<button type="button" class="soft-btn" id="previewMaterialBtn">📖 Pratinjau Modul</button>` : ""}
        <button class="secondary-btn" type="button" id="cancelMaterialBtn">Batal</button>
      </div>
    </form>
  `, true);

  document.getElementById("cancelMaterialBtn")?.addEventListener("click", closeModal);
  document.getElementById("previewMaterialBtn")?.addEventListener("click", () => {
    closeModal();
    previewMaterial(materialId);
  });

  document.getElementById("materialForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("mTitle").value.trim();
    const class_id = document.getElementById("mClass").value;
    const description = document.getElementById("mDesc").value.trim();
    const summary = document.getElementById("mSummary").value.trim();
    const rawContent = document.getElementById("mContent").value.trim();
    const file_name = document.getElementById("mFileName").value.trim() || "Modul_Materi.pdf";
    const estimated_time = document.getElementById("mTime").value.trim() || "6 menit baca";
    const icon = document.getElementById("mIcon").value.trim() || "✦";
    const color = document.getElementById("mColor").value;

    let chapters = Array.isArray(m.chapters) && m.chapters.length ? structuredClone(m.chapters) : [];
    if (rawContent && rawContent !== defaultChapterText) {
      if (rawContent.includes("=== BAB")) {
        const parts = rawContent.split(/=== BAB \d+:?\s*/i).filter(Boolean);
        chapters = parts.map((part, idx) => {
          const lines = part.trim().split("\n");
          const chapTitle = lines[0].replace(/===/g, "").trim() || `Bab ${idx + 1}`;
          const body = lines.slice(1).join("\n").trim();
          return {
            title: chapTitle,
            content: `<p>${esc(body).replace(/\n\n+/g, "</p><p>").replace(/\n/g, "<br>")}</p>`
          };
        });
      } else {
        chapters = [{
          title: "Materi Pembelajaran Lengkap",
          content: `<p>${esc(rawContent).replace(/\n\n+/g, "</p><p>").replace(/\n/g, "<br>")}</p>`
        }];
      }
    } else if (!chapters.length) {
      chapters = [{ title: "Pengantar Materi", content: `<p>${esc(summary)}</p>` }];
    }

    const payload = {
      class_id,
      title,
      description,
      summary,
      content: rawContent || summary,
      file_name,
      estimated_time,
      icon,
      color,
      chapters,
      teacher_id: appState.profile.id
    };

    const btn = document.getElementById("saveMaterialBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Menyimpan..."; }

    try {
      if (materialId) {
        const { error } = await supabase.from("materials").update(payload).eq("id", materialId);
        if (error) throw error;
        showToast("Materi pembelajaran berhasil diperbarui!", "success");
      } else {
        const { error } = await supabase.from("materials").insert(payload);
        if (error) throw error;
        showToast("Materi baru berhasil ditambahkan ke kelas!", "success");
      }
      closeModal();
      await loadTeacherData({ silent: true });
    } catch (err) {
      showToast(formatSupabaseError(err, "Gagal menyimpan materi."), "error");
      if (btn) { btn.disabled = false; btn.textContent = "Simpan"; }
    }
  });
}

async function deleteMaterial(materialId) {
  const m = materialById(materialId);
  if (!m) return;
  if (!confirm(`Hapus materi "${m.title}"?`)) return;
  try {
    const { error } = await supabase.from("materials").delete().eq("id", materialId);
    if (error) throw error;
    showToast(`Materi "${m.title}" berhasil dihapus.`, "success");
    await loadTeacherData({ silent: true });
  } catch (err) {
    showToast(formatSupabaseError(err, "Gagal menghapus materi."), "error");
  }
}

function previewMaterial(materialId) {
  const m = materialById(materialId);
  if (!m) return;
  const cls = classById(m.class_id);
  openModuleReader({
    material: m,
    className: cls?.class_name || "Kelas",
    isTeacher: true,
    onEditMaterial: () => openMaterialModal(m.id)
  });
}

function openStudentsModal(classId) {
  const c = classById(classId);
  if (!c) return;
  const members = appState.classMembers.filter(m => m.class_id === classId);

  openModal(`
    <p class="eyebrow">Manajemen Peserta Didik · ${esc(c.class_name)}</p>
    <h2>Daftar Siswa Terdaftar</h2>
    <p>Bagikan kode kelas <strong><code>${esc(c.class_code)}</code></strong> agar siswa bisa bergabung mandiri, atau daftarkan siswa langsung lewat email Google mereka.</p>

    <form id="enrollByEmailForm" class="searchbar" style="margin:14px 0">
      <input id="enrollEmailInput" type="email" required placeholder="Email Google pelajar (contoh: siswa@gmail.com)">
      <button class="primary-btn btn-sm" type="submit" id="enrollEmailBtn">+ Daftarkan Siswa</button>
    </form>

    <div class="topic-list" style="margin:14px 0">
      ${members.length ? members.map(mem => {
        const st = appState.studentsById[mem.student_id];
        const an = computeStudentAnalytics(mem.student_id);
        return `
          <div class="topic-item">
            ${renderAvatar(st, "", 36)}
            <div class="topic-main">
              <strong>${esc(st?.full_name || "Pelajar")}</strong>
              <p>${esc(st?.email || "")} · Bergabung: ${esc(formatDateId(mem.joined_at))}</p>
            </div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
              <span class="pill ${statusClass(an.status)}">${esc(an.status)}</span>
              <button class="soft-btn btn-sm" data-std-feedback="${mem.student_id}">Umpan Balik</button>
              <button class="danger-btn btn-sm" data-remove-member="${mem.id}">Keluarkan</button>
            </div>
          </div>
        `;
      }).join("") : `
        <div class="empty-state">Belum ada siswa yang bergabung di kelas ini.</div>
      `}
    </div>

    <div class="button-row">
      <button class="secondary-btn" type="button" id="closeStudentsModalBtn">Tutup</button>
    </div>
  `);

  document.getElementById("closeStudentsModalBtn")?.addEventListener("click", closeModal);
  document.getElementById("enrollByEmailForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("enrollEmailInput").value.trim();
    const btn = document.getElementById("enrollEmailBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Mendaftarkan..."; }
    try {
      const { data: added, error } = await supabase.rpc("enroll_student_by_email", {
        p_class_id: classId,
        p_email: email
      });
      if (error) throw error;
      showToast(`${added?.full_name || email} berhasil didaftarkan ke kelas!`, "success");
      await loadTeacherData({ silent: true });
      openStudentsModal(classId);
    } catch (err) {
      showToast(formatSupabaseError(err, "Gagal mendaftarkan siswa."), "error");
      if (btn) { btn.disabled = false; btn.textContent = "+ Daftarkan Siswa"; }
    }
  });

  document.querySelectorAll("[data-std-feedback]").forEach(btn => {
    btn.addEventListener("click", () => {
      closeModal();
      openStudentDetailModal(btn.dataset.stdFeedback);
    });
  });

  document.querySelectorAll("[data-remove-member]").forEach(btn => {
    btn.addEventListener("click", async () => {
      if (!confirm("Keluarkan siswa ini dari kelas?")) return;
      try {
        const { error } = await supabase.from("class_members").delete().eq("id", btn.dataset.removeMember);
        if (error) throw error;
        showToast("Siswa dikeluarkan dari kelas.", "success");
        await loadTeacherData({ silent: true });
        openStudentsModal(classId);
      } catch (err) {
        showToast(formatSupabaseError(err, "Gagal mengeluarkan siswa."), "error");
      }
    });
  });
}

function openQuizModal() {
  if (appState.classes.length === 0) {
    return showToast("Buat kelas terlebih dahulu sebelum membuat kuis.", "error");
  }

  openModal(`
    <p class="eyebrow">Manajemen Evaluasi</p>
    <h2>Buat Kuis Baru</h2>
    <p>Kuis akan langsung muncul di menu Tugas &amp; Kuis pelajar pada kelas terkait.</p>

    <form id="quizCreateForm" class="form-grid">
      <div class="field full">
        <label for="qzTitle">Judul Kuis</label>
        <input id="qzTitle" required placeholder="Contoh: Kuis Evaluasi Bab Percabangan">
      </div>
      <div class="field">
        <label for="qzClass">Kelas</label>
        <select id="qzClass" required>
          ${appState.classes.map(c => `<option value="${c.id}">${esc(c.class_name)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label for="qzType">Tipe Kuis</label>
        <select id="qzType">
          <option value="practice">Kuis Latihan Mandiri</option>
          <option value="initial">Kuis Diagnostik Awal</option>
        </select>
      </div>
      <div class="field full button-row">
        <button class="primary-btn" type="submit" id="saveQuizBtn">Simpan Kuis</button>
        <button class="secondary-btn" type="button" id="cancelQuizModalBtn">Batal</button>
      </div>
    </form>
  `);

  document.getElementById("cancelQuizModalBtn")?.addEventListener("click", closeModal);
  document.getElementById("quizCreateForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("saveQuizBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Menyimpan..."; }
    try {
      const { error } = await supabase.from("quizzes").insert({
        class_id: document.getElementById("qzClass").value,
        title: document.getElementById("qzTitle").value.trim(),
        quiz_type: document.getElementById("qzType").value,
        teacher_id: appState.profile.id
      });
      if (error) throw error;
      closeModal();
      await loadTeacherData({ silent: true });
      showToast("Kuis baru berhasil dibuat!", "success");
    } catch (err) {
      showToast(formatSupabaseError(err, "Gagal membuat kuis."), "error");
      if (btn) { btn.disabled = false; btn.textContent = "Simpan Kuis"; }
    }
  });
}

async function deleteQuiz(quizId) {
  const qz = quizById(quizId);
  if (!qz) return;
  if (!confirm(`Hapus kuis "${qz.title}" beserta seluruh soal dan riwayat nilainya?`)) return;
  try {
    const { error } = await supabase.from("quizzes").delete().eq("id", quizId);
    if (error) throw error;
    showToast("Kuis berhasil dihapus.", "success");
    await loadTeacherData({ silent: true });
  } catch (err) {
    showToast(formatSupabaseError(err, "Gagal menghapus kuis."), "error");
  }
}

async function openQuestionModal(questionId = null) {
  if (appState.classes.length === 0) {
    return showToast("Buat kelas terlebih dahulu sebelum menambahkan soal.", "error");
  }

  // Jika belum ada kuis, buatkan otomatis 1 kuis di kelas pertama agar mudah
  if (appState.quizzes.length === 0) {
    try {
      const { data: newQz, error } = await supabase
        .from("quizzes")
        .insert({
          class_id: appState.classes[0].id,
          title: `Kuis Latihan ${appState.classes[0].class_name}`,
          quiz_type: "practice",
          teacher_id: appState.profile.id
        })
        .select("*")
        .single();
      if (error) throw error;
      appState.quizzes.push(newQz);
    } catch (err) {
      return showToast(formatSupabaseError(err, "Gagal membuat kuis default."), "error");
    }
  }

  const existing = questionId ? appState.questions.find(q => q.id === questionId) : null;
  const opts = existing?.options || ["", "", "", ""];

  openModal(`
    <p class="eyebrow">Bank Soal Pengajar</p>
    <h2>${existing ? "Edit Butir Soal Kuis" : "Tambah Butir Soal Kuis Baru"}</h2>
    <p>Kunci jawaban dan pembahasan disimpan aman di database dan tidak dikirim ke browser pelajar sebelum kuis dikirim.</p>

    <form id="questionForm" class="form-grid">
      <div class="field">
        <label for="qQuiz">Kuis Tujuan</label>
        <select id="qQuiz" required>
          ${appState.quizzes.map(qz => `<option value="${qz.id}" ${existing?.quiz_id === qz.id ? "selected" : ""}>${esc(qz.title)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label for="qMaterial">Topik Materi Terkait</label>
        <select id="qMaterial">
          <option value="">Umum (Semua Topik)</option>
          ${appState.materials.map(m => `<option value="${m.id}" ${existing?.material_id === m.id ? "selected" : ""}>${esc(m.title)}</option>`).join("")}
        </select>
      </div>
      <div class="field full">
        <label for="qText">Kalimat Pertanyaan</label>
        <textarea id="qText" required placeholder="Tuliskan pertanyaan pilihan ganda yang jelas...">${esc(existing?.question || "")}</textarea>
      </div>
      <div class="field">
        <label for="qOpt0">Pilihan A</label>
        <input id="qOpt0" required value="${esc(opts[0] || "")}" placeholder="Opsi A">
      </div>
      <div class="field">
        <label for="qOpt1">Pilihan B</label>
        <input id="qOpt1" required value="${esc(opts[1] || "")}" placeholder="Opsi B">
      </div>
      <div class="field">
        <label for="qOpt2">Pilihan C</label>
        <input id="qOpt2" required value="${esc(opts[2] || "")}" placeholder="Opsi C">
      </div>
      <div class="field">
        <label for="qOpt3">Pilihan D</label>
        <input id="qOpt3" required value="${esc(opts[3] || "")}" placeholder="Opsi D">
      </div>
      <div class="field full">
        <label for="qAnswer">Kunci Jawaban Benar</label>
        <select id="qAnswer" required>
          <option value="0" ${existing?.correct_answer === 0 ? "selected" : ""}>Pilihan A</option>
          <option value="1" ${existing?.correct_answer === 1 ? "selected" : ""}>Pilihan B</option>
          <option value="2" ${existing?.correct_answer === 2 ? "selected" : ""}>Pilihan C</option>
          <option value="3" ${existing?.correct_answer === 3 ? "selected" : ""}>Pilihan D</option>
        </select>
      </div>
      <div class="field full">
        <label for="qExplanation">Pembahasan / Penjelasan Kunci Jawaban</label>
        <textarea id="qExplanation" required placeholder="Penjelasan mengapa jawaban tersebut benar...">${esc(existing?.explanation || "")}</textarea>
      </div>
      <div class="field full button-row">
        <button class="primary-btn" type="submit" id="saveQuestionBtn">${existing ? "Simpan Perubahan Soal" : "Simpan ke Bank Soal"}</button>
        <button class="secondary-btn" type="button" id="cancelQuestionBtn">Batal</button>
      </div>
    </form>
  `);

  document.getElementById("cancelQuestionBtn")?.addEventListener("click", closeModal);
  document.getElementById("questionForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      quiz_id: document.getElementById("qQuiz").value,
      material_id: document.getElementById("qMaterial").value || null,
      question: document.getElementById("qText").value.trim(),
      options: [
        document.getElementById("qOpt0").value.trim(),
        document.getElementById("qOpt1").value.trim(),
        document.getElementById("qOpt2").value.trim(),
        document.getElementById("qOpt3").value.trim()
      ],
      correct_answer: Number(document.getElementById("qAnswer").value),
      explanation: document.getElementById("qExplanation").value.trim()
    };

    const btn = document.getElementById("saveQuestionBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Menyimpan..."; }

    try {
      if (existing) {
        const { error } = await supabase.from("questions").update(payload).eq("id", existing.id);
        if (error) throw error;
        showToast("Butir soal berhasil diperbarui!", "success");
      } else {
        const { error } = await supabase.from("questions").insert(payload);
        if (error) throw error;
        showToast("Butir soal baru berhasil ditambahkan!", "success");
      }
      closeModal();
      await loadTeacherData({ silent: true });
    } catch (err) {
      showToast(formatSupabaseError(err, "Gagal menyimpan soal."), "error");
      if (btn) { btn.disabled = false; btn.textContent = "Simpan"; }
    }
  });
}

async function deleteQuestion(questionId) {
  if (!confirm("Hapus butir soal ini dari Bank Soal?")) return;
  try {
    const { error } = await supabase.from("questions").delete().eq("id", questionId);
    if (error) throw error;
    showToast("Butir soal berhasil dihapus.", "success");
    await loadTeacherData({ silent: true });
  } catch (err) {
    showToast(formatSupabaseError(err, "Gagal menghapus soal."), "error");
  }
}

function openTaskModal() {
  if (appState.classes.length === 0) {
    return showToast("Buat kelas terlebih dahulu sebelum menerbitkan tugas.", "error");
  }

  const defaultDeadline = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  openModal(`
    <p class="eyebrow">Manajemen Tugas</p>
    <h2>Terbitkan Penugasan Baru</h2>
    <p>Tugas akan langsung tampil di akun pelajar pada kelas yang dipilih.</p>

    <form id="taskForm" class="form-grid">
      <div class="field full">
        <label for="taskClass">Kelas Tujuan</label>
        <select id="taskClass" required>
          ${appState.classes.map(c => `<option value="${c.id}">${esc(c.class_name)}</option>`).join("")}
        </select>
      </div>
      <div class="field full">
        <label for="taskTitle">Judul Tugas</label>
        <input id="taskTitle" required placeholder="Contoh: Studi Kasus Percabangan Kasir Sederhana">
      </div>
      <div class="field full">
        <label for="taskDetail">Detail Instruksi</label>
        <textarea id="taskDetail" required placeholder="Jelaskan apa yang harus dikerjakan siswa..."></textarea>
      </div>
      <div class="field">
        <label for="taskDue">Tenggat Waktu</label>
        <input id="taskDue" type="date" value="${defaultDeadline}">
      </div>
      <div class="field">
        <label for="taskStatus">Kategori Tugas</label>
        <select id="taskStatus">
          <option value="Wajib">Wajib Dikerjakan</option>
          <option value="Direkomendasikan">Direkomendasikan</option>
          <option value="Opsional">Tantangan Tambahan</option>
        </select>
      </div>
      <div class="field full button-row">
        <button class="primary-btn" type="submit" id="saveTaskBtn">Terbitkan Tugas ke Kelas</button>
        <button class="secondary-btn" type="button" id="cancelTaskBtn">Batal</button>
      </div>
    </form>
  `);

  document.getElementById("cancelTaskBtn")?.addEventListener("click", closeModal);
  document.getElementById("taskForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const dueVal = document.getElementById("taskDue").value;
    const deadline = dueVal ? new Date(`${dueVal}T23:59:00`).toISOString() : null;
    const btn = document.getElementById("saveTaskBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Menerbitkan..."; }

    try {
      const { error } = await supabase.from("assignments").insert({
        class_id: document.getElementById("taskClass").value,
        title: document.getElementById("taskTitle").value.trim(),
        description: document.getElementById("taskDetail").value.trim(),
        deadline,
        status: document.getElementById("taskStatus").value,
        teacher_id: appState.profile.id
      });
      if (error) throw error;
      closeModal();
      appState.activeTaskTab = "assignments";
      await loadTeacherData({ silent: true });
      showToast("Tugas baru berhasil diterbitkan ke kelas!", "success");
    } catch (err) {
      showToast(formatSupabaseError(err, "Gagal menerbitkan tugas."), "error");
      if (btn) { btn.disabled = false; btn.textContent = "Terbitkan Tugas"; }
    }
  });
}

async function deleteTask(assignmentId) {
  if (!confirm("Hapus tugas ini beserta data pengumpulannya?")) return;
  try {
    const { error } = await supabase.from("assignments").delete().eq("id", assignmentId);
    if (error) throw error;
    showToast("Tugas berhasil dihapus.", "success");
    await loadTeacherData({ silent: true });
  } catch (err) {
    showToast(formatSupabaseError(err, "Gagal menghapus tugas."), "error");
  }
}

function openTaskSubmissionsModal(assignmentId) {
  const asg = appState.assignments.find(a => a.id === assignmentId);
  if (!asg) return;

  const classMembers = appState.classMembers.filter(m => m.class_id === asg.class_id);
  const subsForAsg = appState.submissions.filter(s => s.assignment_id === asg.id);

  openModal(`
    <p class="eyebrow">Pengumpulan &amp; Penilaian Tugas</p>
    <h2>${esc(asg.title)}</h2>
    <p>${esc(asg.description)}</p>

    <div class="topic-list" style="margin:16px 0">
      ${classMembers.length ? classMembers.map(mem => {
        const st = appState.studentsById[mem.student_id];
        const sub = subsForAsg.find(s => s.student_id === mem.student_id);
        return `
          <div class="consult-card" style="margin-bottom:10px">
            <div class="consult-head" style="margin-bottom:6px">
              <div class="consult-user">
                ${renderAvatar(st, "", 34)}
                <div>
                  <strong>${esc(st?.full_name || "Pelajar")}</strong>
                  <div class="muted small">${sub ? `Dikumpulkan: ${esc(formatDateId(sub.submitted_at, true))}` : "Belum mengumpulkan"}</div>
                </div>
              </div>
              <span class="pill ${sub ? (sub.grade !== null ? "green" : "purple") : "pink"}">
                ${sub ? (sub.grade !== null ? `Nilai: ${sub.grade}` : "Menunggu Nilai") : "Belum Mengumpulkan"}
              </span>
            </div>

            ${sub ? `
              <div class="message-item" style="background:#fffafd;margin:8px 0">
                <strong class="small">Jawaban Siswa:</strong>
                <p style="margin:4px 0 0">${esc(sub.submission_content)}</p>
              </div>
              <form class="gradeSubmissionForm form-grid" data-sub-id="${sub.id}" style="margin-top:8px">
                <div class="field">
                  <label>Nilai (0–100)</label>
                  <input type="number" min="0" max="100" step="1" required class="gradeInput" value="${sub.grade ?? ""}" placeholder="Contoh: 88">
                </div>
                <div class="field">
                  <label>Catatan Penilaian</label>
                  <input type="text" class="gradeFeedbackInput" value="${esc(sub.feedback || "")}" placeholder="Catatan singkat untuk siswa...">
                </div>
                <div class="field full">
                  <button class="primary-btn btn-sm" type="submit">Simpan Nilai</button>
                </div>
              </form>
            ` : ""}
          </div>
        `;
      }).join("") : `
        <div class="empty-state">Belum ada siswa terdaftar di kelas ini.</div>
      `}
    </div>

    <button class="secondary-btn" type="button" id="closeSubsModalBtn">Tutup</button>
  `, true);

  document.getElementById("closeSubsModalBtn")?.addEventListener("click", closeModal);
  document.querySelectorAll(".gradeSubmissionForm").forEach(form => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const subId = form.dataset.subId;
      const gradeVal = Number(form.querySelector(".gradeInput").value);
      const fbVal = form.querySelector(".gradeFeedbackInput").value.trim();

      try {
        const { error } = await supabase
          .from("submissions")
          .update({ grade: gradeVal, feedback: fbVal })
          .eq("id", subId);
        if (error) throw error;
        showToast("Nilai dan catatan tugas berhasil disimpan!", "success");
        await loadTeacherData({ silent: true });
        openTaskSubmissionsModal(assignmentId);
      } catch (err) {
        showToast(formatSupabaseError(err, "Gagal menyimpan nilai tugas."), "error");
      }
    });
  });
}

function openStudentDetailModal(studentId) {
  const st = appState.studentsById[studentId];
  if (!st) return;
  const an = computeStudentAnalytics(studentId);
  const existingFb = appState.feedbackList.filter(f => f.student_id === studentId);

  openModal(`
    <p class="eyebrow">Evaluasi Individual Siswa</p>
    <h2>${esc(st.full_name || "Pelajar")}</h2>
    <p>${esc(st.email)} · Status: <strong>${esc(an.status)}</strong></p>

    <div class="grid comparison-grid" style="margin:14px 0">
      <div class="card comparison-card">
        <div class="stat-label">Rata-rata Skor Kuis</div>
        <div class="big">${an.overall === null ? "—" : `${an.overall}%`}</div>
      </div>
      <div class="card comparison-card">
        <div class="stat-label">Total Kuis / Tugas</div>
        <div class="big" style="font-size:20px;margin-top:10px">${an.results.length} Kuis · ${an.submissionsCount} Tugas</div>
      </div>
    </div>

    ${Object.keys(an.topicScores).length ? `
      <h3 style="font:800 14px Manrope;margin:14px 0 8px">Rincian Skor Topik</h3>
      <div class="topic-list">
        ${Object.entries(an.topicScores).map(([matId, sc]) => {
          const mat = materialById(matId);
          return `
            <div class="topic-item" style="padding:10px 14px">
              <strong>${esc(mat?.title || "Materi")}</strong>: ${sc}%
              <span class="pill ${sc >= 80 ? "green" : sc >= 60 ? "purple" : "pink"}" style="margin-left:auto">
                ${sc >= 80 ? "Tuntas" : sc >= 60 ? "Cukup" : "Perlu Remedial"}
              </span>
            </div>
          `;
        }).join("")}
      </div>
    ` : ""}

    ${existingFb.length ? `
      <div class="divider"></div>
      <h3 style="font:800 14px Manrope;margin-bottom:8px">Riwayat Umpan Balik Terkirim</h3>
      ${existingFb.slice(0, 3).map(fb => `
        <div class="message-item" style="padding:10px 12px">
          <small class="muted">${esc(formatDateId(fb.created_at, true))}</small>
          <p style="margin:4px 0 0">${esc(fb.content)}</p>
        </div>
      `).join("")}
    ` : ""}

    <div class="divider"></div>
    <form id="studentFeedbackForm">
      <div class="field full">
        <label for="feedbackText">Kirim Umpan Balik Baru untuk ${esc(st.full_name)}</label>
        <textarea id="feedbackText" required minlength="4" rows="3" placeholder="Tuliskan catatan apresiasi atau saran materi untuk siswa ini..."></textarea>
      </div>
      <div class="button-row" style="margin-top:14px">
        <button class="primary-btn" type="submit" id="saveFbBtn">Kirim Umpan Balik</button>
        <button class="secondary-btn" type="button" id="closeStDetailBtn">Tutup</button>
      </div>
    </form>
  `);

  document.getElementById("closeStDetailBtn")?.addEventListener("click", closeModal);
  document.getElementById("studentFeedbackForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const content = document.getElementById("feedbackText").value.trim();
    const btn = document.getElementById("saveFbBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Mengirim..."; }
    try {
      const { error } = await supabase.from("feedback").insert({
        teacher_id: appState.profile.id,
        student_id: studentId,
        content
      });
      if (error) throw error;
      closeModal();
      await loadTeacherData({ silent: true });
      showToast(`Umpan balik untuk ${st.full_name} berhasil dikirim!`, "success");
    } catch (err) {
      showToast(formatSupabaseError(err, "Gagal mengirim umpan balik."), "error");
      if (btn) { btn.disabled = false; btn.textContent = "Kirim Umpan Balik"; }
    }
  });
}

function openReplyHelpModal(consultationId) {
  const c = appState.consultations.find(x => x.id === consultationId);
  if (!c) return;
  const st = appState.studentsById[c.student_id];

  openModal(`
    <p class="eyebrow">Pusat Konsultasi Pengajar</p>
    <h2>Balas Pertanyaan Siswa</h2>
    <p>Jawaban Anda akan langsung tampil di halaman Tanya Pengajar siswa bersangkutan.</p>

    <div class="card card-pad" style="background:#fffbfc;border-color:#f5e2ed;margin:14px 0">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
        ${renderAvatar(st, "", 32)}
        <div>
          <strong>${esc(st?.full_name || "Pelajar")}</strong>
          <span class="muted small">· Topik: <strong>${esc(c.topic_name || "Umum")}</strong></span>
        </div>
      </div>
      <p style="font-size:12.5px;color:#493c46;line-height:1.65;margin:0">${esc(c.question)}</p>
    </div>

    <form id="replyHelpForm">
      <div class="field full">
        <label for="replyText">Jawaban / Solusi dari Pengajar</label>
        <textarea id="replyText" required minlength="4" rows="4" placeholder="Tuliskan jawaban yang jelas dan ramah...">${esc(c.answer || "")}</textarea>
      </div>
      <div class="button-row" style="margin-top:14px">
        <button class="primary-btn" type="submit" id="sendReplyBtn">Kirim Balasan ke Siswa</button>
        <button class="secondary-btn" type="button" id="cancelReplyBtn">Batal</button>
      </div>
    </form>
  `);

  document.getElementById("cancelReplyBtn")?.addEventListener("click", closeModal);
  document.getElementById("replyHelpForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const answer = document.getElementById("replyText").value.trim();
    const btn = document.getElementById("sendReplyBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Mengirim..."; }

    try {
      const { error } = await supabase
        .from("consultations")
        .update({
          answer,
          status: "answered",
          answered_at: new Date().toISOString()
        })
        .eq("id", c.id);

      if (error) throw error;
      closeModal();
      await loadTeacherData({ silent: true });
      showToast(`Jawaban berhasil dikirim ke ${st?.full_name || "siswa"}!`, "success");
    } catch (err) {
      showToast(formatSupabaseError(err, "Gagal mengirim balasan."), "error");
      if (btn) { btn.disabled = false; btn.textContent = "Kirim Balasan"; }
    }
  });
}

function openBroadcastModal() {
  openModal(`
    <p class="eyebrow">Komunikasi Kelas</p>
    <h2>Buat Pengumuman / Tips Belajar</h2>
    <p>Pengumuman akan langsung muncul di dashboard pelajar yang terdaftar pada kelas relevan.</p>

    <form id="broadcastForm" class="form-grid">
      <div class="field full">
        <label for="ancClass">Target Kelas</label>
        <select id="ancClass">
          <option value="">Semua Kelas yang Anda Ajar</option>
          ${appState.classes.map(c => `<option value="${c.id}">${esc(c.class_name)}</option>`).join("")}
        </select>
      </div>
      <div class="field full">
        <label for="ancTitle">Judul Pengumuman</label>
        <input id="ancTitle" required placeholder="Contoh: Tips Memahami Nested If & Jadwal Kuis">
      </div>
      <div class="field full">
        <label for="ancContent">Isi Pengumuman</label>
        <textarea id="ancContent" required rows="3" placeholder="Tuliskan pesan atau arahan belajar untuk siswa..."></textarea>
      </div>
      <div class="field full button-row">
        <button class="primary-btn" type="submit" id="sendAncBtn">Siarkan Pengumuman</button>
        <button class="secondary-btn" type="button" id="cancelAncBtn">Batal</button>
      </div>
    </form>
  `);

  document.getElementById("cancelAncBtn")?.addEventListener("click", closeModal);
  document.getElementById("broadcastForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const classId = document.getElementById("ancClass").value || null;
    const title = document.getElementById("ancTitle").value.trim();
    const content = document.getElementById("ancContent").value.trim();
    const btn = document.getElementById("sendAncBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Menyiarkan..."; }

    try {
      const { error } = await supabase.from("announcements").insert({
        teacher_id: appState.profile.id,
        class_id: classId,
        title,
        content
      });
      if (error) throw error;
      closeModal();
      await loadTeacherData({ silent: true });
      showToast("Pengumuman berhasil disiarkan!", "success");
    } catch (err) {
      showToast(formatSupabaseError(err, "Gagal membuat pengumuman."), "error");
      if (btn) { btn.disabled = false; btn.textContent = "Siarkan Pengumuman"; }
    }
  });
}

async function deleteAnnouncement(id) {
  if (!confirm("Hapus pengumuman ini?")) return;
  try {
    const { error } = await supabase.from("announcements").delete().eq("id", id);
    if (error) throw error;
    showToast("Pengumuman dihapus.", "success");
    await loadTeacherData({ silent: true });
  } catch (err) {
    showToast(formatSupabaseError(err, "Gagal menghapus pengumuman."), "error");
  }
}

function exportGradesCsv() {
  const enrolled = getUniqueEnrolledStudents();
  if (!enrolled.length) {
    return showToast("Belum ada data siswa untuk diunduh.", "error");
  }

  const mats = appState.materials;
  const headers = ["Nama Siswa", "Email", ...mats.map(m => m.title), "Rerata Kuis (%)", "Status"];
  const csvEscape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

  const lines = [headers.map(csvEscape).join(",")];
  enrolled.forEach(st => {
    const an = computeStudentAnalytics(st.id);
    const row = [
      st.full_name,
      st.email,
      ...mats.map(m => an.topicScores[m.id] !== undefined ? `${an.topicScores[m.id]}` : "-"),
      an.overall !== null ? `${an.overall}` : "-",
      an.status
    ];
    lines.push(row.map(csvEscape).join(","));
  });

  const csvContent = "\uFEFF" + lines.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Rekap_Nilai_KelasKu_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("Laporan nilai CSV berhasil diunduh!", "success");
}

/**
 * Mekanisme penetapan role pengguna oleh pengajar berwenang via RPC `set_user_role`.
 */
async function openRoleManagementModal() {
  openModal(`
    <p class="eyebrow">Keamanan &amp; Otorisasi Database</p>
    <h2>Kelola Peran Pengguna (Role)</h2>
    <p>Pengguna baru otomatis terdaftar sebagai <strong>student</strong>. Anda dapat menetapkan role <strong>teacher</strong> atau mengembalikannya ke <strong>student</strong> melalui verifikasi database.</p>
    <div id="roleManagerBody" style="text-align:center;padding:20px 0">
      <div class="spinner-soft" style="margin:0 auto 10px"></div>
      <p class="muted small">Memuat daftar pengguna dari Supabase...</p>
    </div>
  `, true);

  try {
    const { data: users, error } = await supabase
      .from("profiles")
      .select("id, full_name, email, avatar_url, role, created_at")
      .order("created_at", { ascending: false });

    if (error) throw error;

    const bodyEl = document.getElementById("roleManagerBody");
    if (!bodyEl) return;

    bodyEl.style.textAlign = "left";
    bodyEl.style.padding = "0";
    bodyEl.innerHTML = `
      <div class="searchbar" style="margin:12px 0">
        <input id="roleSearchInput" placeholder="Cari nama atau email pengguna...">
      </div>
      <div class="topic-list" id="roleUsersList">
        ${(users || []).map(u => {
          const isSelf = u.id === appState.profile.id;
          return `
            <div class="topic-item" data-user-search="${esc((u.full_name + " " + u.email).toLowerCase())}">
              ${renderAvatar(u, u.role === "teacher" ? "teacher" : "", 36)}
              <div class="topic-main">
                <strong>${esc(u.full_name || "Pengguna")} ${isSelf ? "(Anda)" : ""}</strong>
                <p>${esc(u.email)} · Terdaftar: ${esc(formatDateId(u.created_at))}</p>
              </div>
              <div style="display:flex;gap:8px;align-items:center">
                <span class="pill ${u.role === "teacher" ? "purple" : "pink"}">${esc(u.role)}</span>
                ${!isSelf ? `
                  <button class="secondary-btn btn-sm toggle-role-btn" data-uid="${u.id}" data-next-role="${u.role === "teacher" ? "student" : "teacher"}">
                    ${u.role === "teacher" ? "Jadikan Pelajar" : "Angkat Jadi Pengajar"}
                  </button>
                ` : ""}
              </div>
            </div>
          `;
        }).join("")}
      </div>
      <div class="button-row" style="margin-top:16px">
        <button class="secondary-btn" type="button" id="closeRoleModalBtn">Tutup</button>
      </div>
    `;

    document.getElementById("closeRoleModalBtn")?.addEventListener("click", closeModal);
    document.getElementById("roleSearchInput")?.addEventListener("input", (e) => {
      const q = e.target.value.trim().toLowerCase();
      document.querySelectorAll("#roleUsersList [data-user-search]").forEach(el => {
        el.style.display = el.dataset.userSearch.includes(q) ? "" : "none";
      });
    });

    document.querySelectorAll(".toggle-role-btn").forEach(btn => {
      btn.addEventListener("click", async () => {
        const uid = btn.dataset.uid;
        const nextRole = btn.dataset.nextRole;
        if (!confirm(`Ubah role pengguna ini menjadi "${nextRole}"?`)) return;
        btn.disabled = true;
        btn.textContent = "Memproses...";
        try {
          const { error: rpcErr } = await supabase.rpc("set_user_role", {
            target_user_id: uid,
            new_role: nextRole
          });
          if (rpcErr) throw rpcErr;
          showToast(`Role pengguna berhasil diubah menjadi ${nextRole}.`, "success");
          await openRoleManagementModal();
        } catch (err) {
          showToast(formatSupabaseError(err, "Gagal mengubah role pengguna."), "error");
          btn.disabled = false;
        }
      });
    });
  } catch (err) {
    const bodyEl = document.getElementById("roleManagerBody");
    if (bodyEl) {
      bodyEl.innerHTML = `<div class="auth-alert-error"><span>⚠️</span><div>${esc(formatSupabaseError(err))}</div></div>`;
    }
  }
}

/* ==========================================================================
   MAIN RENDER & DYNAMIC EVENT BINDING
   ========================================================================== */

function render() {
  const scopeEl = document.getElementById("breadcrumbScope");
  if (scopeEl) scopeEl.textContent = "Ruang Pengajar";

  const breadcrumbNames = {
    dashboard: "Beranda",
    classes: "Manajemen Kelas & Materi",
    tasks: "Bank Soal & Tugas",
    progress: "Analisis Siswa & Buku Nilai",
    help: "Tanya-Jawab & Pengumuman"
  };
  const currentBread = document.getElementById("breadcrumbCurrent");
  if (currentBread) currentBread.textContent = breadcrumbNames[appState.currentPage] || "Beranda";

  document.querySelectorAll("#navMenu .nav-item").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === appState.currentPage);
  });

  const pendingCount = appState.consultations.filter(c => c.status === "pending").length;
  const badge = document.getElementById("navHelpBadge");
  if (badge) {
    badge.style.display = pendingCount > 0 ? "inline-block" : "none";
    badge.textContent = String(pendingCount);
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
      if (action === "create-class") openClassModal();
      if (action === "edit-class") openClassModal(id);
      if (action === "delete-class") deleteClass(id);
      if (action === "view-students") openStudentsModal(id);
      if (action === "create-topic") openMaterialModal();
      if (action === "edit-topic") openMaterialModal(id);
      if (action === "delete-topic") deleteMaterial(id);
      if (action === "read-topic") previewMaterial(id);
      if (action === "create-quiz") openQuizModal();
      if (action === "delete-quiz") deleteQuiz(id);
      if (action === "create-question") openQuestionModal();
      if (action === "edit-question") openQuestionModal(id);
      if (action === "delete-question") deleteQuestion(id);
      if (action === "create-task") openTaskModal();
      if (action === "delete-task") deleteTask(id);
      if (action === "view-task-submissions") openTaskSubmissionsModal(id);
      if (action === "student-detail") openStudentDetailModal(id);
      if (action === "reply-help") openReplyHelpModal(id);
      if (action === "broadcast-tip") openBroadcastModal();
      if (action === "delete-announcement") deleteAnnouncement(id);
    });
  });

  document.getElementById("retryLoadBtn")?.addEventListener("click", () => loadTeacherData());

  document.getElementById("seedStarterBtn")?.addEventListener("click", async () => {
    const btn = document.getElementById("seedStarterBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Menyiapkan kurikulum..."; }
    try {
      await seedStarterCurriculum();
      showToast("Paket kurikulum awal KelasKu berhasil dimuat ke database!", "success");
      await loadTeacherData({ silent: true });
    } catch (err) {
      showToast(formatSupabaseError(err, "Gagal memuat paket kurikulum awal."), "error");
      if (btn) { btn.disabled = false; btn.textContent = "✨ Muat Paket Kurikulum Awal KelasKu"; }
    }
  });

  const searchInput = document.getElementById("classSearch");
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      appState.searchQuery = searchInput.value;
      render();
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
    render();
  });

  document.querySelectorAll("[data-task-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      appState.activeTaskTab = btn.dataset.taskTab;
      render();
    });
  });

  document.querySelectorAll("[data-status-filter]").forEach(btn => {
    btn.addEventListener("click", () => {
      appState.activeStatusFilter = btn.dataset.statusFilter;
      render();
    });
  });

  document.querySelectorAll("[data-help-filter]").forEach(btn => {
    btn.addEventListener("click", () => {
      appState.activeHelpFilter = btn.dataset.helpFilter;
      render();
    });
  });

  document.getElementById("exportGradesBtn")?.addEventListener("click", exportGradesCsv);
}

/* ==========================================================================
   BOOTSTRAP
   ========================================================================== */

async function initTeacherApp() {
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
  document.getElementById("manageRolesBtn")?.addEventListener("click", openRoleManagementModal);
  document.getElementById("refreshDataBtn")?.addEventListener("click", () => {
    loadTeacherData();
    showToast("Menyegarkan data dari Supabase...");
  });

  const authResult = await requireRoleAuth("teacher", {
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

  await loadTeacherData();
  subscribeTeacherRealtime();
}

initTeacherApp();

