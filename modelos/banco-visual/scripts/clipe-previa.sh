#!/usr/bin/env bash
# Uso: clipe-previa.sh <video> <código> <início s> <fim s>   ex.: clipe-previa.sh ref.mp4 L16 12 16
# Gera previews/clips/<código>.mp4 (480 px de largura no vertical, 640 no horizontal, sem som, 30 fps)
# e registra o trecho em previews/clips/cortes.tsv (código, arquivo, início, fim).
set -euo pipefail
VIDEO="$1"; COD="$2"; INI="$3"; FIM="$4"
BANCO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$BANCO/previews/clips"
mkdir -p "$OUT"
ffmpeg -v error -y -ss "$INI" -to "$FIM" -i "$VIDEO" -an \
  -vf "scale='if(gt(iw,ih),640,480)':-2,fps=30" -c:v libx264 -preset veryfast -crf 28 -pix_fmt yuv420p -movflags +faststart \
  "$OUT/$COD.mp4"
touch "$OUT/cortes.tsv"
grep -v "^$COD	" "$OUT/cortes.tsv" > "$OUT/cortes.tmp" || true
printf '%s\t%s\t%s\t%s\n' "$COD" "$(basename "$VIDEO")" "$INI" "$FIM" >> "$OUT/cortes.tmp"
sort "$OUT/cortes.tmp" > "$OUT/cortes.tsv" && rm -f "$OUT/cortes.tmp"
echo "$COD -> $OUT/$COD.mp4 ($INI–$FIM s, $(du -h "$OUT/$COD.mp4" | cut -f1))"
