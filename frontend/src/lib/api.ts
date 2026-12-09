// ============================================================================
// KLIEN HTTP / PEMANGGIL API BACKEND
// Semua komunikasi ke server Express (GET, POST, PUT, DELETE) lewat file ini
// agar URL dasar, header JSON, dan penanganan pesan error seragam di satu tempat.
// ============================================================================
import { API_BASE } from './config';
import { hapusUser } from './auth.svelte';
import { toast } from './ui.svelte';

// [KISI 2 - FEEDBACK & ERROR RAMAH] Ubah pesan error teknis dari MySQL/Express jadi kalimat Indonesia yang mudah dipahami user.
function pesanMudah(teks = '', status: number): string {
    if (/Duplicate entry/i.test(teks)) return 'Data ini sudah ada.';
    if (/foreign key constraint/i.test(teks)) return 'Data masih dipakai transaksi, jadi tidak bisa dihapus.';
    if (/Data truncated|Incorrect|Data too long/i.test(teks)) return 'Isian tidak sesuai. Periksa lagi datanya.';
    return teks || `Terjadi kesalahan (${status}).`;
}

// [KISI 5 - INTEGRASI API] Fungsi inti pemanggil fetch() async/await, payload JSON, & error handling terpusat.
// Parameter generic <T> menentukan bentuk tipe data balikan dari backend.
async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const options: RequestInit = { method };
    // Jika mengirim payload (POST/PUT), pasang header Content-Type JSON dan serialisasi body-nya.
    if (body) {
        options.headers = { 'Content-Type': 'application/json' };
        options.body = JSON.stringify(body);
    }

    // Lakukan request jaringan; tangkap kegagalan koneksi (misal server mati / CORS / offline).
    let res: Response;
    try {
        res = await fetch(API_BASE + path, options);
    } catch {
        throw new Error('Server tidak bisa dihubungi. Pastikan backend sudah jalan.');
    }

    // Parse body JSON (fallback ke objek kosong kalau respons tidak punya body JSON valid).
    const data = await res.json().catch(() => ({}));
    // [KISI 1 - PENANGANAN SESI HABIS (401)] Jika server mengembalikan 401 di luar halaman login,
    // bersihkan sesi lokal otomatis agar router App.svelte langsung mengarahkan user kembali ke Landing.
    if (res.status === 401 && path !== '/auth/login') {
        hapusUser();
        toast('Sesi berakhir. Silakan login kembali.', 'err');
        throw new Error(pesanMudah(data.message, res.status));
    }
    // [KISI 5 - FORMAT JSON SUKSES/GAGAL] Jika status HTTP bukan 2xx atau backend menandai success: false, lempar Error untuk ditangkap UI.
    if (!res.ok || data.success === false) throw new Error(pesanMudah(data.message, res.status));
    return data as T;
}

// Objek pembantu yang dipakai seluruh halaman, contoh: api.get<Stats>('/stats').
export const api = {
    get: <T>(path: string) => request<T>('GET', path),
    post: <T>(path: string, body: unknown) => request<T>('POST', path, body),
    put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
    del: <T>(path: string) => request<T>('DELETE', path)
};
