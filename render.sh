ffmpeg \
  -i scene1.mp4 -i scene2.mp4 -i scene3.mp4 \
  -i scene4.mp4 -i scene5.mp4 -i scene6.mp4 \
  -i master-mix-gadjah-mada-muda.wav \
  -filter_complex "\
    [0:v][1:v]xfade=transition=fade:duration=0.8:offset=14.2[v01]; \
    [v01][2:v]xfade=transition=smoothleft:duration=0.6:offset=38.6[v02]; \
    [v02][3:v]xfade=transition=dissolve:duration=0.8:offset=62.8[v03]; \
    [v03][4:v]xfade=transition=fadewhite:duration=0.9:offset=87.1[v04]; \
    [v04][5:v]xfade=transition=fade:duration=1.0:offset=106.2,format=yuv420p[vout]" \
  -map "[vout]" -map 6:a \
  -c:v libx264 -preset slow -crf 16 -r 60 \
  -c:a aac -b:a 320k -ar 48000 \
  -movflags +faststart \
  ROAD-TO-PTN/assets/video/road-to-ptn.mp4
