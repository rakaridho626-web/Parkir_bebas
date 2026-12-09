<script lang="ts">
    // ============================================================================
    // KOMPONEN IKON SVG INLINE
    // Merender path SVG dari kamus IKON di lib/ikon.ts tanpa dependency ikon eksternal.
    // ============================================================================
    import { IKON, type NamaIkon } from '../lib/ikon';

    let { nama }: { nama: NamaIkon } = $props();
</script>

<!-- aria-hidden="true" karena ikon hanya dekorasi pendukung label tombol -->
<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">{@html IKON[nama]}</svg>
