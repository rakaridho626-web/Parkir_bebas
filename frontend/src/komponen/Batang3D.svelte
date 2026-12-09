<script lang="ts">
    // ============================================================================
    // KOMPONEN GRAFIK BATANG CSS 3D
    // Menggambar batang 3D murni pakai CSS transform (sisi depan, samping, atas).
    // Tinggi tiap batang diskalakan terhadap nilai tertinggi, dan menganimasi tinggi
    // saat container induk memiliki class 'tumbuh'.
    // ============================================================================
    import type { Batang } from '../lib/grafik';

    // Props komponen:
    // - data: daftar pasangan label dan nilai batang
    // - tinggi/lebar/dalam: ukuran dasar kubus batang dalam satuan px
    // - format: fungsi pemformat angka di atas batang & tooltip (misal rupiahSingkat)
    // - kelas: class tambahan (misal 'kecil' untuk grafik jam masuk)
    let { data, tinggi = 200, lebar = 34, dalam = 26, format = String, kelas = '' }: {
        data: Batang[];
        tinggi?: number;
        lebar?: number;
        dalam?: number;
        format?: (n: number) => string;
        kelas?: string;
    } = $props();

    // Cari nilai maksimum (minimal 1 agar tidak terjadi pembagian nol saat semua nilai 0).
    const max = $derived(Math.max(1, ...data.map(d => d.nilai)));
</script>

<!-- CSS variables --H, --W, --D mengatur dimensi kubus 3D di style.css -->
<div class="chart3d {kelas}" class:banyak={data.length > 12} style="--H:{tinggi}px;--W:{lebar}px;--D:{dalam}px">
    <div class="bars3d">
        <div class="bars-floor"></div>
        {#each data as d, i}
            <!-- Class 'max' menyorot batang tertinggi; --i mengatur delay animasi, --hp tinggi piksel batang -->
            <div class="bar3d" class:max={d.nilai === max && d.nilai > 0}
                style="--i:{i};--hp:{(d.nilai / max * tinggi).toFixed(1)}px" title="{d.label}: {format(d.nilai)}">
                <i class="f-front"></i><i class="f-side"></i><i class="f-top"></i>
                {#if d.nilai > 0}<span class="bar-val">{format(d.nilai)}</span>{/if}
                <span class="bar-label">{d.label}</span>
            </div>
        {/each}
    </div>
</div>
