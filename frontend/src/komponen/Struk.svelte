<script lang="ts">
    // ============================================================================
    // KOMPONEN KERTAS THERMAL (KARCIS MASUK & STRUK PEMBAYARAN)
    // Satu komponen dipakai untuk dua dokumen sesuai SPK:
    // - Jika data tidak punya 'waktu_keluar' -> render sebagai KARCIS MASUK
    // - Jika data punya 'waktu_keluar'       -> render sebagai STRUK PEMBAYARAN + total
    // ============================================================================
    import { auth } from '../lib/auth.svelte';
    import { kapital, rupiah, tanggal } from '../lib/format';
    import type { Struk, Tiket } from '../lib/tipe';

    let { data }: { data: Tiket | Struk } = $props();

    // Deteksi apakah objek berjenis Struk (sudah keluar) atau masih Tiket masuk.
    const struk = $derived('waktu_keluar' in data ? data : null);
    // Nama petugas diambil dari data transaksi atau fallback ke user yang sedang login.
    const petugas = $derived((struk ? struk.petugas_keluar : data.petugas_masuk) || auth.user?.nama_lengkap || '-');
</script>

<!-- Snippet pembantu agar tiap baris label-nilai di struk seragam -->
{#snippet baris(label: string, nilai: string)}
    <div class="struk-row"><span>{label}</span><b>{nilai}</b></div>
{/snippet}

<!-- [KISI 3 - DATA WAJIB STRUK PARKIR] [KISI 5 - ANTI-DUPLIKASI UI] Template karcis masuk & struk pembayaran -->
<div class="struk">
    <div class="struk-head"><b>PARKIR BEBAS</b><small>{struk ? 'STRUK PEMBAYARAN' : 'KARCIS MASUK'}</small></div>
    <div class="struk-kode">{data.kode_tiket}</div>
    {@render baris('Plat Nomor', data.plat_nomor)}
    {@render baris('Jenis', kapital(data.jenis_kendaraan))}
    {@render baris('Area', data.nama_area)}
    {@render baris('Masuk', tanggal(data.waktu_masuk))}
    {#if struk}
        {@render baris('Keluar', tanggal(struk.waktu_keluar))}
        {@render baris('Durasi', `${struk.durasi_jam} jam`)}
    {/if}
    {@render baris('Tarif', `${rupiah(data.tarif_per_jam)}/jam`)}
    {#if struk}
        <div class="struk-total"><span>TOTAL</span><b>{rupiah(struk.total_bayar)}</b></div>
    {/if}
    {@render baris('Petugas', petugas)}
    {#if struk}
        <p class="struk-foot">Terima kasih.<br>Hati-hati di jalan!</p>
    {:else}
        <p class="struk-foot">Simpan karcis ini.<br>Kehilangan karcis menjadi tanggung jawab pemilik.</p>
    {/if}
</div>
