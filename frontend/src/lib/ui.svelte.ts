// ============================================================================
// STATE GLOBAL UI: TOAST NOTIFIKASI, FORM MODAL, KONFIRMASI, & POLLING
// Memungkinkan halaman mana saja memicu notifikasi, dialog, atau interval auto-refresh.
// ============================================================================
import type { Field } from './tipe';

export interface Toast { id: number; pesan: string; tipe: 'ok' | 'err'; hilang: boolean; }

export interface FormModal {
    title: string;
    fields: Field[];
    data: Record<string, unknown>;
    onSubmit: (values: Record<string, string | number>) => Promise<void>;
}

export interface Konfirmasi {
    pesan: string;
    okLabel: string;
    jawab: (ya: boolean) => void;
}

// State reaktif UI yang dirender sekali di App.svelte.
export const ui = $state<{ toasts: Toast[]; form: FormModal | null; konfirmasi: Konfirmasi | null }>({
    toasts: [], form: null, konfirmasi: null
});

// Counter inkremental agar tiap toast memiliki id unik.
let nomor = 0;

// Tampilkan notifikasi toast di pojok kanan bawah.
// Setelah 2,8 detik mulai animasi keluar (hilang = true), lalu dihapus total pada detik ke-3,2.
export function toast(pesan: string, tipe: Toast['tipe'] = 'ok') {
    const id = ++nomor;
    ui.toasts.push({ id, pesan, tipe, hilang: false });
    setTimeout(() => {
        const t = ui.toasts.find(x => x.id === id);
        if (t) t.hilang = true;
    }, 2800);
    setTimeout(() => { ui.toasts = ui.toasts.filter(x => x.id !== id); }, 3200);
}

// Pengganti confirm() bawaan browser berbasis Promise.
// Mengembalikan Promise<boolean> yang selesai ketika pengguna klik OK atau Batal di Modal.
export function konfirmasi(pesan: string, okLabel = 'Hapus'): Promise<boolean> {
    return new Promise(resolve => {
        ui.konfirmasi = {
            pesan, okLabel,
            jawab: ya => { ui.konfirmasi = null; resolve(ya); }
        };
    });
}

// Buka modal form tambah/ubah data master dengan konfigurasi field dan handler submit tertentu.
export function bukaForm(form: FormModal) {
    ui.form = form;
}

// Jalankan callback fn secara berkala tiap ms milidetik, tapi jeda otomatis jika tab browser tidak aktif (hemat API).
// Mengembalikan fungsi cleanup untuk dipakai langsung sebagai return dari $effect().
export function ulang(fn: () => void, ms: number): () => void {
    const t = setInterval(() => { if (!document.hidden) fn(); }, ms);
    return () => clearInterval(t);
}
