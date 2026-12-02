#!/usr/bin/env bash
# Uso: previa-real.sh <render do teste.mp4> <código> [início s] [fim s]   ex.: previa-real.sh teste-L05.mp4 L05 0 4.8
# Prévia REAL da ficha: o resultado feito pelo EditClau numa filmagem real, aprovado pelo editor
# (método em regras/escanear-referencia.md do EditClau, Fase 8). Fica ao lado da prévia da referência
# (previews/clips/<código>.mp4), que continua para revisão.
# Gera previews/real/<código>.mp4 (480 px de largura no vertical, 640 no horizontal, 30 fps, com som leve,
# no máximo 15 s) e registra a origem em previews/real/origem.tsv (código, arquivo, início, fim, data).
set -euo pipefail
VIDEO="$1"; COD="$2"; INI="${3:-0}"; FIM="${4:-}"
BANCO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$BANCO/previews/real"
mkdir -p "$OUT"
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$VIDEO")
[ -z "$FIM" ] && FIM="$DUR"
LIM=$(awk -v a="$INI" -v b="$FIM" 'BEGIN{ if (b-a>15) print a+15; else print b }')
ffmpeg -v error -y -ss "$INI" -to "$LIM" -i "$VIDEO" \
  -vf "scale='if(gt(iw,ih),640,480)':-2,fps=30" -c:v libx264 -preset veryfast -crf 26 -pix_fmt yuv420p \
  -c:a aac -b:a 96k -ac 2 -movflags +faststart \
  "$OUT/$COD.mp4"
touch "$OUT/origem.tsv"
grep -v "^$COD	" "$OUT/origem.tsv" > "$OUT/origem.tmp" || true
printf '%s\t%s\t%s\t%s\t%s\n' "$COD" "$(basename "$VIDEO")" "$INI" "$LIM" "$(date +%Y-%m-%d)" >> "$OUT/origem.tmp"
sort "$OUT/origem.tmp" > "$OUT/origem.tsv" && rm -f "$OUT/origem.tmp"
echo "$COD -> $OUT/$COD.mp4 ($INI–$LIM s, $(du -h "$OUT/$COD.mp4" | cut -f1))"
