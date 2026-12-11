# EditClau - Criado por Mateus Silva, 2026
# Ditado das notas (05/12/2026): fica carregado enquanto o editor revisa. Lê um caminho de áudio por linha e devolve
# uma linha JSON {texto} ou {erro}. Local (faster-whisper); nada sai do computador. Chamado pelo ditado.js.
import sys, os, json, subprocess, glob, site
import numpy as np
# bibliotecas da placa NVIDIA instaladas pelo pip (nvidia-cublas-cu12, nvidia-cudnn-cu12): o Windows precisa saber onde estão
for _raiz in site.getsitepackages() + [site.getusersitepackages()]:
    for _d in glob.glob(os.path.join(_raiz, "nvidia", "*", "bin")):
        os.environ["PATH"] = _d + os.pathsep + os.environ["PATH"]
        if hasattr(os, "add_dll_directory"):
            os.add_dll_directory(_d)
from faster_whisper import WhisperModel

modelo, dica = sys.argv[1], sys.argv[2]
sys.stdin.reconfigure(encoding="utf-8")
sys.stdout.reconfigure(encoding="utf-8")


def diz(**d):
    print(json.dumps(d, ensure_ascii=False), flush=True)


def carrega(placa):
    if placa:
        return WhisperModel(modelo, device="cuda", compute_type="int8_float16")
    return WhisperModel(modelo, device="cpu", compute_type="int8", cpu_threads=max(4, (os.cpu_count() or 8) - 2))


def ouvir(m, som):
    seg, _ = m.transcribe(som, language="pt", vad_filter=True, beam_size=5, initial_prompt=dica, condition_on_previous_text=False)
    return " ".join(s.text.strip() for s in seg if s.no_speech_prob < 0.7).strip()


# a placa só serve se uma transcrição de verdade funcionar nela (as DLLs do CUDA podem faltar)
try:
    m = carrega(True)
    list(m.transcribe(np.zeros(16000, np.float32), language="pt")[0])
    onde = "placa"
except Exception:
    m = carrega(False)
    onde = "processador"
diz(pronto=True, onde=onde)

for linha in sys.stdin:
    arq = linha.strip()
    if not arq:
        continue
    try:
        raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", arq, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True).stdout
        som = np.frombuffer(raw, np.float32)
        diz(texto=ouvir(m, som) if som.size > 4000 else "")
    except Exception as e:
        diz(erro=str(e)[:300])
