"""Refresh catalog links using the track list from Sequential's public playlist."""
import concurrent.futures
from html import unescape
import json
from pathlib import Path
import re
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
AUTHOR = 'https://soundcloud.com/sequential_llc'
PLAYLIST = AUTHOR + '/sets/take-5-audio-demos'

def get(url):
    with urlopen(Request(url, headers={'User-Agent':'TakeFivePatchExplorer/0.1'}), timeout=20) as response:
        return response.read().decode()

def track_info(track):
    url = 'https://api.soundcloud.com/tracks/' + str(int(track['id']))
    info = json.loads(get('https://soundcloud.com/oembed?' + urlencode({'format':'json','url':url})))
    if info.get('author_url') != AUTHOR or not info['title'].endswith(' by Sequential'):
        raise ValueError('Unexpected attribution for ' + url)
    return unescape(info['title'].removesuffix(' by Sequential')), url

def key(name):
    return re.sub('[^a-z0-9]', '', name.lower())

def main():
    data = re.search(r'window.__sc_hydration\s*=\s*(\[.*?\]);', get(PLAYLIST), re.S)
    playlist = next(entry['data'] for entry in json.loads(data[1]) if entry['hydratable']=='playlist')
    if playlist['id'] != 1304432476:
        raise ValueError('Unexpected playlist ID')
    patches = json.loads((ROOT / 'factory.json').read_text())
    result = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as workers:
        for title,url in workers.map(track_info, playlist['tracks']):
            matches = [p for p in patches if key(p['name']) == key(title)]
            if len(matches)==1:
                result[matches[0]['id']] = {'title':title, 'url':url}
    if not result:
        raise ValueError('No matches')
    target = ROOT / 'catalog/official-demos.json'
    target.write_text(json.dumps(result, indent=2, sort_keys=True)+'\n')
    print(f'Matched {len(result)} of {len(playlist["tracks"])} playlist entries to factory patches.')

if __name__ == '__main__':
    main()
