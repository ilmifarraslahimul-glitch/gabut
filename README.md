# ROAD TO PTN — The Dream We Fight For

Website pemutar film pendek motivasi sinematik berdurasi 2 menit (16:9 Ultra HD) dengan pengalaman menonton layar penuh khusus laptop dan desktop.

## Integrasi File Video & Audio Hasil Produksi

1. Render film berdurasi ~120 detik (3840x2160 4K atau minimal 1920x1080 Full HD, 60fps, H.264/H.265, `-movflags +faststart`) lalu simpan ke:
   `assets/video/road-to-ptn.mp4`
   *(Opsional: tambahkan `road-to-ptn-4k.mp4`, `road-to-ptn-1080p.mp4`, `road-to-ptn-720p.mp4` untuk pengubah kualitas otomatis).*

2. Tempatkan file rekaman resmi berizin lagu **"Gadjah Mada Muda"** di:
   `assets/audio/gadjah-mada-muda.mp3`
   *(Apabila soundtrack sudah tercampur langsung di dalam track stereo `.mp4`, ubah pilihan menu **Audio** ke `Audio Bawaan Video (.mp4)`).*

3. Tempatkan layer ambience tambahan (pagi, hujan, angin kampus, transisi halus) di:
   `assets/audio/ambient-sound.mp3`

4. Jalankan melalui local server (misal VS Code Live Server, `npx serve .`, atau `python3 -m http.server 8080`) agar fitur penggantian resolusi dan *buffering* HTTP *range-request* bekerja optimal.
