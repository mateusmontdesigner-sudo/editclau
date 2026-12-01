#!/usr/bin/env bash
# Uso: folha-contato.sh <video> <codigo>   ex.: folha-contato.sh ref.mp4 R17
# Gera previews/<codigo>.jpg (12 quadros, 6x2) e imprime duração, tamanho e cortes.
set -euo pipefail
VIDEO="$1"; COD="$2"
BANCO="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$VIDEO")
TAM=$(ffprobe -v error -select_streams v -show_entries stream=width,height -of csv=p=0 "$VIDEO")
CORTES=$(ffmpeg -i "$VIDEO" -vf "select='gt(scene,0.3)',showinfo" -f null - 2>&1 | grep -c pts_time || true)

for k in $(seq 0 11); do
  T=$(awk -v d="$DUR" -v k="$k" 'BEGIN{printf "%.2f", d*(k+0.5)/12}')
  ffmpeg -v error -y -ss "$T" -i "$VIDEO" -frames:v 1 -vf "scale=-2:360" "$TMP/q_$(printf %02d "$k").png"
done
ffmpeg -v error -y -i "$TMP/q_%02d.png" -vf "tile=6x2:padding=4,scale='min(1600,iw)':-2" -q:v 4 "$BANCO/previews/$COD.jpg"

echo "$COD duracao=${DUR}s tamanho=$TAM cortes=$CORTES preview=$BANCO/previews/$COD.jpg"
