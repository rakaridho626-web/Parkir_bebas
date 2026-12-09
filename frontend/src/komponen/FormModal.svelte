<script lang="ts">
    // ============================================================================
    // DIALOG FORM DINAMIS (TAMBAH / UBAH DATA MASTER)
    // Merender input secara otomatis dari konfigurasi array Field[], memvalidasi HTML5,
    // lalu mengirim nilai ke callback form.onSubmit. Jika gagal, error ditampilkan di dalam modal.
    // ============================================================================
    import Modal from './Modal.svelte';
    import type { FormModal } from '../lib/ui.svelte';
    import type { Field } from '../lib/tipe';

    let { form, onclose }: { form: FormModal; onclose: () => void } = $props();

    let el: HTMLFormElement;
    let error = $state('');
    let mengirim = $state(false);

    // Ambil nilai awal field saat mode Edit (kosong string jika mode Tambah).
    const nilai = (f: Field) => String(form.data[f.name] ?? '');

    // [KISI 2 - KOMPONEN FORM CRUD] [KISI 5 - VALIDASI INPUT FORM] Handler submit form: validasi input -> kumpulkan nilai -> panggil API lewat form.onSubmit.
    async function kirim(e: SubmitEvent) {
        e.preventDefault();
        // Jalankan validasi bawaan browser (required, min, dll) dan tampilkan balon pesan jika tidak valid.
        if (!el.reportValidity()) return;
        const values: Record<string, string | number> = {};
        for (const f of form.fields) {
            const input = el.elements.namedItem(f.name) as HTMLInputElement | HTMLSelectElement;
            const teks = input.value.trim();
            // Konversi tipe otomatis: field 'number' jadi Number, field 'upper' (plat nomor) jadi huruf kapital.
            values[f.name] = f.type === 'number' ? Number(teks) : f.upper ? teks.toUpperCase() : teks;
        }
        mengirim = true;
        try {
            await form.onSubmit(values);
            onclose();
        } catch (err) {
            // Biarkan modal tetap terbuka agar user bisa memperbaiki input berdasarkan pesan error.
            error = (err as Error).message;
            mengirim = false;
        }
    }

    // Otomatis arahkan fokus ke input/select pertama begitu dialog modal dibuka.
    $effect(() => { el.querySelector<HTMLElement>('input, select')?.focus(); });
</script>

<Modal title={form.title} {onclose}>
    <form class="form" id="modal-form" novalidate bind:this={el} onsubmit={kirim}>
        {#each form.fields as f}
            <label>
                {f.label}
                {#if f.type === 'select'}
                    <select name={f.name} required={f.required}>
                        <option value="">— Pilih —</option>
                        {#each f.options ?? [] as o}
                            <option value={o.value} selected={o.value === nilai(f)}>{o.label}</option>
                        {/each}
                    </select>
                {:else}
                    <input name={f.name} type={f.type ?? 'text'} value={nilai(f)} required={f.required} min={f.min}
                        placeholder={f.placeholder} class:upper={f.upper} autocomplete="off">
                {/if}
                {#if f.hint}<small class="muted">{f.hint}</small>{/if}
            </label>
        {/each}
        {#if error}<p class="form-error">{error}</p>{/if}
    </form>
    {#snippet footer()}
        <button class="btn" type="button" onclick={onclose}>Batal</button>
        <!-- Atribut form="modal-form" menghubungkan tombol submit di footer ke <form> di atas -->
        <button class="btn btn-primary" type="submit" form="modal-form" disabled={mengirim}>Simpan</button>
    {/snippet}
</Modal>
