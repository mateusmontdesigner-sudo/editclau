# EditClau - Criado por Mateus Silva, 2026
"""Assistir um vídeo de qualquer site sem créditos: baixa (yt-dlp), tira quadros (ffmpeg)
e transcreve a fala (legenda do site ou faster-whisper local).

Ferramenta da equipe do EditClau (mora em EditClau/ferramentas/assistir-video/ e vem com o programa;
o servidor copia esta pasta para ~/.claude/skills/assistir-video ao ligar). Regra: EditClau/regras/assistir-video.md.

Uso:
  python assistir.py --verificar          (confere o que falta instalar neste PC)
  python assistir.py <url> [--quadros 36] [--modelo medium] [--saida PASTA] [--navegador chrome]

Saída (pasta impressa no fim): resumo.md, transcricao.txt, quadros/q###_MM-SS.jpg, folhas/folha##.jpg
"""
import argparse, importlib.util, json, os, re, shutil, subprocess, sys, tempfile, glob


def verificar():
    falta = []
    if sys.version_info < (3, 9):
        falta.append(f"Python 3.9 ou mais novo (este é {sys.version.split()[0]})")
    for mod, pacote in (("yt_dlp", "yt-dlp"), ("faster_whisper", "faster-whisper"), ("numpy", "numpy")):
        if importlib.util.find_spec(mod) is None:
            falta.append(f"pip: {pacote}")
    for prog in ("ffmpeg", "ffprobe"):
        if not shutil.which(prog):
            falta.append(f"programa: {prog} (no PATH)")
    if falta:
        print("FALTA:")
        for f in falta:
            print(f"  - {f}")
        pips = [f.split(": ")[1] for f in falta if f.startswith("pip: ")]
        if pips:
            print(f'Instalar: "{sys.executable}" -m pip install -U {" ".join(pips)}')
        return 1
    import yt_dlp
    print(f"OK: tudo instalado (Python {sys.version.split()[0]}, yt-dlp {yt_dlp.version.__version__})")
    return 0


if __name__ == "__main__" and "--verificar" in sys.argv:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(verificar())

import yt_dlp  # noqa: E402


def log(msg):
    print(f"[assistir] {msg}", flush=True)


def baixar(url, pasta, navegador):
    base = {
        "outtmpl": os.path.join(pasta, "video.%(ext)s"),
        "format": "bv*[height<=720]+ba/b[height<=720]/bv*+ba/b",
        "merge_output_format": "mp4",
        "writesubtitles": True,
        "writeautomaticsub": True,
        "subtitleslangs": ["pt.*", "pt", "en.*", "en"],
        "subtitlesformat": "vtt",
        "quiet": True,
        "no_warnings": True,
        "noprogress": True,
        "noplaylist": True,
    }
    tentativas = [None] + ([navegador] if navegador else []) + [n for n in ("chrome", "edge", "firefox") if n != navegador]
    ultimo_erro = None
    for nav in tentativas:
        opts = dict(base)
        if nav:
            opts["cookiesfrombrowser"] = (nav,)
            log(f"tentando com o login do navegador: {nav}")
        try:
            with yt_dlp.YoutubeDL(opts) as ydl:
                info = ydl.extract_info(url, download=True)
            return info
        except Exception as e:  # noqa: BLE001
            if "subtitle" in str(e).lower():  # legenda do site barrada (429): a transcrição local dispensa, baixa só o vídeo
                log("legenda do site indisponível; baixando só o vídeo")
                try:
                    with yt_dlp.YoutubeDL({**opts, "writesubtitles": False, "writeautomaticsub": False}) as ydl:
                        return ydl.extract_info(url, download=True)
                except Exception as e2:  # noqa: BLE001
                    e = e2
            ultimo_erro = e
            log(f"falhou ({'sem login' if not nav else nav}): {str(e).splitlines()[0][:200]}")
    raise SystemExit(f"[assistir] ERRO: não consegui baixar o vídeo. Último erro: {ultimo_erro}")


