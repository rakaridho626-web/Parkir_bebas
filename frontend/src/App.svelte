<script lang="ts">
    // ============================================================================
    // KOMPONEN AKAR APLIKASI (ROOT & ROUTER HASH)
    // Mengatur perpindahan antara halaman Landing (belum login) dan Panel (sudah login),
    // memvalidasi hak akses halaman berdasarkan role, serta merender overlay global (modal & toast).
    // ============================================================================
    import Landing from './halaman/Landing.svelte';
    import Panel from './halaman/Panel.svelte';
    import FormModal from './komponen/FormModal.svelte';
    import Modal from './komponen/Modal.svelte';
    import { auth } from './lib/auth.svelte';
    import { ui } from './lib/ui.svelte';
    import type { Role } from './lib/tipe';

    // [KISI 1 - ROUTE GUARD & REDIRECT] [KISI 5 - ROUTER UTAMA]
    // Daftar route/halaman yang diizinkan untuk tiap role pengguna sesuai aturan SPK.
    const AKSES: Record<Role, string[]> = {
        owner: ['dashboard', 'laporan'],
        petugas: ['dashboard', 'transaksi'],
        admin: ['dashboard', 'area', 'tarif', 'kendaraan', 'users', 'log']
    };

    // State reaktif hash URL (contoh: "#/laporan") agar navigasi bekerja tanpa reload halaman.
    let alamat = $state(location.hash);
    const diminta = $derived(alamat.replace('#/', ''));
    // Jika user sudah login dan halaman yang diminta valid untuk rolenya, buka halaman itu; selain itu fallback ke 'dashboard'.
    const halaman = $derived(auth.user && AKSES[auth.user.role].includes(diminta) ? diminta : 'dashboard');

    // Jika URL hash tidak valid atau dilarang untuk role aktif, paksa arahkan URL ke #/dashboard.
    $effect(() => {
        if (auth.user && halaman !== diminta) location.hash = '#/dashboard';
    });
</script>

<!-- Dengarkan perubahan hash browser (tombol Back/Forward atau klik link #/...) -->
<svelte:window onhashchange={() => alamat = location.hash} />

<!-- Halaman depan 3D & form login, aktif hanya saat belum ada user yang login -->
<Landing aktif={!auth.user} />

<!-- Panel utama kerja (Dashboard, Pos Gerbang, Rekap, Master) muncul setelah login -->
{#if auth.user}
    <Panel user={auth.user} {halaman} />
{/if}

<!-- Dialog form global (dipakai untuk tambah/ubah Data Master) -->
{#if ui.form}
    <FormModal form={ui.form} onclose={() => ui.form = null} />
{/if}

<!-- Dialog konfirmasi global (pengganti confirm() bawaan browser) -->
{#if ui.konfirmasi}
    {@const k = ui.konfirmasi}
    <Modal title="Konfirmasi" onclose={() => k.jawab(false)}>
        <p>{k.pesan}</p>
        {#snippet footer()}
            <button class="btn" type="button" onclick={() => k.jawab(false)}>Batal</button>
            <button class="btn btn-danger" type="button" onclick={() => k.jawab(true)}>{k.okLabel}</button>
        {/snippet}
    </Modal>
{/if}

<!-- [KISI 2 - FEEDBACK NOTIFIKASI] Wadah daftar notifikasi toast di pojok kanan bawah -->
<div class="toast-root">
    {#each ui.toasts as t (t.id)}
        <div class="toast toast-{t.tipe}" class:hide={t.hilang}>{t.pesan}</div>
    {/each}
</div>
