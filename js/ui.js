// ============================================================================
// KelasKu — Utilitas UI Bersama, Modal, Toast, Profile, & Modul Reader
// ============================================================================

import { getInitials, updateOwnProfile, signOutAndRedirect } from "./auth.js";

export function esc(str = "") {
  return String(str ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

export function showToast(message, type = "info") {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.remove("toast-success", "toast-error", "show");
  if (type === "success") toast.classList.add("toast-success");
  if (type === "error") toast.classList.add("toast-error");
  // Trigger reflow for repeated toasts
  void toast.offsetWidth;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 3200);
}

export function setAuthGateMessage(message, isVisible = true) {
  const gate = document.getElementById("authGate");
  const msgEl = document.getElementById("authGateMsg");
  const appShell = document.getElementById("appShell");
  if (msgEl && message) msgEl.textContent = message;
  if (gate) {
    gate.hidden = !isVisible;
    gate.style.display = isVisible ? "flex" : "none";
  }
  if (appShell) appShell.style.display = isVisible ? "none" : "flex";
}

export function formatDateId(dateInput, withTime = false) {
  if (!dateInput) return "—";
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  const opts = withTime
    ? { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }
    : { day: "2-digit", month: "short", year: "numeric" };
  return d.toLocaleDateString("id-ID", opts);
}

export function formatTodayBanner() {
  return new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

export function renderAvatar(profile, extraClass = "", sizePx = null) {
  const initials = esc(getInitials(profile?.full_name, profile?.email));
  const sizeStyle = sizePx ? `width:${sizePx}px;height:${sizePx}px;` : "";
  const url = profile?.avatar_url;
  if (url && /^https?:\/\//i.test(url)) {
    return `<div class="avatar ${extraClass}" style="${sizeStyle}padding:0;overflow:hidden"><img src="${esc(url)}" alt="${esc(profile?.full_name || 'Avatar')}" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;display:block"></div>`;
  }
  return `<div class="avatar ${extraClass}" style="${sizeStyle}">${initials}</div>`;
}

export function updateSidebarProfile(profile) {
  const isTeacher = profile?.role === "teacher";
  const profileAvatar = document.getElementById("profileAvatar");
  const profileName = document.getElementById("profileName");
  const profileRole = document.getElementById("profileRole");

  if (profileAvatar) {
    profileAvatar.className = isTeacher ? "avatar teacher" : "avatar";
    if (profile?.avatar_url && /^https?:\/\//i.test(profile.avatar_url)) {
      profileAvatar.style.padding = "0";
      profileAvatar.style.overflow = "hidden";
      profileAvatar.innerHTML = `<img src="${esc(profile.avatar_url)}" alt="${esc(profile.full_name || 'Profil')}" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;display:block">`;
    } else {
      profileAvatar.style.padding = "";
      profileAvatar.textContent = getInitials(profile?.full_name, profile?.email);
    }
  }
  if (profileName) {
    profileName.textContent = profile?.full_name || profile?.email || (isTeacher ? "Pengajar" : "Pelajar");
  }
  if (profileRole) {
    profileRole.textContent = isTeacher ? "Pengajar Terverifikasi" : "Pelajar · Akun Google";
  }
}

export function header(scopeLabel, title, subtitle, action = "") {
  return `
    <div class="page-heading">
      <div>
        <p class="eyebrow">${esc(scopeLabel)}</p>
        <h1>${esc(title)}</h1>
        <p>${esc(subtitle)}</p>
      </div>
      ${action ? `<div class="heading-actions">${action}</div>` : ""}
    </div>
  `;
}

export function statCard(icon, color, label, value, note) {
  return `
    <div class="card stat-card">
      <div class="stat-icon ${color}">${icon}</div>
      <div>
        <div class="stat-label">${esc(label)}</div>
        <div class="stat-value">${esc(String(value))}</div>
        <div class="stat-note">${esc(note)}</div>
      </div>
    </div>
  `;
}

export function scorePct(correct, total) {
  return total ? Math.round((correct / total) * 100) : 0;
}

export function statusClass(status = "") {
  if (/konsisten|tinggi|tuntas|selesai|dijawab/i.test(status)) return "green";
  if (/perkembangan|sedang|cukup/i.test(status)) return "purple";
  if (/latihan|rekomendasi/i.test(status)) return "orange";
  return "pink";
}

export function openModal(html, isLarge = false) {
  const content = document.getElementById("modalContent");
  const backdrop = document.getElementById("modalBackdrop");
  const modalEl = document.querySelector(".modal");
  if (!content || !backdrop) return;
  if (modalEl) {
    modalEl.classList.toggle("modal-large", Boolean(isLarge));
  }
  content.innerHTML = html;
  backdrop.hidden = false;
  document.body.style.overflow = "hidden";
}

export function closeModal() {
  const backdrop = document.getElementById("modalBackdrop");
  const content = document.getElementById("modalContent");
  const modalEl = document.querySelector(".modal");
  if (!backdrop) return;
  backdrop.hidden = true;
  if (modalEl) modalEl.classList.remove("modal-large");
  if (content) content.innerHTML = "";
  document.body.style.overflow = "";
}

export function bindGlobalModalAndShellListeners({ onLogout } = {}) {
  document.getElementById("modalClose")?.addEventListener("click", closeModal);
  document.getElementById("modalBackdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "modalBackdrop") closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });
  document.getElementById("mobileMenu")?.addEventListener("click", () => {
    document.getElementById("sidebar")?.classList.toggle("open");
  });

  const handleLogoutClick = async () => {
    if (!confirm("Apakah Anda yakin ingin keluar dari akun KelasKu?")) return;
    if (onLogout) await onLogout();
    await signOutAndRedirect();
  };

  document.getElementById("logoutBtn")?.addEventListener("click", handleLogoutClick);
  document.getElementById("sidebarLogoutBtn")?.addEventListener("click", handleLogoutClick);
}

/**
 * Mengurai teks `=== BAB 1: Judul ===` atau JSON chapters menjadi array bab siap baca.
 */
export function resolveMaterialChapters(material) {
  if (Array.isArray(material?.chapters) && material.chapters.length > 0) {
    return material.chapters;
  }

  const raw = String(material?.content || material?.summary || material?.description || "").trim();
  if (raw.includes("=== BAB")) {
    const parts = raw.split(/=== BAB \d+:?\s*/i).filter(Boolean);
    if (parts.length > 0) {
      return parts.map((part, idx) => {
        const lines = part.trim().split("\n");
        const title = lines[0].replace(/===/g, "").trim() || `Bab ${idx + 1}`;
        const body = lines.slice(1).join("\n").trim();
        return {
          title,
          content: `<p>${esc(body).replace(/\n\n+/g, "</p><p>").replace(/\n/g, "<br>")}</p>`
        };
      });
    }
  }

  return [
    {
      title: "Ringkasan Konsep Utama",
      content: `
        <p>${esc(material?.summary || material?.description || "")}</p>
        ${raw ? `
          <div class="callout-box callout-tip">
            <span class="callout-icon">💡</span>
            <div>
              <span class="callout-title">Materi Pembelajaran</span>
              <p style="margin:0;white-space:pre-line">${esc(raw)}</p>
            </div>
          </div>
        ` : ""}
      `
    }
  ];
}

/**
 * Membuka Modul Reader Interaktif untuk Pelajar maupun Pratinjau Pengajar.
 */
export function openModuleReader({
  material,
  className = "Kelas Pembelajaran",
  isTeacher = false,
  isDone = false,
  activeChapIdx = -1,
  onBackToSummary,
  onToggleDone,
  onStartQuiz,
  onEditMaterial
}) {
  if (!material) return;
  const chapters = resolveMaterialChapters(material);
  const fileName = material.file_name || `Modul_${(material.title || "Materi").replace(/\s+/g, "_")}.pdf`;
  const readTime = material.estimated_time || "6 menit baca";

  const renderChapterContent = (idx) => {
    if (idx === -1) {
      return chapters.map((ch, i) => `
        <article class="chapter-card" id="chapterCard_${i}">
          <h3><span class="chap-num">${i + 1}</span> ${esc(ch.title)}</h3>
          <div class="chapter-html">${ch.content}</div>
        </article>
      `).join("");
    }
    const ch = chapters[idx] || chapters[0];
    return `
      <article class="chapter-card" id="chapterCard_${idx}">
        <h3><span class="chap-num">${idx + 1}</span> ${esc(ch.title)}</h3>
        <div class="chapter-html">${ch.content}</div>
      </article>
    `;
  };

  const html = `
    <div class="module-reader">
      <div class="module-reader-header">
        <div class="module-reader-badge-row">
          <span class="pill purple">${esc(className)}</span>
          <span class="pill pink">📄 ${esc(fileName)}</span>
          <span class="pill green">⏱️ ${esc(readTime)}</span>
          ${!isTeacher ? (
            isDone
              ? `<span class="pill green" style="font-weight:700">✓ Sudah Ditandai Selesai</span>`
              : `<span class="pill pink">● Sedang Dipelajari</span>`
          ) : `<span class="pill purple">👁️ Mode Pratinjau Pengajar</span>`}
        </div>
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap">
          <div>
            <h2 style="margin:0 0 4px;font-size:22px;display:flex;align-items:center;gap:10px">
              <span style="font-size:22px">${esc(material.icon || "▤")}</span> ${esc(material.title)}
            </h2>
            <p style="margin:0;color:var(--muted);font-size:12.5px">${esc(material.description)}</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-shrink:0">
            <button class="soft-btn btn-sm" id="btnDownloadDoc" type="button">📥 Unduh Materi</button>
            <button class="secondary-btn btn-sm" id="btnPrintDoc" type="button">🖨️ Cetak / PDF</button>
          </div>
        </div>
      </div>

      <div class="module-chapter-nav" id="moduleChapterNav">
        <button class="chapter-nav-btn ${activeChapIdx === -1 ? "active" : ""}" data-chap="-1" type="button">
          📖 Baca Semua Bab (${chapters.length})
        </button>
        ${chapters.map((ch, idx) => `
          <button class="chapter-nav-btn ${activeChapIdx === idx ? "active" : ""}" data-chap="${idx}" type="button">
            Bab ${idx + 1}: ${esc((ch.title || "").split(":")[0] || ch.title)}
          </button>
        `).join("")}
      </div>

      <div class="module-reader-body" id="moduleReaderBody">
        ${renderChapterContent(activeChapIdx)}
      </div>

      <div class="module-reader-footer">
        <div style="display:flex;align-items:center;gap:8px">
          ${onBackToSummary ? `<button class="secondary-btn btn-sm" id="btnBackToTopicSummary" type="button">← Kembali ke Ringkasan</button>` : `<button class="secondary-btn btn-sm" id="btnCloseReader" type="button">Tutup</button>`}
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          ${!isTeacher ? `
            <button class="soft-btn btn-sm" id="btnToggleDoneInReader" type="button">
              ${isDone ? "✓ Tandai Belum Selesai" : "✓ Tandai Materi Selesai"}
            </button>
            ${onStartQuiz ? `
              <button class="primary-btn btn-sm" id="btnQuizFromReader" type="button">
                Uji Pemahaman di Kuis →
              </button>
            ` : ""}
          ` : `
            ${onEditMaterial ? `<button class="primary-btn btn-sm" id="btnEditFromReader" type="button">✏️ Edit Konten Modul Ini</button>` : ""}
          `}
        </div>
      </div>
    </div>
  `;

  openModal(html, true);

  document.querySelectorAll("#moduleChapterNav .chapter-nav-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      openModuleReader({
        material,
        className,
        isTeacher,
        isDone,
        activeChapIdx: Number(btn.dataset.chap),
        onBackToSummary,
        onToggleDone,
        onStartQuiz,
        onEditMaterial
      });
    });
  });

  document.querySelectorAll(".copy-code-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const codeText = btn.dataset.code || btn.closest(".code-box")?.querySelector("code")?.textContent || "";
      if (!codeText) return;
      navigator.clipboard?.writeText(codeText).then(() => {
        const orig = btn.textContent;
        btn.textContent = "✓ Tersalin!";
        showToast("Kode berhasil disalin ke clipboard!", "success");
        setTimeout(() => { btn.textContent = orig; }, 2000);
      }).catch(() => showToast("Kode disalin."));
    });
  });

  document.querySelectorAll(".self-check-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const ans = btn.nextElementSibling;
      if (ans) {
        ans.hidden = !ans.hidden;
        btn.textContent = ans.hidden ? "👁️ Lihat Pembahasan Jawaban" : "Sembunyikan Pembahasan";
      }
    });
  });

  document.getElementById("btnDownloadDoc")?.addEventListener("click", () => {
    let textContent = `=======================================================\n`;
    textContent += `KELASKU — MODUL PEMBELAJARAN DARING\n`;
    textContent += `Kelas          : ${className}\n`;
    textContent += `Topik Materi   : ${material.title}\n`;
    textContent += `Deskripsi      : ${material.description}\n`;
    textContent += `Waktu Baca     : ${readTime}\n`;
    textContent += `=======================================================\n\n`;
    if (material.summary) {
      textContent += `RINGKASAN KONSEP:\n${material.summary}\n\n`;
    }
    chapters.forEach((ch, i) => {
      textContent += `-------------------------------------------------------\n`;
      textContent += `BAB ${i + 1}: ${(ch.title || "").toUpperCase()}\n`;
      textContent += `-------------------------------------------------------\n`;
      const cleanText = String(ch.content || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      textContent += `${cleanText}\n\n`;
    });

    const blob = new Blob([textContent], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName.replace(/\.pdf$/i, "") + "_Materi.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Berkas materi "${material.title}" berhasil diunduh!`, "success");
  });

  document.getElementById("btnPrintDoc")?.addEventListener("click", () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      return showToast("Gagal membuka jendela cetak. Periksa izin pop-up browser.", "error");
    }
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${esc(material.title)} — KelasKu</title>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6; padding: 40px; color: #222; }
          h1 { color: #b83d72; border-bottom: 2px solid #b83d72; padding-bottom: 8px; }
          h2 { color: #333; margin-top: 24px; border-bottom: 1px solid #ddd; padding-bottom: 4px; }
          .meta { color: #666; font-size: 14px; margin-bottom: 24px; }
          pre { background: #f4f4f4; padding: 12px; border-radius: 6px; font-size: 13px; overflow-x: auto; }
          .callout-box { background: #fdf5f8; border-left: 4px solid #d9578d; padding: 12px; margin: 14px 0; }
        </style>
      </head>
      <body>
        <h1>${esc(material.title)}</h1>
        <div class="meta"><strong>Kelas:</strong> ${esc(className)} | <strong>Waktu Baca:</strong> ${esc(readTime)}</div>
        <p>${esc(material.summary || material.description)}</p>
        <hr>
        ${chapters.map((ch, idx) => `<h2>Bab ${idx + 1}: ${esc(ch.title)}</h2><div>${ch.content}</div>`).join("")}
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 300);
  });

  document.getElementById("btnBackToTopicSummary")?.addEventListener("click", () => {
    closeModal();
    onBackToSummary?.();
  });

  document.getElementById("btnCloseReader")?.addEventListener("click", closeModal);

  document.getElementById("btnToggleDoneInReader")?.addEventListener("click", async () => {
    if (!onToggleDone) return;
    const nextDone = await onToggleDone(!isDone);
    openModuleReader({
      material,
      className,
      isTeacher,
      isDone: nextDone,
      activeChapIdx,
      onBackToSummary,
      onToggleDone,
      onStartQuiz,
      onEditMaterial
    });
  });

  document.getElementById("btnQuizFromReader")?.addEventListener("click", async () => {
    if (onToggleDone && !isDone) {
      await onToggleDone(true);
    }
    closeModal();
    onStartQuiz?.();
  });

  document.getElementById("btnEditFromReader")?.addEventListener("click", () => {
    closeModal();
    onEditMaterial?.();
  });
}

/**
 * Modal Profil Pengguna (Edit nama tampilan & melihat identitas Google + role DB).
 */
export function openProfileModal(profile, { onProfileUpdated } = {}) {
  const isTeacher = profile?.role === "teacher";
  openModal(`
    <p class="eyebrow">Akun & Identitas Pengguna</p>
    <h2>Profil Saya</h2>
    <p>Identitas terhubung dengan akun Google dan tersimpan di database Supabase.</p>

    <div class="card card-pad" style="background:#fff9fc;border-color:#f3dce7;margin:16px 0;display:flex;align-items:center;gap:14px">
      ${renderAvatar(profile, isTeacher ? "teacher" : "", 54)}
      <div style="min-width:0;flex:1">
        <strong style="font-size:15px;display:block">${esc(profile?.full_name || "Pengguna")}</strong>
        <span class="muted small" style="display:block;margin-top:2px">${esc(profile?.email || "")}</span>
        <div style="margin-top:6px">
          <span class="pill ${isTeacher ? "purple" : "pink"}">
            ${isTeacher ? "👩‍🏫 Role: Pengajar (teacher)" : "🎓 Role: Pelajar (student)"}
          </span>
        </div>
      </div>
    </div>

    <form id="profileUpdateForm" class="form-grid">
      <div class="field full">
        <label for="profileFullNameInput">Nama Lengkap Tampilan</label>
        <input id="profileFullNameInput" required minlength="2" value="${esc(profile?.full_name || "")}" placeholder="Nama lengkap Anda">
      </div>
      <div class="field full">
        <label>Role Akun (Ditetapkan di Database)</label>
        <input value="${isTeacher ? "Pengajar (teacher)" : "Pelajar (student)"}" disabled style="background:#f9f4f7;color:var(--muted);cursor:not-allowed">
        <small class="muted">Role hanya dapat diubah oleh administrator atau pengajar yang berwenang melalui database.</small>
      </div>
      <div class="field full button-row" style="margin-top:8px">
        <button class="primary-btn" type="submit" id="saveProfileBtn">Simpan Perubahan Profil</button>
        <button class="secondary-btn" type="button" id="closeProfileModalBtn">Tutup</button>
      </div>
    </form>
  `);

  document.getElementById("closeProfileModalBtn")?.addEventListener("click", closeModal);
  document.getElementById("profileUpdateForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("saveProfileBtn");
    const newName = document.getElementById("profileFullNameInput").value.trim();
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Menyimpan...";
    }
    try {
      const updated = await updateOwnProfile(profile.id, newName);
      updateSidebarProfile(updated);
      onProfileUpdated?.(updated);
      closeModal();
      showToast("Profil berhasil diperbarui!", "success");
    } catch (err) {
      showToast(err.message || "Gagal memperbarui profil.", "error");
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Simpan Perubahan Profil";
      }
    }
  });
}

