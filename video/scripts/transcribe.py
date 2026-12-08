"""Transcribe the supplied recording locally; never upload the user's voice."""
import json
import sys
from pathlib import Path
from faster_whisper import WhisperModel

sys.stdout.reconfigure(encoding="utf-8")
source = Path(sys.argv[1])
target = Path("private")
target.mkdir(exist_ok=True)
model = WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=4, download_root=str(target / "asr-models"))
segments, info = model.transcribe(str(source), language="id", beam_size=5, vad_filter=True, word_timestamps=True,
    initial_prompt="ManualMechanic, CPEES, Daffa, Farras, GTNIC, UCI Hydraulic Systems, NestJS, FastAPI, React, Three.js, PostgreSQL, Gemini.")
rows = []
for segment in segments:
    row = {"start": segment.start, "end": segment.end, "text": segment.text.strip(),
        "words": [{"start": w.start, "end": w.end, "text": w.word} for w in (segment.words or [])]}
    rows.append(row)
    print(f"{segment.start:06.2f} - {segment.end:06.2f} {segment.text}", flush=True)
(target / "transcript.json").write_text(json.dumps({"language": info.language, "duration": info.duration, "segments": rows}, ensure_ascii=False, indent=2), encoding="utf-8")
(target / "transcript.txt").write_text("\n".join(f"{r['start']:.2f} - {r['end']:.2f} {r['text']}" for r in rows), encoding="utf-8")
