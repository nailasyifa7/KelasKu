// ============================================================================
// KelasKu — Modul Autentikasi Google & Verifikasi Role (Supabase Auth + DB)
// ============================================================================

import {
  supabase,
  isSupabaseConfigured,
  getSupabaseConfigIssue,
  buildPageUrl,
  formatSupabaseError
} from "../supabase.js";

/**
 * Menghasilkan inisial 2 huruf dari nama lengkap atau email.
 */
export function getInitials(name = "", email = "") {
  const source = (name || email || "KK").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

/**
 * Memulai proses login / registrasi menggunakan Google OAuth via Supabase Auth.
 */
export async function signInWithGoogle() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Konfigurasi Supabase di supabase.js belum diisi.");
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: buildPageUrl("login.html"),
      queryParams: {
        access_type: "offline",
        prompt: "select_account"
      }
    }
  });

  if (error) {
    throw new Error(formatSupabaseError(error));
  }
  return data;
}

/**
 * Mengambil profil dan role langsung dari tabel `profiles` di Supabase.
 * Jika pengguna baru belum memiliki baris profil, sistem membuatkannya dengan
 * role default 'student' (tidak pernah otomatis 'teacher').
 */
export async function fetchAndEnsureProfile(user) {
  if (!supabase || !user) return null;

  const meta = user.user_metadata || {};
  const googleName = (meta.full_name || meta.name || user.email?.split("@")[0] || "Pengguna KelasKu").trim();
  const googleAvatar = (meta.avatar_url || meta.picture || "").trim();

  const { data: existing, error: selectErr } = await supabase
    .from("profiles")
    .select("id, full_name, email, avatar_url, role, created_at")
    .eq("id", user.id)
    .maybeSingle();

  if (selectErr) {
    throw new Error(formatSupabaseError(selectErr, "Gagal memeriksa profil pengguna di database."));
  }

  if (existing) {
    // Sinkronkan nama/avatar/email kosong tanpa menyentuh kolom role
    const patch = {};
    if (!existing.full_name && googleName) patch.full_name = googleName;
    if (!existing.avatar_url && googleAvatar) patch.avatar_url = googleAvatar;
    if (!existing.email && user.email) patch.email = user.email;

    if (Object.keys(patch).length > 0) {
      const { data: updated } = await supabase
        .from("profiles")
        .update(patch)
        .eq("id", user.id)
        .select("id, full_name, email, avatar_url, role, created_at")
        .single();
      if (updated) return updated;
    }
    return existing;
  }

  // Pengguna baru belum punya baris di profiles -> buat sebagai student
  const { data: created, error: insertErr } = await supabase
    .from("profiles")
    .insert({
      id: user.id,
      full_name: googleName,
      email: user.email || "",
      avatar_url: googleAvatar,
      role: "student"
    })
    .select("id, full_name, email, avatar_url, role, created_at")
    .single();

  if (insertErr) {
    throw new Error(formatSupabaseError(insertErr, "Gagal menyimpan profil pengguna baru."));
  }

  return created;
}

/**
 * Mengarahkan pengguna ke halaman dashboard sesuai role di database.
 */
export function redirectToRoleDashboard(role) {
  if (role === "teacher") {
    window.location.replace(buildPageUrl("teacher.html"));
  } else if (role === "student") {
    window.location.replace(buildPageUrl("student.html"));
  } else {
    window.location.replace(buildPageUrl("login.html"));
  }
}

/**
 * Penjaga halaman login (login.html).
 * Jika user sudah memiliki sesi valid, langsung arahkan ke halaman sesuai rolenya.
 */