def duracao(video):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "default=nw=1:nk=1", video], capture_output=True, text=True).stdout.strip()
    try:
        return float(out)
    except ValueError:
        return 0.0


def mmss(s):
    s = int(round(s))
    return f"{s // 60:02d}-{s % 60:02d}"


def tirar_quadros(video, pasta, dur, maximo):
    qdir = os.path.join(pasta, "quadros")
    os.makedirs(qdir, exist_ok=True)
    intervalo = max(1.0, dur / maximo) if dur else 2.0
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", video,
                    "-vf", f"fps=1/{intervalo:.3f},scale=480:-2", "-q:v", "4",
                    os.path.join(qdir, "tmp_%04d.jpg")], check=True)
    arquivos = sorted(glob.glob(os.path.join(qdir, "tmp_*.jpg")))
    finais = []
    for i, f in enumerate(arquivos):
        t = i * intervalo + intervalo / 2
        novo = os.path.join(qdir, f"q{i + 1:03d}_{mmss(t)}.jpg")
        os.replace(f, novo)
        finais.append((t, novo))
    # folhas de contato 3x3 para olhar muitos quadros de uma vez
    fdir = os.path.join(pasta, "folhas")
    os.makedirs(fdir, exist_ok=True)
    folhas = []
    for n in range(0, len(finais), 9):
        grupo = finais[n:n + 9]
        lista = os.path.join(fdir, f"lista{n // 9 + 1:02d}.txt")
        with open(lista, "w", encoding="utf-8") as fh:
            for _, f in grupo:
                fh.write(f"file '{f.replace(os.sep, '/')}'\n")
        saida = os.path.join(fdir, f"folha{n // 9 + 1:02d}.jpg")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lista,
                        "-vf", "tile=3x3:padding=6:color=white", "-frames:v", "1", "-q:v", "4", saida], check=True)
        os.remove(lista)
        folhas.append((grupo[0][0], grupo[-1][0], saida))
    return intervalo, finais, folhas


def vtt_para_texto(vtt):
    linhas, ultimo = [], None
    tempo = None
    for l in open(vtt, encoding="utf-8", errors="ignore"):
        l = l.strip()
        m = re.match(r"(\d+):(\d+):(\d+)[.,]\d+\s+-->", l) or re.match(r"(\d+):(\d+)[.,]\d+\s+-->", l)
        if m:
            g = [int(x) for x in m.groups()]
            tempo = g[0] * 3600 + g[1] * 60 + g[2] if len(g) == 3 else g[0] * 60 + g[1]
            continue
        if not l or l.startswith(("WEBVTT", "Kind:", "Language:", "NOTE")) or tempo is None:
            continue
        txt = re.sub(r"<[^>]+>", "", l).strip()
        if txt and txt != ultimo:
            linhas.append(f"[{mmss(tempo).replace('-', ':')}] {txt}")
            ultimo = txt
    return "\n".join(linhas)


