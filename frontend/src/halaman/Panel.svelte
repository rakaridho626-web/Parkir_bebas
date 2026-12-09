<script lang="ts">
    // ============================================================================
    // KERANGKA PANEL UTAMA SETELAH LOGIN (TANPA SIDEBAR)
    // Navigasi menggunakan dua sudut aktif (hot corner):
    // - Pojok kanan atas  -> Dashboard real-time
    // - Pojok kiri bawah  -> Halaman kerja sesuai role (Pos Gerbang / Rekap / Master)
    // Mengarahkan kursor ke pojok selama 400ms (DWELL) atau mengklik linknya akan pindah halaman.
    // ============================================================================
    import { onDestroy } from 'svelte';
    import Dashboard from './Dashboard.svelte';
    import Master from './Master.svelte';
    import Rekap from './Rekap.svelte';
    import Transaksi from './Transaksi.svelte';
    import Lantai from '../komponen/Lantai.svelte';
    import { api } from '../lib/api';
    import { hapusUser } from '../lib/auth.svelte';
    import { panel } from '../lib/panel.svelte';
    import { konfirmasi } from '../lib/ui.svelte';
    import type { Area, Role, User } from '../lib/tipe';

    let { user, halaman }: { user: User; halaman: string } = $props();

    // Konstanta perilaku hot corner (dalam ms dan piksel).
    const DWELL = 400;   // lama kursor diam di pojok sebelum otomatis pindah
    const POJOK = 44;    // ukuran zona aktif di sudut layar (px)
    const DEKAT = 170;   // radius deteksi mendekat untuk melebarkan label pojok (px)

    // [KISI 1 - MENU DINAMIS PER ROLE] Pemetaan halaman kerja utama dan judul tombol pojok kiri bawah per role.
    const KERJA: Record<Role, { go: string; judul: string; sub: string }> = {
        owner: { go: 'laporan', judul: 'Rekap', sub: 'analisis transaksi' },
        petugas: { go: 'transaksi', judul: 'Pos Gerbang', sub: 'kendaraan masuk & keluar' },
        admin: { go: 'area', judul: 'Data Master', sub: 'area, tarif, user, log' }
    };
    const JUDUL: Record<string, string> = { dashboard: 'Dashboard', laporan: 'Rekap Transaksi', transaksi: 'Pos Gerbang' };

    let view: HTMLElement;
    let pojokAktif = $state<string | null>(null);
    let dekatTR = $state(false), dekatBL = $state(false), dekatUser = $state(false);
    let sambut = $state(true);
    let timerPojok: ReturnType<typeof setTimeout>;

    const kerja = $derived(KERJA[user.role]);
    const dashboardAktif = $derived(halaman === 'dashboard');

    // Sinkronkan judul tab browser dengan halaman yang sedang dibuka.
    $effect(() => { document.title = `${JUDUL[halaman] ?? 'Data Master'} · Parkir Bebas`; });

    // Tampilkan label petunjuk pojok selama 4,5 detik pertama setelah login.
    const timerSambut = setTimeout(() => sambut = false, 4500);

    // Batalkan timer pindah halaman jika kursor keluar dari zona pojok sebelum DWELL tercapai.
    function batalPojok() {
        clearTimeout(timerPojok);
        pojokAktif = null;
    }

    // Tangani pergerakan pointer: gerakkan parallax lantai 3D, perlebar pil pojok saat dekat,
    // dan mulai countdown pindah halaman jika kursor diam di dalam zona POJOK.
    function gerak(e: PointerEvent) {
        const w = view.clientWidth, h = view.clientHeight, x = e.clientX, y = e.clientY;

        // Ubah variabel CSS --mx dan --my (-1 s/d +1) untuk menggerakkan lantai parkir 3D di latar.
        view.style.setProperty('--mx', (x / w * 2 - 1).toFixed(3));
        view.style.setProperty('--my', (y / h * 2 - 1).toFixed(3));

        // Deteksi kedekatan pointer ke ketiga pojok (kanan atas, kiri bawah, pil user kanan bawah).
        dekatTR = x > w - DEKAT && y < DEKAT;
        dekatBL = x < DEKAT && y > h - DEKAT;
        dekatUser = x > w - DEKAT * 1.6 && y > h - DEKAT;

        // Jangan aktifkan perpindahan hot corner saat overlay pratinjau cetak sedang terbuka.
        if (view.querySelector('.pv')) return;
        const p = x >= w - POJOK && y <= POJOK ? 'dashboard' : x <= POJOK && y >= h - POJOK ? kerja.go : null;
        if (p === pojokAktif) return;
        batalPojok();
        if (!p || p === halaman) return;
        pojokAktif = p;
        timerPojok = setTimeout(() => { batalPojok(); location.hash = `#/${p}`; }, DWELL);
    }

    // [KISI 1 - ALUR LOGOUT] Minta konfirmasi logout -> catat aktivitas keluar ke backend -> hapus sesi lokal.
    async function keluar() {
        if (!await konfirmasi('Keluar dari aplikasi?', 'Keluar')) return;
        api.post('/auth/logout', { username: user.username }).catch(() => {});
        hapusUser();
    }

    // Muat data area di awal agar visualisasi lantai parkir latar langsung terisi di semua halaman.
    api.get<{ data: Area[] }>('/area').then(a => panel.areas = a.data).catch(() => {});

    // Bersihkan timer dan reset data lantai parkir saat komponen Panel dilepas (logout).
    onDestroy(() => {
        clearTimeout(timerSambut);
        batalPojok();
        panel.areas = [];
    });
</script>

{#snippet cincin()}
    <svg class="ring" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15"/><circle class="ring-isi" cx="18" cy="18" r="15"/></svg>
{/snippet}

<div class="owner" class:sambut data-role={user.role} data-halaman={dashboardAktif ? 'dashboard' : 'laporan'} role="presentation"
    bind:this={view} onpointermove={gerak} onpointerleave={batalPojok}>
    <Lantai />
    <div class="owner-vignette"></div>

    {#key halaman}
        <main class="owner-page masuk">
            {#if dashboardAktif}
                <Dashboard role={user.role} />
            {:else if halaman === 'laporan'}
                <Rekap />
            {:else if halaman === 'transaksi'}
                <Transaksi {user} />
            {:else}
                <Master tab={halaman} {user} />
            {/if}
        </main>
    {/key}

    <a class="corner corner-tr" class:dekat={dekatTR} class:isi={pojokAktif === 'dashboard'} class:di-sini={dashboardAktif} href="#/dashboard">
        <span><b>Dashboard</b><small>kondisi sekarang</small></span>
        <i>↗{@render cincin()}</i>
    </a>
    <a class="corner corner-bl" class:dekat={dekatBL} class:isi={pojokAktif === kerja.go} class:di-sini={!dashboardAktif} href="#/{kerja.go}">
        <i>↙{@render cincin()}</i>
        <span><b>{kerja.judul}</b><small>{kerja.sub}</small></span>
    </a>

    <div class="owner-user" class:dekat={dekatUser}>
        <span class="owner-nama"><span>{user.nama_lengkap}</span><button type="button" onclick={keluar}>Keluar</button></span>
        <span class="owner-inisial" aria-hidden="true">{user.nama_lengkap.trim()[0].toUpperCase()}</span>
    </div>
</div>
