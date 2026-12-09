<script lang="ts">
    // ============================================================================
    // LATAR BELAKANG LANTAI PARKIR ISOMETRIK CSS 3D
    // Menampilkan visualisasi area parkir real-time di belakang semua panel kerja.
    // Jumlah kotak menyala mewakili jumlah kendaraan yang sedang terparkir di tiap area.
    // ============================================================================
    import { panel } from '../lib/panel.svelte';
    import type { Area } from '../lib/tipe';

    // Generator acak deterministik (Linear Congruential Generator + Fisher-Yates shuffle).
    // Menggunakan id area sebagai seed agar posisi slot yang menyala tetap konsisten
    // dan tidak melompat-lompat tiap kali polling 10 detik memperbarui data.
    function urutanAcak(n: number, seed: number): number[] {
        const idx = [...Array(n).keys()];
        let s = seed * 9301 + 49297;
        for (let i = n - 1; i > 0; i--) {
            s = (s * 9301 + 49297) % 233280;
            const j = Math.floor(s / 233280 * (i + 1));
            [idx[i], idx[j]] = [idx[j], idx[i]];
        }
        return idx;
    }

    // Hitung skala kotak grid untuk satu area:
    // - Area kapasitas <= 120 slot: 1 kotak = 1 slot asli
    // - Area raksasa (> 120 slot): 1 kotak mewakili 'per' slot agar tampilan tetap muat
    function olah(a: Area) {
        const per = Math.max(1, Math.ceil(a.kapasitas / 120));
        const kotak = Math.ceil(a.kapasitas / per);
        let nyala = Math.min(kotak, Math.round(a.terisi / per));
        // Jika ada minimal 1 kendaraan tapi pembulatan 0, paksa minimal 1 kotak menyala.
        if (a.terisi > 0 && nyala === 0) nyala = 1;
        return { per, kotak, penuh: a.terisi >= a.kapasitas, on: new Set(urutanAcak(kotak, a.id).slice(0, nyala)) };
    }
</script>

<!-- Panggung miring 3D yang bergerak parallax mengikuti CSS vars --mx dan --my dari Panel.svelte -->
<div class="lot-stage" aria-hidden="true">
    <div class="lot-tilt">
        <div class="lot-plane">
            {#each panel.areas as a (a.id)}
                {@const l = olah(a)}
                <div class="lot" class:penuh={l.penuh} style="--cols:{Math.min(10, l.kotak)}">
                    <div class="lot-label">
                        <b>{a.kode_area}</b>
                        <span>{a.terisi}/{a.kapasitas}{l.penuh ? ' · PENUH' : ''}</span>
                        {#if l.per > 1}<small>1 kotak = {l.per} slot</small>{/if}
                    </div>
                    <div class="lot-grid">
                        {#each { length: l.kotak } as _, i}
                            <i class:on={l.on.has(i)} style="--d:{Math.min(i, 60)}"></i>
                        {/each}
                    </div>
                </div>
            {/each}
            <!-- Garis animasi cahaya yang melintas di lantai parkir -->
            <span class="lot-streak s1"></span><span class="lot-streak s2"></span>
        </div>
    </div>
</div>
