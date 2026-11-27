"""Install reviewed factory audio from the Capture page into the static catalog."""
import hashlib
import io
import json
import os
from pathlib import Path
import re
import sys
import tempfile
import wave
import zipfile

ROOT = Path(__file__).resolve().parents[1]

def install(archive_path, root=ROOT):
    factory = {item["id"]: item["name"] for item in json.loads((root / "factory.json").read_text())}
    manifest = root / "catalog/previews.json"
    catalog = json.loads(manifest.read_text())
    audio_dir = root / "public/previews"
    staged = []
    with zipfile.ZipFile(archive_path) as archive:
        for item in json.loads(archive.read("manifest.json")):
            slot, version = item["patch"], item["version"]
            if slot not in factory or not item["accepted"] or not re.fullmatch(r"factory-[a-f0-9]{64}", version):
                continue
            if item["file"] != slot + ".wav" or item["name"] != factory[slot]:
                raise ValueError("Factory slot or filename mismatch at " + slot)
            data = archive.read(item["file"])
            with wave.open(io.BytesIO(data)) as wav:
                if wav.getnchannels() != 2 or wav.getsampwidth() != 2 or not wav.getnframes():
                    raise ValueError("Expected a nonempty stereo PCM take at " + slot)
                rate = wav.getframerate()
                frames = wav.getnframes()
                if len(wav.readframes(frames)) != frames * 4:
                    raise ValueError("Truncated WAV at " + slot)
            filename = slot + "-" + hashlib.sha256(data).hexdigest()[:16] + ".wav"
            staged.append((filename, data))
            catalog[slot] = dict(version=version, file="previews/" + filename, rate=rate,
                                 duration=frames/rate, recipe=item["recipe"])
    if not staged:
        raise ValueError("No accepted factory recordings in the archive.")
    audio_dir.mkdir(parents=True, exist_ok=True)
    for name, data in staged:
        (audio_dir / name).write_bytes(data)
    with tempfile.NamedTemporaryFile("w", dir=manifest.parent, delete=False) as temp:
        json.dump(catalog, temp, indent=2, sort_keys=True)
        temp.write("\n")
    os.replace(temp.name, manifest)
    return len(staged)

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python3 scripts/previews.py take-five-recordings.zip")
    print(f"Installed {install(sys.argv[1])} reviewed factory previews.")
