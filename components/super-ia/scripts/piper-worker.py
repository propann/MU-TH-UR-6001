#!/usr/bin/env python3
"""Synthèse locale sur CPU ; texte sur stdin, WAV sur stdout, sans fichier audio."""
import io
import json
import sys
import wave


def main():
    from piper import PiperVoice, SynthesisConfig
    payload = json.loads(sys.stdin.buffer.read(32_000))
    text = payload['text']
    rate = float(payload['rate'])
    if not isinstance(text, str) or not 0 < len(text) <= 2000 or not 0.75 <= rate <= 1.25:
        raise ValueError('Paramètres vocaux invalides')
    voice = PiperVoice.load(sys.argv[1], use_cuda=False)
    audio = io.BytesIO()
    with wave.open(audio, 'wb') as wav:
        voice.synthesize_wav(text, wav, syn_config=SynthesisConfig(length_scale=1.0 / rate, volume=0.85))
    sys.stdout.buffer.write(audio.getvalue())


if __name__ == '__main__':
    try:
        main()
    except Exception:
        # Aucun texte utilisateur dans les erreurs ni dans les journaux du service.
        print('Synthèse locale impossible.', file=sys.stderr)
        sys.exit(1)
