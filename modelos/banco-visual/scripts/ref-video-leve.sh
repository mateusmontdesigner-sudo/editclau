#!/usr/bin/env bash
# Uso: ref-video-leve.sh <video> <codigo>   ex.: ref-video-leve.sh ref.mp4 R24
# Gera previews/refs/<codigo>.mp4: cópia leve (540 px, H.264, com som) do vídeo inteiro da referência,
# que o EditClau toca em "Ver referência" (Banco visual › Referências). O original nunca é alterado.
set -euo pipefail
VIDEO="$1"; COD="$2"
BANCO="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$BANCO/previews/refs"
TMP="$BANCO/previews/refs/.$COD-novo.mp4"
ffmpeg -v error -y -i "$VIDEO" -vf "scale='min(540,iw)':-2" -c:v libx264 -preset medium -crf 30 -pix_fmt yuv420p -r 30 -c:a aac -b:a 64k -ac 2 -movflags +faststart "$TMP"
mv -f "$TMP" "$BANCO/previews/refs/$COD.mp4"
echo "$COD video leve=$BANCO/previews/refs/$COD.mp4"