def transcrever(video, pasta, modelo):
    legendas = sorted(glob.glob(os.path.join(pasta, "video*.vtt")))
    if legendas:
        log(f"usando a legenda do site: {os.path.basename(legendas[0])}")
        texto = vtt_para_texto(legendas[0])
        if texto.strip():
            return texto, f"legenda do site ({os.path.basename(legendas[0])})"
    # decodifica o áudio com o ffmpeg (evita o leitor PyAV do faster-whisper, que quebra em algumas versões)
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-vn", "-ac", "1", "-ar", "16000",
                        "-f", "f32le", "-"], capture_output=True)
    if r.returncode != 0 or not r.stdout:
        return "(vídeo sem áudio)", "sem áudio"
    import numpy as np
    audio = np.frombuffer(r.stdout, dtype=np.float32)
    log(f"transcrevendo no PC com faster-whisper ({modelo})…")
    import site  # bibliotecas da placa NVIDIA instaladas pelo pip
    for raiz in site.getsitepackages() + [site.getusersitepackages()]:
        for d in glob.glob(os.path.join(raiz, "nvidia", "*", "bin")):
            os.environ["PATH"] = d + os.pathsep + os.environ["PATH"]
            if hasattr(os, "add_dll_directory"):
                os.add_dll_directory(d)
    from faster_whisper import WhisperModel
    try:
        m = WhisperModel(modelo, device="cuda", compute_type="int8_float16")
        segs, info = m.transcribe(audio, vad_filter=True)
        segs = list(segs)
    except Exception:  # sem placa de vídeo compatível: usa o processador
        m = WhisperModel(modelo, device="cpu", compute_type="int8")
        segs, info = m.transcribe(audio, vad_filter=True)
        segs = list(segs)
    texto = "\n".join(f"[{mmss(s.start).replace('-', ':')}] {s.text.strip()}" for s in segs)
    return texto or "(sem fala detectada)", f"faster-whisper {modelo}, idioma {info.language}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("url")
    ap.add_argument("--quadros", type=int, default=36, help="máximo de quadros (padrão 36)")
    ap.add_argument("--modelo", default="medium", help="modelo do whisper (padrão do EditClau: medium)")
    ap.add_argument("--saida", default=None)
    ap.add_argument("--navegador", default=None, help="navegador com login (chrome, edge, firefox)")
    a = ap.parse_args()

    for prog in ("ffmpeg", "ffprobe"):
        if not shutil.which(prog):
            raise SystemExit(f"[assistir] ERRO: {prog} não encontrado no PATH")

    raiz = a.saida or os.path.join(tempfile.gettempdir(), "assistir-video")
    tmp = os.path.join(raiz, "_baixando")
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp, exist_ok=True)

    log("baixando…")
    info = baixar(a.url, tmp, a.navegador)
    vid = re.sub(r"[^\w-]", "_", f"{info.get('extractor_key', 'site')}_{info.get('id', 'video')}")
    pasta = os.path.join(raiz, vid)
    shutil.rmtree(pasta, ignore_errors=True)
    os.replace(tmp, pasta)

    video = next((f for f in glob.glob(os.path.join(pasta, "video.*")) if not f.endswith((".vtt", ".json"))), None)
    if not video:
        raise SystemExit("[assistir] ERRO: download terminou sem arquivo de vídeo")
    dur = duracao(video) or float(info.get("duration") or 0)

    log("tirando quadros…")
    intervalo, quadros, folhas = tirar_quadros(video, pasta, dur, a.quadros)
    texto, fonte = transcrever(video, pasta, a.modelo)
    with open(os.path.join(pasta, "transcricao.txt"), "w", encoding="utf-8") as fh:
        fh.write(texto + "\n")

    desc = (info.get("description") or "").strip()
    md = [f"# {info.get('title') or info.get('id')}", "",
          f"- Link: {info.get('webpage_url') or a.url}",
          f"- Autor: {info.get('uploader') or info.get('channel') or '?'}",
          f"- Duração: {mmss(dur).replace('-', ':')} ({dur:.1f}s)",
          f"- Quadros: {len(quadros)} (1 a cada {intervalo:.1f}s) em quadros/, {len(folhas)} folhas 3x3 em folhas/",
          f"- Transcrição: {fonte} → transcricao.txt", "",
          "## Folhas de contato", ""]
    md += [f"- {os.path.basename(f)}: {mmss(i).replace('-', ':')} a {mmss(j).replace('-', ':')}" for i, j, f in folhas]
    md += ["", "## Descrição / legenda do post", "", desc or "(sem descrição)", "",
           "## Transcrição", "", texto]
    with open(os.path.join(pasta, "resumo.md"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(md) + "\n")

    print(f"PASTA={pasta}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
