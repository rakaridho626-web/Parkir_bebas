// ============================================================================
// TITIK MASUK UTAMA FRONTEND (ENTRY POINT)
// File ini dipanggil pertama kali oleh Vite (lihat index.html) untuk:
// 1. Memuat seluruh stylesheet global aplikasi (style.css)
// 2. Me-mount komponen akar App.svelte ke elemen <div id="app"> di DOM
// ============================================================================
import { mount } from 'svelte';
import './style.css';
import App from './App.svelte';

// Pasang aplikasi Svelte 5 ke elemen target #app.
// Tanda '!' memastikan TypeScript yakin elemen #app pasti ada di index.html.
mount(App, { target: document.getElementById('app')! });
