# Voice Studio v2: voice model bake-off

Picks the text-to-speech model for the next Voice Studio before any UI or agent is built on it.
Each model clones the owner's own voice and reads the same 20 Egyptian Arabic sentences (`sentences.json`).

| Model | Licence as published | Egyptian Arabic |
|---|---|---|
| Chatterbox Multilingual | MIT | Arabic, dialect not stated |
| SILMA TTS | Apache-2.0 weights, MIT code | Standard Arabic only, stated |
| Audar TTS V1 Flash | AudarAI Open License v1.0, commercial use allowed | Arabic dialects, Egyptian not stated |

VoiceTut is left out: the OmniVoice weights it is built on are CC-BY-NC.

Run on a Colab T4: open `voice_model_bakeoff.ipynb`, upload a clean clip of at least 4 seconds, run the cells in order.
Scores: character error rate from Whisper large-v3 (Whisper has its own mistakes on dialect), and speaker similarity from Resemblyzer. The final pick is by ear.

Status: scripts compile and all model packages install and import on Python 3.11. Not yet run on a GPU with real weights.

Only clone a voice with its owner's consent. Never commit voice recordings.
