// ============================================================================
// KelasKu — Controller Halaman Login & Registrasi (Google OAuth)
// ============================================================================

import { initLoginGuard, signInWithGoogle } from "./auth.js";
import { esc, showToast } from "./ui.js";

const googleBtn = document.getElementById("googleLoginBtn");
const statusBox = document.getElementById("loginStatusBox");
const errorBox = document.getElementById("loginErrorBox");
const configNotice = document.getElementById("configNotice");

function setLoading(loading, message = "") {
  if (googleBtn) {
    googleBtn.disabled = loading;
    googleBtn.classList.toggle("is-loading", loading);
  }
  if (statusBox) {
    if (loading && message) {
      statusBox.textContent = message;
      statusBox.hidden = false;
    } else {
      statusBox.hidden = true;
    }
  }
}

function showError(message) {
  if (!errorBox) return;
  errorBox.innerHTML = `
    <div class="auth-alert-error">
      <span>⚠️</span>
      <div>${esc(message)}</div>
    </div>
  `;
  errorBox.hidden = false;
}

function clearError() {
  if (errorBox) {
    errorBox.innerHTML = "";
    errorBox.hidden = true;
  }
}

setLoading(true, "Memeriksa sesi login...");

initLoginGuard({
  onChecking: (msg) => {
    clearError();
    setLoading(true, msg);
  },
  onError: (msg) => {
    setLoading(false);
    showError(msg);
  },
  onReady: ({ configured, issue }) => {
    setLoading(false);
    if (!configured) {
      if (configNotice) {
        if (issue) {
          configNotice.innerHTML = `<strong>Konfigurasi Supabase Diperlukan:</strong><br>${esc(issue)}<br><small>Periksa file <code>supabase.js</code> (gunakan Project URL &amp; Publishable Key).</small>`;
        }
        configNotice.hidden = false;
      }
      if (googleBtn) googleBtn.disabled = true;
    } else {
      if (configNotice) configNotice.hidden = true;
      if (googleBtn) googleBtn.disabled = false;
    }
  }
});

googleBtn?.addEventListener("click", async () => {
  clearError();
  setLoading(true, "Mengarahkan ke halaman login Google...");
  try {
    await signInWithGoogle();
  } catch (err) {
    setLoading(false);
    const msg = err?.message || "Gagal memulai autentikasi Google.";
    showError(msg);
    showToast(msg, "error");
  }
});

