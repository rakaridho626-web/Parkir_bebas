// ============================================================================
// UTILITAS PEMFORMATAN TEKS, RUPIAH, TANGGAL, & DURASI
// Kumpulan helper murni untuk menampilkan data mentah backend dalam format Indonesia.
// ============================================================================

type Tanggal = string | number | Date;

// Ubah huruf pertama menjadi kapital (contoh: "mobil" -> "Mobil").
// Dipakai karena enum jenis kendaraan di database tersimpan huruf kecil semua.
export function kapital(teks: string | null | undefined): string {
    const t = String(teks ?? '');
    return t.charAt(0).toUpperCase() + t.slice(1);
}

// [KISI 4 - FORMATTER RUPIAH] Format angka ke mata uang Rupiah tanpa desimal (contoh: 5000 -> "Rp 5.000").
export function rupiah(n: number | string): string {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency', currency: 'IDR', maximumFractionDigits: 0
    }).format(Number(n) || 0);
}

// [KISI 2 - FORMAT TANGGAL/WAKTU] Format stempel waktu ke gaya tanggal & jam Indonesia (contoh: "1 Nov 2026, 18.11").
export function tanggal(value: Tanggal | null | undefined): string {
    if (!value) return '-';
    return new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

// Hitung selisih waktu dari jam masuk hingga saat ini dalam format ringkas (contoh: "2j 15m").
export function lama(dari: Tanggal): string {
    const menit = Math.max(0, Math.floor((Date.now() - new Date(dari).getTime()) / 60000));
    const jam = Math.floor(menit / 60);
    return jam ? `${jam}j ${menit % 60}m` : `${menit}m`;
}

// Ambil tanggal lokal dalam format ISO YYYY-MM-DD (locale 'sv-SE' menghasilkan YYYY-MM-DD sesuai zona waktu lokal).
// Parameter offsetHari bisa negatif untuk mengambil tanggal beberapa hari lalu (contoh: -6 = 6 hari lalu).
export function hariIni(offsetHari = 0): string {
    const d = new Date();
    d.setDate(d.getDate() + offsetHari);
    return d.toLocaleDateString('sv-SE');
}

// Format rentang dua tanggal menjadi teks periode laporan (contoh: "26 Okt 2026 – 1 Nov 2026").
// Jika tanggal mulai dan sampai sama, tampilkan satu tanggal saja.
export function periode(mulai: string, sampai: string): string {
    const f = (d: string) => new Date(d + 'T00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    return mulai === sampai ? f(mulai) : `${f(mulai)} – ${f(sampai)}`;
}
