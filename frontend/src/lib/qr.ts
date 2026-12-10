// ============================================================================
// GENERATOR QR CODE STANDAR (ISO/IEC 18004, BYTE MODE, ECC LEVEL M)
// Pure TypeScript tanpa library eksternal. Mendukung versi 1-6 (hingga 106 byte).
// Menghasilkan matriks boolean untuk dirender sebagai SVG tajam & bisa di-scan.
// ============================================================================

interface VersiSpec {
    v: number;
    ukuran: number;
    dataTotal: number;
    blok: number;
    ecPerBlok: number;
    align: number[];
}

// Tabel kapasitas QR Code Versi 1-6 untuk Error Correction Level M
const SPECS: VersiSpec[] = [
    { v: 1, ukuran: 21, dataTotal: 16, blok: 1, ecPerBlok: 10, align: [] },
    { v: 2, ukuran: 25, dataTotal: 28, blok: 1, ecPerBlok: 16, align: [6, 18] },
    { v: 3, ukuran: 29, dataTotal: 44, blok: 1, ecPerBlok: 26, align: [6, 22] },
    { v: 4, ukuran: 33, dataTotal: 64, blok: 2, ecPerBlok: 18, align: [6, 26] },
    { v: 5, ukuran: 37, dataTotal: 86, blok: 2, ecPerBlok: 24, align: [6, 30] },
    { v: 6, ukuran: 41, dataTotal: 108, blok: 4, ecPerBlok: 16, align: [6, 34] },
];

