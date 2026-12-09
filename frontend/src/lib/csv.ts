// ============================================================================
// EKSPOR LAPORAN KE FILE CSV
// Mengubah data rekap transaksi menjadi file .csv siap buka di Microsoft Excel.
// ============================================================================
import { kapital, tanggal } from './format';
import type { BarisRekap } from './tipe';

// Format satu sel CSV dengan aman:
// - Nilai yang diawali karakter = + - @ diberi tanda petik tunggal (') agar tidak dieksekusi sebagai rumus Excel (CSV injection)
// - Semua tanda kutip ganda (") digandakan sesuai standar RFC 4180 lalu dibungkus tanda kutip
function sel(nilai: string | number): string {
    const teks = String(nilai);
    return `"${(/^[=+\-@]/.test(teks) ? `'${teks}` : teks).replace(/"/g, '""')}"`;
}

// Unduh rekap transaksi sebagai file CSV.
// Memakai pemisah titik koma (;) dan BOM UTF-8 ('\ufeff') agar Excel regional Indonesia otomatis memisah kolom dengan benar.
export function unduhCsv(rows: BarisRekap[], total: number, mulai: string, sampai: string) {
    const judul = ['Kode Tiket', 'Plat Nomor', 'Jenis', 'Masuk', 'Keluar', 'Durasi (jam)', 'Bayar'];
    const isi = rows.map(r => [
        r.kode_tiket, r.plat_nomor, kapital(r.jenis_kendaraan),
        tanggal(r.waktu_masuk), tanggal(r.waktu_keluar), r.durasi_jam, r.total_bayar
    ]);
    // Gabungkan baris header, seluruh baris transaksi, dan satu baris ringkasan Total di paling bawah.
    const baris = [judul, ...isi, ['Total', '', '', '', '', '', total]];
    const teks = '﻿' + baris.map(b => b.map(sel).join(';')).join('\r\n');

    // Buat URL sementara dari Blob, picu klik unduh lewat elemen <a>, lalu lepaskan memori objek URL.
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([teks], { type: 'text/csv;charset=utf-8' }));
    a.download = `rekap-parkir-${mulai}-sd-${sampai}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
}