export async function initLoginGuard({ onReady, onError, onChecking }) {
  const configIssue = getSupabaseConfigIssue();
  if (configIssue || !isSupabaseConfigured || !supabase) {
    onReady?.({ configured: false, issue: configIssue });
    return;
  }

  // Periksa apakah callback OAuth mengembalikan parameter error di URL
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const oauthError = searchParams.get("error_description") || searchParams.get("error") || hashParams.get("error_description") || hashParams.get("error");
  if (oauthError) {
    onError?.(`Autentikasi Google gagal: ${oauthError}`);
    window.history.replaceState({}, document.title, buildPageUrl("login.html"));
  }

  const hasAuthCallbackParams = searchParams.has("code") || hashParams.has("access_token");
  if (hasAuthCallbackParams) {
    onChecking?.("Menyelesaikan autentikasi Google...");
  }

  let redirected = false;
  let inFlightCheck = null;

  const handleSession = async (session) => {
    if (!session || !session.user || redirected) return false;
    if (inFlightCheck) return inFlightCheck;

    inFlightCheck = (async () => {
      onChecking?.("Memverifikasi akun dan role pengguna...");
      try {
        const profile = await fetchAndEnsureProfile(session.user);
        if (!profile || (profile.role !== "student" && profile.role !== "teacher")) {
          onError?.("Role akun Anda belum valid. Hubungi admin atau pengajar yang berwenang.");
          return false;
        }
        redirected = true;
        redirectToRoleDashboard(profile.role);
        return true;
      } catch (err) {
        onError?.(err.message || "Gagal memverifikasi akun Anda.");
        return false;
      } finally {
        inFlightCheck = null;
      }
    })();

    return inFlightCheck;
  };

  supabase.auth.onAuthStateChange(async (event, session) => {
    if ((event === "SIGNED_IN" || event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") && session) {
      await handleSession(session);
    }
  });

  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (data?.session) {
      const didRedirect = await handleSession(data.session);
      if (didRedirect) return;
    } else if (hasAuthCallbackParams) {
      // Beri waktu singkat untuk event SIGNED_IN jika pertukaran kode PKCE sedang berjalan
      await new Promise((resolve) => setTimeout(resolve, 1200));
      if (redirected || inFlightCheck) {
        if (inFlightCheck) await inFlightCheck;
        if (redirected) return;
      }
    }
  } catch (err) {
    onError?.(formatSupabaseError(err, "Gagal memeriksa sesi login."));
  }

  if (!redirected) {
    onReady?.({ configured: true, issue: null });
  }
}

/**
 * Penjaga halaman dashboard (student.html / teacher.html).
 * Memastikan pengguna login, memverifikasi role langsung dari tabel `profiles`,
 * dan memantau perubahan status auth via onAuthStateChange.
 */
export async function requireRoleAuth(expectedRole, { onStatus, onRoleVerified, onError } = {}) {
  if (!isSupabaseConfigured || !supabase) {
    window.location.replace(buildPageUrl("login.html"));
    return null;
  }

  try {
    onStatus?.("Memverifikasi sesi login...");

    const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
    if (sessionErr || !sessionData?.session?.user) {
      window.location.replace(buildPageUrl("login.html"));
      return null;
    }

    const session = sessionData.session;
    onStatus?.("Memeriksa hak akses pengguna di database...");

    const profile = await fetchAndEnsureProfile(session.user);
    if (!profile) {
      window.location.replace(buildPageUrl("login.html"));
      return null;
    }

    if (profile.role !== expectedRole) {
      redirectToRoleDashboard(profile.role);
      return null;
    }

    // Pantau perubahan status login secara realtime
    supabase.auth.onAuthStateChange(async (event, updatedSession) => {
      if (event === "SIGNED_OUT" || !updatedSession?.user) {
        window.location.replace(buildPageUrl("login.html"));
        return;
      }
      if (event === "TOKEN_REFRESHED" || event === "SIGNED_IN" || event === "USER_UPDATED") {
        try {
          const freshProfile = await fetchAndEnsureProfile(updatedSession.user);
          if (!freshProfile) {
            window.location.replace(buildPageUrl("login.html"));
            return;
          }
          if (freshProfile.role !== expectedRole) {
            redirectToRoleDashboard(freshProfile.role);
            return;
          }
          onRoleVerified?.(freshProfile, updatedSession);
        } catch (e) {
          console.warn("Verifikasi ulang profil gagal:", e);
        }
      }
    });

    return { session, profile };
  } catch (err) {
    if (onError) {
      onError(err?.message || "Gagal memverifikasi hak akses Anda di database.");
      return null;
    }
    throw err;
  }
}

/**
 * Memperbarui nama lengkap pengguna pada tabel `profiles` (role tidak dapat diubah).
 */
export async function updateOwnProfile(userId, fullName) {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  const cleanName = String(fullName || "").trim();
  if (cleanName.length < 2) {
    throw new Error("Nama lengkap minimal 2 karakter.");
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({ full_name: cleanName })
    .eq("id", userId)
    .select("id, full_name, email, avatar_url, role, created_at")
    .single();

  if (error) {
    throw new Error(formatSupabaseError(error, "Gagal memperbarui profil."));
  }
  return data;
}

/**
 * Mengakhiri sesi Supabase Auth dan mengarahkan kembali ke login.html.
 */
export async function signOutAndRedirect() {
  try {
    if (supabase) {
      await supabase.auth.signOut();
    }
  } finally {
    window.location.replace(buildPageUrl("login.html"));
  }
}

