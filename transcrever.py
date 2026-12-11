# EditClau - Criado por Mateus Silva, 2026
# Transcrição única do EditClau (05/12/2026): faster-whisper com o modelo medium, na placa NVIDIA quando dá, senão no
# processador. Imprime uma linha JSON {onde, segmentos:[{ini,fim,texto,palavras:[{t,fim,p}]}]}. Local; nada sai do PC.
import sys, os, json, glob, site, subprocess
import numpy as np

for _raiz in site.getsitepackages() + [site.getusersitepackages()]:
    for _d in glob.glob(os.path.join(_raiz, "nvidia", "*", "bin")):
        os.environ["PATH"] = _d + os.pathsep + os.environ["PATH"]
        if hasattr(os, "add_dll_directory"):
            os.add_dll_directory(_d)
from faster_whisper import WhisperModel

sys.stdout.reconfigure(encoding="utf-8")
raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", sys.argv[1], "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True)
if raw.returncode != 0:
    sys.exit("o ffmpeg não leu o arquivo: " + raw.stderr.decode("utf-8", "replace")[-300:])
som = np.frombuffer(raw.stdout, np.float32)


def passar(placa):
    if placa:
        m = WhisperModel("medium", device="cuda", compute_type="int8_float16")
    else:
        m = WhisperModel("medium", device="cpu", compute_type="int8", cpu_threads=max(4, (os.cpu_count() or 8) - 2))
    seg, _ = m.transcribe(som, language="pt", vad_filter=True, word_timestamps=True, beam_size=5, condition_on_previous_text=False)
    return [{"ini": round(s.start, 3), "fim": round(s.end, 3), "texto": s.text.strip(),
             "palavras": [{"t": round(w.start, 3), "fim": round(w.end, 3), "p": w.word.strip()} for w in (s.words or [])]}
            for s in seg if s.no_speech_prob <= 0.7]


try:
    segs, onde = passar(True), "placa"
except Exception:
    segs, onde = passar(False), "processador"
print(json.dumps({"onde": onde, "segmentos": segs}, ensure_ascii=False))
