// ============================================================================
// MANAJEMEN SESI LOGIN PENGGUNA (Svelte 5 Runes)
// Ekstensi .svelte.ts memungkinkan pemakaian rune $state di luar file .svelte,
// sehingga status login (auth.user) otomatis reaktif di seluruh komponen.
// ============================================================================
import type { User } from './tipe';

// [KISI 1 - PENYIMPANAN SESI KLIEN] Kunci penyimpanan data user di localStorage browser agar sesi bertahan saat refresh.
const KUNCI = 'parkir_user';

// Ambil dan parse data user dari localStorage.
// Pakai try/catch agar aplikasi tidak crash kalau isi localStorage rusak/korup.
function bacaUser(): User | null {
    try { return JSON.parse(localStorage.getItem(KUNCI) ?? 'null'); } catch { return null; }
}

// State reaktif global: null = belum login (tampil Landing), terisi = sudah login (tampil Panel).
export const auth = $state<{ user: User | null }>({ user: bacaUser() });

// Dipanggil setelah login berhasil: simpan profil user ke localStorage dan perbarui state reaktif.
export function simpanUser(user: User) {
    localStorage.setItem(KUNCI, JSON.stringify(user));
    auth.user = user;
}

// Dipanggil saat logout: bersihkan data user dari localStorage dan reset state menjadi null.
export function hapusUser() {
    localStorage.removeItem(KUNCI);
    auth.user = null;
}
