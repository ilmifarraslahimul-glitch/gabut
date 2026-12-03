# Versi 1080p Full HD 60fps
ffmpeg -i ROAD-TO-PTN/assets/video/road-to-ptn.mp4 \
  -vf "scale=1920:1080:flags=lanczos" -c:v libx264 -preset slow -crf 18 -r 60 \
  -c:a aac -b:a 256k -movflags +faststart \
  ROAD-TO-PTN/assets/video/road-to-ptn-1080p.mp4

# Versi 720p HD 60fps (Koneksi Lambat / Mobile)
ffmpeg -i ROAD-TO-PTN/assets/video/road-to-ptn.mp4 \
  -vf "scale=1280:720:flags=lanczos" -c:v libx264 -preset slow -crf 20 -r 60 \
  -c:a aac -b:a 192k -movflags +faststart \
  ROAD-TO-PTN/assets/video/road-to-ptn-720p.mp4
