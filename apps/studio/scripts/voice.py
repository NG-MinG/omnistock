"""Đọc lời bằng VieNeu-TTS v3 Turbo (Apache-2.0), chạy trên máy. voice.ts gọi tệp này.
Nhận trên stdin: {"voice": "...", "jobs": [{"file": "...", "words": "..."}]}"""
import json
import sys

import numpy as np
import soundfile as sf
from vieneu import Vieneu

# numpy trên macOS báo tràn số sai ở phép nhân ma trận; tiếng ra có NaN thì dừng ở dưới.
np.seterr(all="ignore")
ask = json.load(sys.stdin)
tts = Vieneu()
for job in ask["jobs"]:
    sound = np.asarray(tts.infer(job["words"], voice=ask["voice"], temperature=0.6), dtype=np.float32).reshape(-1)
    if not np.isfinite(sound).all() or np.abs(sound).max() < 0.02:
        sys.exit(f"Tiếng hỏng: {job['words']}")
    sf.write(job["file"], sound, tts.sample_rate, format="WAV")
