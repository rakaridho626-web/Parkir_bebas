<script lang="ts">
    // ============================================================================
    // HALAMAN POS GERBANG PETUGAS (TRANSAKSI MASUK & KELUAR)
    // Menangani alur lengkap petugas di gerbang:
    // 1. Mencatat kendaraan masuk (dengan auto-fill jenis dari master kendaraan) -> cetak karcis
    // 2. Menghitung estimasi biaya keluar berdasarkan kode tiket/plat -> bayar -> cetak struk
    // 3. Menampilkan daftar kendaraan yang sedang terparkir dengan filter cepat
    // ============================================================================
    import Ikon from '../komponen/Ikon.svelte';
    import PratinjauStruk from '../komponen/PratinjauStruk.svelte';
    import { api } from '../lib/api';
    import { fokus } from '../lib/cetak';
    import { kapital, lama, rupiah, tanggal } from '../lib/format';
    import { buatQrSvgPath } from '../lib/qr';
    import { panel } from '../lib/panel.svelte';
    import { toast, ulang } from '../lib/ui.svelte';
    import type { Area, Estimasi, Kendaraan, Stats, Struk, Tarif, Tiket, User } from '../lib/tipe';

    let { user }: { user: User } = $props();

    // Data referensi & daftar kendaraan aktif dari backend.
    let stats = $state<Stats | null>(null);
    let tarif = $state<Tarif[]>([]);
    let kendaraan = $state<Kendaraan[]>([]);
    let aktif = $state<Tiket[]>([]);
    let error = $state('');

    // [KISI 3 - PERFORMA FORM ANTREAN PADAT] State form Kendaraan Masuk (terpisah agar tidak ter-reset saat polling 15 detik berjalan).
    let plat = $state('');
    let idTarif = $state<number | ''>('');
    let idArea = $state<number | ''>('');
    let simpan = $state(false);

    // State panel Kendaraan Keluar & tabel pencarian bawah.
    let cari = $state('');
    let saring = $state('');
    let tagihan = $state<{ transaksi: Tiket; estimasi: Estimasi } | null>(null);
    let pesanKeluar = $state('');
    let errorKeluar = $state(false);
    let menghitung = $state(false);
    let membayar = $state(false);
    let metode = $state<'tunai' | 'qris'>('tunai');
    let fKeluar: HTMLFormElement;

    // QR pembayaran QRIS dinamis sesuai tiket & nominal yang aktif
    const qrBayar = $derived.by(() => {
        if (!tagihan || metode !== 'qris') return null;
        const t = tagihan.transaksi;
        const isi = `QRIS|PARKIR-BEBAS|${t.kode_tiket}|${t.plat_nomor}|RP${tagihan.estimasi.total_bayar}`;
        return buatQrSvgPath(isi);
    });

    // Jika terisi, membuka overlay PratinjauStruk (untuk karcis masuk atau struk pembayaran).
    let pratinjau = $state<{ judul: string; data: Tiket | Struk } | null>(null);

    const SAPA_KELUAR = 'Cari kode tiket atau plat, atau pilih kendaraan dari daftar di bawah.';

    // [KISI 3 - DAFTAR & PENCARIAN KENDARAAN AKTIF] Daftar kendaraan parkir aktif yang disaring berdasarkan ketikan di kolom pencarian tabel.
    const daftar = $derived.by(() => {
        const q = saring.trim().toLowerCase();
        return q ? aktif.filter(x => `${x.plat_nomor} ${x.kode_tiket} ${x.nama_area}`.toLowerCase().includes(q)) : aktif;
    });

    // Muat ulang statistik, daftar tarif, area, master kendaraan, dan kendaraan yang masih parkir.
    // Hanya memperbarui state data tampilan; state input form tetap utuh.
    async function muat() {
        try {
            const [s, t, a, k, m] = await Promise.all([
                api.get<Stats>('/stats'),
                api.get<{ data: Tarif[] }>('/tarif'),
                api.get<{ data: Area[] }>('/area'),
                api.get<{ data: Kendaraan[] }>('/kendaraan').catch(() => ({ data: [] })),
                api.get<{ data: Tiket[] }>('/transaksi/aktif')
            ]);
            stats = s; tarif = t.data; panel.areas = a.data; kendaraan = k.data; aktif = m.data;
            error = '';
        } catch (err) {
            error = (err as Error).message;
        }
    }

    // Muat awal + auto-refresh tiap 15 detik.
    $effect(() => {
        muat();
        return ulang(muat, 15000);
    });

    // Cek apakah plat nomor sudah terdaftar di data master kendaraan (jenis kendaraan dikunci agar sama).
    const kendaraanCocok = $derived(kendaraan.find(x => x.plat_nomor.trim().toUpperCase() === plat.trim().toUpperCase()));

    // Jika plat nomor yang diketik sudah terdaftar di data master kendaraan,
    // otomatis pilih dropdown jenis tarif yang sesuai.
    function isiPlat() {
        const p = plat.trim().toUpperCase();
        const k = kendaraan.find(x => x.plat_nomor.trim().toUpperCase() === p);
        const t = k && tarif.find(x => x.jenis_kendaraan.toLowerCase() === k.jenis_kendaraan.toLowerCase());
        if (t) idTarif = t.id;
    }

    // [KISI 3 - FORM MASUK & NORMALISASI PLAT] Catat kendaraan masuk ke POST /transaksi/masuk, reset form, tampilkan pratinjau karcis, dan refresh data.
    async function masuk(e: SubmitEvent) {
        e.preventDefault();
        simpan = true;
        try {
            const res = await api.post<{ message: string; tiket: Tiket }>('/transaksi/masuk', {
                plat_nomor: plat.trim().toUpperCase(),
                id_tarif: idTarif,
                id_area: idArea,
                id_user: user.id
            });
            toast(res.message);
            plat = ''; idTarif = ''; idArea = '';
            pratinjau = { judul: 'Karcis masuk', data: res.tiket };
            muat();
        } catch (err) {
            toast((err as Error).message, 'err');
        } finally {
            simpan = false;
        }
    }

    // Reset panel Kendaraan Keluar ke keadaan awal.
    function bersihkanKeluar() {
        cari = '';
        tagihan = null;
        pesanKeluar = '';
        metode = 'tunai';
    }

    // [KISI 3 - HITUNG DURASI & BIAYA KELUAR] Tahap 1 keluar: hitung durasi dan estimasi total biaya di backend tanpa menyelesaikan transaksi.
    async function cekBiaya(search: string) {
        tagihan = null;
        pesanKeluar = '';
        menghitung = true;
        try {
            tagihan = await api.post<{ transaksi: Tiket; estimasi: Estimasi }>('/transaksi/hitung-keluar', { search });
        } catch (err) {
            pesanKeluar = (err as Error).message;
            errorKeluar = true;
        } finally {
            menghitung = false;
        }
    }

    // Tahap 2 keluar: konfirmasi pembayaran ke POST /transaksi/bayar, lalu buka pratinjau struk resmi.
    async function bayar() {
        if (!tagihan) return;
        membayar = true;
        try {
            const res = await api.post<{ message: string; struk: Struk }>('/transaksi/bayar', { id: tagihan.transaksi.id, id_user: user.id });
            toast(res.message);
            bersihkanKeluar();
            pratinjau = { judul: 'Struk pembayaran', data: res.struk };
            muat();
        } catch (err) {
            toast((err as Error).message, 'err');
        } finally {
            membayar = false;
        }
    }

    // Dipanggil dari tombol "Proses keluar" di tabel: isi input pencarian, hitung biaya, lalu scroll ke form keluar.
    function prosesKeluar(kode: string) {
        cari = kode;
        cekBiaya(kode);
        fKeluar.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
</script>

<section class="o-rekap o-kerja">
    <header class="o-head-kecil">
        <div>
            <p class="o-eyebrow"><span class="live-dot"></span> Pos gerbang</p>
            <h1 class="o-judul"><b>{stats?.parkir_aktif ?? '–'}</b> kendaraan di dalam</h1>
        </div>
        <dl class="o-ringkas">
            <div><dt>Slot kosong</dt><dd>{stats ? Math.max(0, stats.kapasitas_total - stats.kapasitas_terisi) : '–'}</dd></div>
            <div><dt>Keluar hari ini</dt><dd>{stats?.transaksi_hari_ini ?? '–'}</dd></div>
            <div><dt>Pendapatan hari ini</dt><dd>{stats ? rupiah(stats.pendapatan_hari_ini) : '–'}</dd></div>
        </dl>
    </header>

    <div class="o-dua">
        <article class="o-card">
            <header><h3>Kendaraan masuk</h3><span>catat lalu cetak karcis</span></header>
            <form class="form o-form" onsubmit={masuk}>
                <label>Plat nomor
                    <input name="plat_nomor" bind:value={plat} oninput={isiPlat} list="dl-plat" class="upper" placeholder="Contoh: B 1234 ABC" required autocomplete="off" use:fokus>
                </label>
                <datalist id="dl-plat">
                    {#each kendaraan as x}
                        <option value={x.plat_nomor}>{kapital(x.jenis_kendaraan)} · {x.pemilik}</option>
                    {/each}
                </datalist>
                <div class="o-form-dua">
                    <label>Jenis kendaraan {kendaraanCocok ? '(terkunci sesuai master)' : ''}
                        <select name="id_tarif" bind:value={idTarif} disabled={!!kendaraanCocok} required>
                            <option value="">Pilih jenis</option>
                            {#each tarif as x (x.id)}
                                <option value={x.id}>{kapital(x.jenis_kendaraan)} · {rupiah(x.tarif_per_jam)}/jam</option>
                            {/each}
                        </select>
                    </label>
                    <label>Area parkir
                        <select name="id_area" bind:value={idArea} required>
                            <option value="">Pilih area</option>
                            {#each panel.areas as x (x.id)}
                                {@const sisa = Math.max(0, x.kapasitas - x.terisi)}
                                <option value={x.id} disabled={sisa === 0}>{x.nama_area} · {sisa ? `sisa ${sisa}` : 'penuh'}</option>
                            {/each}
                        </select>
                    </label>
                </div>
                <button class="btn-glow" type="submit" disabled={simpan}><Ikon nama="print" /> Simpan & cetak karcis</button>
            </form>
        </article>

        <article class="o-card">
            <header><h3>Kendaraan keluar</h3><span>hitung biaya lalu bayar</span></header>
            <form class="form-inline o-form" bind:this={fKeluar} onsubmit={e => { e.preventDefault(); cekBiaya(cari.trim()); }}>
                <input name="q" bind:value={cari} placeholder="Kode tiket atau plat nomor" required autocomplete="off" aria-label="Kode tiket atau plat nomor">
                <button class="o-btn" type="submit">Cek biaya</button>
            </form>
            {#if menghitung}
                <p class="o-note"><span class="spinner"></span> Menghitung biaya...</p>
            {:else if tagihan}
                {@const t = tagihan.transaksi}
                <div class="detail">
                    <div class="detail-head">
                        <span class="plat">{t.plat_nomor}</span>
                        <span class="mono small">{t.kode_tiket}</span>
                    </div>
                    <dl>
                        <dt>Jenis</dt><dd>{kapital(t.jenis_kendaraan)}</dd>
                        <dt>Area</dt><dd>{t.nama_area}</dd>
                        <dt>Masuk</dt><dd>{tanggal(t.waktu_masuk)}</dd>
                        <dt>Lama</dt><dd>{lama(t.waktu_masuk)} · dihitung {tagihan.estimasi.durasi_jam} jam</dd>
                    </dl>
                    <div class="total"><span>Total bayar</span><b>{rupiah(tagihan.estimasi.total_bayar)}</b></div>
                    <div class="metode-bayar" role="group" aria-label="Metode pembayaran">
                        <button type="button" class:aktif={metode === 'tunai'} onclick={() => metode = 'tunai'}>Tunai</button>
                        <button type="button" class:aktif={metode === 'qris'} onclick={() => metode = 'qris'}>QRIS</button>
                    </div>
                    {#if metode === 'qris' && qrBayar}
                        <div class="qr-box">
                            <div class="qr-frame">
                                <svg viewBox={`0 0 ${qrBayar.ukuran} ${qrBayar.ukuran}`} width="168" height="168" shape-rendering="crispEdges" role="img" aria-label={`QRIS pembayaran ${rupiah(tagihan.estimasi.total_bayar)}`}>
                                    <rect width={qrBayar.ukuran} height={qrBayar.ukuran} fill="#fff" />
                                    <path d={qrBayar.path} fill="#0b1224" />
                                </svg>
                            </div>
                            <div class="qr-info">
                                <b>QRIS Parkir Bebas</b>
                                <span>Scan QR untuk bayar <b>{rupiah(tagihan.estimasi.total_bayar)}</b></span>
                                <small class="mono">{t.kode_tiket} · {t.plat_nomor}</small>
                            </div>
                        </div>
                    {/if}
                    <div class="detail-aksi">
                        <button class="o-btn ghost" type="button" onclick={bersihkanKeluar}>Batal</button>
                        <button class="btn-glow" type="button" disabled={membayar} onclick={bayar}><Ikon nama="print" /> {metode === 'qris' ? 'Konfirmasi QRIS & cetak struk' : 'Terima bayar & cetak struk'}</button>
                    </div>
                </div>
            {:else if pesanKeluar}
                <p class="o-note" class:err={errorKeluar}>{pesanKeluar}</p>
            {:else}
                <p class="o-note">{SAPA_KELUAR}</p>
            {/if}
        </article>
    </div>

    <article class="o-card o-card-tabel">
        <header>
            <h3>Daftar kendaraan di dalam</h3>
            <input type="search" bind:value={saring} class="o-cari" placeholder="Saring plat / tiket..." aria-label="Saring kendaraan">
        </header>
        <div class="o-table">
            {#if error}
                <p class="o-note err">{error}</p>
            {:else if daftar.length}
                <table>
                    <thead><tr><th>Plat</th><th>Kode Tiket</th><th>Jenis</th><th>Area</th><th>Masuk</th><th>Lama</th><th class="right">Aksi</th></tr></thead>
                    <tbody>
                        {#each daftar as x (x.kode_tiket)}
                            <tr>
                                <td><span class="plat">{x.plat_nomor}</span></td>
                                <td class="mono">{x.kode_tiket}</td>
                                <td>{kapital(x.jenis_kendaraan)}</td>
                                <td>{x.nama_area}</td>
                                <td>{tanggal(x.waktu_masuk)}</td>
                                <td>{lama(x.waktu_masuk)}</td>
                                <td class="right"><button class="o-btn o-btn-kecil" type="button" onclick={() => prosesKeluar(x.kode_tiket)}>Proses keluar</button></td>
                            </tr>
                        {/each}
                    </tbody>
                </table>
            {:else}
                <p class="o-kosong">{saring.trim() ? 'Tidak ada yang cocok.' : 'Belum ada kendaraan di dalam.'}</p>
            {/if}
        </div>
    </article>
</section>

{#if pratinjau}
    <PratinjauStruk judul={pratinjau.judul} data={pratinjau.data} onclose={() => pratinjau = null} />
{/if}
