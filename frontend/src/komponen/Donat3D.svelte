<script lang="ts">
    // ============================================================================
    // KOMPONEN GRAFIK DONAT CSS 3D
    // Membuat efek cincin donat 3D bertumpuk (14 layer CSS conic-gradient)
    // dengan lubang tengah yang menampilkan total jumlah item.
    // ============================================================================
    import { WARNA_JENIS, type Irisan } from '../lib/grafik';

    // Props: items = data per kategori, labelTengah = teks satuan di tengah lubang donat.
    let { items, labelTengah = 'kendaraan' }: { items: Irisan[]; labelTengah?: string } = $props();

    // Jumlah lapis cakram 3D yang ditumpuk sepanjang sumbu Z (makin banyak makin tebal).
    const LAPIS = 14;

    // Susun string CSS conic-gradient sesuai proporsi derajat tiap kategori (total = 360 derajat).
    // Jika semua nilai masih 0, tampilkan warna abu-abu gelap polos.
    const warna = $derived.by(() => {
        const total = items.reduce((a, b) => a + b.nilai, 0);
        if (total <= 0) return '#1c2b55 0deg 360deg';
        let sudut = 0;
        return items.map((it, i) => {
            const awal = sudut;
            sudut += it.nilai / total * 360;
            return `${WARNA_JENIS[i % WARNA_JENIS.length]} ${awal}deg ${sudut}deg`;
        }).join(', ');
    });
</script>

<div class="donut3d">
    <!-- Tumpukan lapis lingkaran: --z menggeser kedalaman tiap lapis, --b mengatur kecerahan (lapis bawah lebih gelap) -->
    <div class="donut-stack" style="--g:conic-gradient({warna})">
        {#each { length: LAPIS } as _, i}
            <i style="--z:{i * 2}px;--b:{(0.35 + i / LAPIS * 0.65).toFixed(2)}"></i>
        {/each}
    </div>
    <!-- Angka ringkasan di pusat donat -->
    <div class="donut-center"><b>{items.reduce((a, b) => a + b.jumlah, 0)}</b><small>{labelTengah}</small></div>
</div>