// Tabel GF(256) untuk Reed-Solomon (polinomial primitif 0x11d)
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
{
    let x = 1;
    for (let i = 0; i < 255; i++) {
        EXP[i] = x;
        LOG[x] = i;
        x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
}

function gfMul(a: number, b: number): number {
    return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
}

function hitungEc(data: Uint8Array, ecLen: number): Uint8Array {
    let gen = [1];
    for (let i = 0; i < ecLen; i++) {
        const next = new Array(gen.length + 1).fill(0);
        const faktor = EXP[i];
        for (let j = 0; j < gen.length; j++) {
            next[j] ^= gen[j];
            next[j + 1] ^= gfMul(gen[j], faktor);
        }
        gen = next;
    }
    const sisa = new Uint8Array(ecLen);
    for (const byte of data) {
        const faktor = byte ^ sisa[0];
        for (let j = 0; j < ecLen - 1; j++) {
            sisa[j] = sisa[j + 1] ^ gfMul(gen[j + 1], faktor);
        }
        sisa[ecLen - 1] = gfMul(gen[ecLen], faktor);
    }
    return sisa;
}

// Hitung format bits 15-bit untuk ECC Level M (00) + mask (0..7)
function formatBits(mask: number): number {
    const data = mask & 7; // Level M = 0b00, jadi (0b00 << 3) | mask = mask
    let d = data << 10;
    for (let i = 4; i >= 0; i--) {
        if ((d >>> (i + 10)) & 1) d ^= 0x537 << i;
    }
    return ((data << 10) | d) ^ 0x5412;
}

/** Hasilkan matriks QR (true = modul hitam) dari string UTF-8. */
export function buatQrMatriks(teks: string): boolean[][] {
    const bytes = new TextEncoder().encode(teks);
    const spec = SPECS.find(s => bytes.length + 2 <= s.dataTotal);
    if (!spec) throw new Error('Data QR terlalu panjang (maks 106 byte)');

    // 1. Susun bitstream: mode byte (0100) + panjang (8 bit) + data + terminator + padding
    const bits: number[] = [];
    const dorong = (val: number, len: number) => {
        for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };
    dorong(0b0100, 4);
    dorong(bytes.length, 8);
    for (const b of bytes) dorong(b, 8);
    const maksBit = spec.dataTotal * 8;
    for (let i = 0; i < 4 && bits.length < maksBit; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCw = new Uint8Array(spec.dataTotal);
    for (let i = 0; i < bits.length / 8; i++) {
        let b = 0;
        for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
        dataCw[i] = b;
    }
    const pad = [0xec, 0x11];
    for (let i = bits.length / 8, p = 0; i < spec.dataTotal; i++, p ^= 1) {
        dataCw[i] = pad[p];
    }

    // 2. Bagi blok, hitung ECC, dan interleave
    const dataPerBlok = spec.dataTotal / spec.blok;
    const blokData: Uint8Array[] = [];
    const blokEc: Uint8Array[] = [];
    for (let b = 0; b < spec.blok; b++) {
        const slice = dataCw.subarray(b * dataPerBlok, (b + 1) * dataPerBlok);
        blokData.push(slice);
        blokEc.push(hitungEc(slice, spec.ecPerBlok));
    }
    const finalBits: number[] = [];
    for (let i = 0; i < dataPerBlok; i++) {
        for (let b = 0; b < spec.blok; b++) {
            for (let k = 7; k >= 0; k--) finalBits.push((blokData[b][i] >>> k) & 1);
        }
    }
    for (let i = 0; i < spec.ecPerBlok; i++) {
        for (let b = 0; b < spec.blok; b++) {
            for (let k = 7; k >= 0; k--) finalBits.push((blokEc[b][i] >>> k) & 1);
        }
    }

    // 3. Siapkan matriks & pola fungsi (finder, separator, timing, alignment, format)
    const n = spec.ukuran;
    const grid: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));
    const fungsi: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));
    const setFungsi = (r: number, c: number, hitam: boolean) => {
        if (r >= 0 && r < n && c >= 0 && c < n) {
            grid[r][c] = hitam;
            fungsi[r][c] = true;
        }
    };

    const gambarFinder = (r0: number, c0: number) => {
        for (let dr = -1; dr <= 7; dr++) {
            for (let dc = -1; dc <= 7; dc++) {
                const dalam = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
                const tepi = dr === 0 || dr === 6 || dc === 0 || dc === 6;
                const inti = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
                setFungsi(r0 + dr, c0 + dc, dalam && (tepi || inti));
            }
        }
    };
    gambarFinder(0, 0);
    gambarFinder(0, n - 7);
    gambarFinder(n - 7, 0);

    for (let i = 8; i < n - 8; i++) {
        setFungsi(6, i, i % 2 === 0);
        setFungsi(i, 6, i % 2 === 0);
    }

    for (const r of spec.align) {
        for (const c of spec.align) {
            if (fungsi[r][c]) continue;
            for (let dr = -2; dr <= 2; dr++) {
                for (let dc = -2; dc <= 2; dc++) {
                    const hitam = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
                    setFungsi(r + dr, c + dc, hitam);
                }
            }
        }
    }

    // Reservasi area format info + dark module
    for (let i = 0; i <= 8; i++) {
        if (!fungsi[8][i]) setFungsi(8, i, false);
        if (!fungsi[i][8]) setFungsi(i, 8, false);
    }
    for (let i = n - 8; i < n; i++) {
        setFungsi(8, i, false);
        setFungsi(i, 8, false);
    }
    setFungsi(n - 8, 8, true);

    // 4. Isi data zig-zag dengan mask 0 ((r + c) % 2 === 0)
    const MASK = 0;
    let idx = 0;
    let naik = true;
    for (let col = n - 1; col >= 1; col -= 2) {
        if (col === 6) col = 5;
        for (let step = 0; step < n; step++) {
            const r = naik ? n - 1 - step : step;
            for (const c of [col, col - 1]) {
                if (fungsi[r][c]) continue;
                const bit = idx < finalBits.length ? finalBits[idx++] : 0;
                const invert = (r + c) % 2 === 0;
                grid[r][c] = (bit === 1) !== invert;
            }
        }
        naik = !naik;
    }

    // 5. Tulis format info (15-bit) di kedua lokasi standar
    const fmt = formatBits(MASK);
    const bitFmt = (i: number) => ((fmt >>> i) & 1) === 1;
    const atasKiri = [
        [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
        [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    ];
    for (let i = 0; i < 15; i++) {
        const [r, c] = atasKiri[i];
        grid[r][c] = bitFmt(14 - i);
    }
    for (let i = 0; i < 7; i++) grid[n - 1 - i][8] = bitFmt(14 - i);
    for (let i = 0; i < 8; i++) grid[8][n - 8 + i] = bitFmt(7 - i);

    return grid;
}

/** Hasilkan string SVG siap pakai (quiet zone 4 modul) untuk dirender di UI. */
export function buatQrSvgPath(teks: string): { ukuran: number; path: string } {
    const m = buatQrMatriks(teks);
    const q = 4;
    const d: string[] = [];
    for (let r = 0; r < m.length; r++) {
        for (let c = 0; c < m.length; c++) {
            if (m[r][c]) d.push(`M${c + q},${r + q}h1v1h-1z`);
        }
    }
    return { ukuran: m.length + q * 2, path: d.join('') };
}
