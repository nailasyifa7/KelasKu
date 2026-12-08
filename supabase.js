// ============================================================================
// KelasKu — Konfigurasi Supabase Client
// ============================================================================
// PENTING:
// 1. Isi SUPABASE_URL dengan Project URL Supabase Anda
//    (contoh: "https://abcdefghijklmno.supabase.co").
// 2. Isi SUPABASE_ANON_KEY dengan Publishable Key / anon key (sb_publishable_...
//    atau eyJ...) dari Project Settings -> API Keys di Supabase Dashboard.
// 3. JANGAN PERNAH menaruh Secret Key (sb_secret_...) atau service_role key
//    di file frontend!
// ============================================================================

export const SUPABASE_URL = "https://fljloysypmenkyrnzhlj.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_YY9judIgttFq7kjVTaJJiA_Kw1F-QmO";

export function getSupabaseConfigIssue() {
  const url = typeof SUPABASE_URL === "string" ? SUPABASE_URL.trim() : "";
  const key = typeof SUPABASE_ANON_KEY === "string" ? SUPABASE_ANON_KEY.trim() : "";

  if (!url || url.includes("YOUR_PROJECT_REF") || url.includes("YOUR_SUPABASE")) {
    return "SUPABASE_URL belum diisi dengan Project URL Supabase Anda (contoh: https://xxxx.supabase.co).";
  }
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) && !/^https?:\/\/.+/i.test(url)) {
    return "SUPABASE_URL tidak valid. Pastikan diisi Project URL (https://xxxx.supabase.co), bukan API Key.";
  }
  if (/^sb_(publishable|secret)_/i.test(url)) {
    return "SUPABASE_URL terisi API Key. Pindahkan Publishable Key ke SUPABASE_ANON_KEY dan isi SUPABASE_URL dengan Project URL (https://xxxx.supabase.co).";
  }
  if (!key || key.includes("YOUR_SUPABASE") || key.length < 20) {
    return "SUPABASE_ANON_KEY belum diisi dengan Publishable Key / anon key Supabase Anda.";
  }
  if (/^sb_secret_/i.test(key)) {
    return "Keamanan: SUPABASE_ANON_KEY tidak boleh menggunakan Secret Key (sb_secret_...). Gunakan Publishable Key (sb_publishable_...) atau anon public key.";
  }
  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    return "Library @supabase/supabase-js gagal dimuat dari CDN. Periksa koneksi internet Anda lalu muat ulang halaman.";
  }
  return null;
}

export const isSupabaseConfigured = getSupabaseConfigIssue() === null;

let supabaseClient = null;

if (isSupabaseConfigured) {
  supabaseClient = window.supabase.createClient(SUPABASE_URL.trim(), SUPABASE_ANON_KEY.trim(), {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });
}

export const supabase = supabaseClient;

/**
 * Menghasilkan URL absolut untuk halaman target di origin & direktori saat ini.
 */
export function buildPageUrl(pageName) {
  return new URL(pageName, window.location.href).href;
}

/**
 * Mengubah pesan error teknis Supabase menjadi pesan yang mudah dimengerti.
 */
export function formatSupabaseError(error, fallback = "Terjadi kesalahan saat berkomunikasi dengan server.") {
  if (!error) return fallback;
  const msg = error.message || error.error_description || String(error);
  if (/invalid api key|apikey/i.test(msg)) {
    return "API Key Supabase tidak valid. Periksa SUPABASE_ANON_KEY (Publishable Key) pada supabase.js.";
  }
  if (/PGRST205|schema cache|relation .*profiles.* does not exist/i.test(msg)) {
    return "Tabel database 'profiles' belum dibuat di Supabase. Jalankan seluruh isi file supabase_schema.sql di SQL Editor Supabase Anda.";
  }
  if (/forbidden use of secret api key/i.test(msg)) {
    return "Keamanan: Secret Key tidak diizinkan di browser. Gunakan Publishable Key (sb_publishable_...) pada supabase.js.";
  }
  if (/provider is not enabled|unsupported provider/i.test(msg)) {
    return "Provider Google OAuth belum diaktifkan di Supabase Dashboard -> Authentication -> Providers -> Google.";
  }
  if (/invalid login|oauth/i.test(msg)) {
    return "Proses autentikasi Google gagal atau dibatalkan. Silakan coba lagi.";
  }
  if (/network|fetch/i.test(msg)) {
    return "Koneksi ke server Supabase terganggu. Periksa Project URL dan jaringan internet Anda.";
  }
  if (/row-level security|permission denied|violates row-level/i.test(msg)) {
    return "Akses ditolak oleh kebijakan keamanan database (RLS).";
  }
  if (/duplicate key|already exists/i.test(msg)) {
    return "Data tersebut sudah ada di database.";
  }
  return msg || fallback;
}
