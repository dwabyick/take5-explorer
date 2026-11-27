"""Exercise public preview ingestion in an isolated catalog."""
import io
import json
from pathlib import Path
import tempfile
import wave
import zipfile
from previews import install

with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    (root / 'catalog').mkdir()
    (root / 'factory.json').write_text('[{"id":"203","name":"Bandpassable Lead"}]')
    (root / 'catalog/previews.json').write_text('{}')
    pcm = io.BytesIO()
    with wave.open(pcm, 'wb') as audio:
        audio.setparams((2, 2, 48000, 0, 'NONE', 'NONE'))
        audio.writeframes(bytes(480 * 4))
    public = dict(patch='203', name='Bandpassable Lead', accepted=True, file='203.wav',
                  recipe='test phrase', version='factory-' + '0'*64)
    private = {**public, 'patch':'mine-private', 'file':'private.wav'}
    archive = root / 'takes.zip'
    with zipfile.ZipFile(archive, 'w') as bundle:
        bundle.writestr('manifest.json',json.dumps([public,private]))
        bundle.writestr('203.wav',pcm.getvalue())
    assert install(archive,root) == 1
    catalog=json.loads((root / 'catalog/previews.json').read_text())
    assert list(catalog) == ['203']
    assert (root / 'public' / catalog['203']['file']).read_bytes() == pcm.getvalue()
    print('Verified factory WAV ingestion and private-take exclusion.')
