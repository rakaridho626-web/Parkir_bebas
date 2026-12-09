// ============================================================================
// UTILITAS CETAK & SVELTE ACTIONS (use:kePanel, use:fokus)
// Mengatur mekanisme cetak struk/laporan via window.print() serta helper DOM.
// ============================================================================
import { mount, unmount, type Component } from 'svelte';

// [KISI 3 - PENGATURAN CETAK & PEMULIHAN BATAL/GAGAL] Cetak satu komponen Svelte (Struk atau LaporanA4) ke printer / Save as PDF.
// Cara kerja:
// 1. Mount komponen ke wadah khusus #print-area di index.html
// 2. Tambah class 'printing' di <body> agar CSS @media print menyembunyikan elemen lain
// 3. Buka dialog cetak browser; setelah selesai ('afterprint'), bersihkan DOM & unmount komponen
export function cetak<P extends Record<string, unknown>>(komponen: Component<P>, props: P) {
    const area = document.getElementById('print-area')!;
    const isi = mount(komponen, { target: area, props });
    document.body.classList.add('printing');
    window.addEventListener('afterprint', () => {
        document.body.classList.remove('printing');
        unmount(isi);
    }, { once: true });
    window.print();
}

// Svelte action (use:kePanel): memindahkan elemen overlay (seperti pratinjau cetak)
// langsung ke dalam .owner agar posisi fixed menutupi seluruh layar tanpa terpotong overflow parent.
export function kePanel(el: HTMLElement) {
    document.querySelector('.owner')?.appendChild(el);
}

// Svelte action (use:fokus): memberi fokus otomatis ke input/tombol saat elemen pertama kali tampil.
export function fokus(el: HTMLElement) {
    el.focus();
}
