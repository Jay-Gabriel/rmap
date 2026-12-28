"""Refresh the local Gò Vấp preview from reviewed places and the crawler's SQLite file."""
import argparse
import json
import re
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

LINK = re.compile(r'https://www\.tiktok\.com/@([\w.]{1,32})/video/([0-9]{19})', re.ASCII)


def uid(value):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, 'rmap-govap:' + value))


def refresh(catalog, seeds, videos, covers):
    places = {p['id']: p for p in catalog['places']}
    owners = {}
    by_poi = {}
    for seed in seeds:
        poi = seed['poi']
        place = places[uid(poi)]
        if seed['decision'] != 'preview-only' or poi in by_poi or seed['url'] in owners:
            raise ValueError('Expected unique preview-only branches')
        if any(place[k] != seed[k] for k in ('name', 'lat', 'lng', 'address')):
            raise ValueError('Branch changed, review location first')
        by_poi[poi] = place
        owners[seed['url']] = poi
        place['videoCards'] = []
    if not owners or len(places) != len(seeds):
        raise ValueError('Incomplete branch list')

    authors = {}
    seen = set()
    for row in videos:
        match = LINK.fullmatch(row['url'])
        if not match or match.groups() != (row['author'], row['video_id']):
            continue
        user, key = match.groups()
        poi = str(json.loads(row['poi_json'] or '{}').get('poi_id'))
        if poi not in by_poi or key in seen:
            continue
        if owners.get(row['url'], poi) != poi:
            raise ValueError('Unexpected branch for reviewed clip')
        seen.add(key)
        place = by_poi[poi]
        author = authors.setdefault(user, dict(
            id=uid(user), name=user, slug=user, handle='@'+user, city='Gò Vấp',
            verified=False, bio='', collections=[], legacyLinks=[], placeCount=0, videoCount=0))
        if not any(c['reviewerSlug'] == user for c in place['videoCards']):
            author['placeCount'] += 1
        author['videoCount'] += 1
        posted = datetime.fromtimestamp(int(key) >> 32, timezone(timedelta(hours=7)))
        card = dict(id=uid(key), place_id=place['id'], video_key=key, tiktokUrl=row['url'],
                    reviewerSlug=user, reviewerName=user, reviewerHandle='@'+user,
                    reviewer_id=author['id'], postedAt=posted.date().isoformat(),
                    note=place['shortStreet'])
        if (covers / (key+'.jpg')).is_file():
            card['thumbnailUrl'] = '/covers/'+key+'.jpg'
        place['videoCards'].append(card)

    for url, poi in owners.items():
        p = by_poi[poi]
        cards = p['videoCards']
        if not any(c['tiktokUrl'] == url for c in cards):
            raise ValueError('Missing reviewed video')
        cards.sort(key=lambda c: c['video_key'], reverse=True)
        p['coverImageUrl'] = next((c['thumbnailUrl'] for c in cards if 'thumbnailUrl' in c),
                                  '/pins/drink.svg' if p['category']=='cafe' else '/pins/meal.svg')
    for author in catalog['reviewers']:
        if author['slug'] in authors:
            authors[author['slug']]['bio'] = author.get('bio', '')
    return dict(places=list(places.values()), reviewers=list(authors.values()))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    root = parser.parse_args().folder
    target = root/'rmap-web/v1/catalog'
    db = sqlite3.connect((root/'seed.db').resolve().as_uri()+'?mode=ro', uri=True)
    db.row_factory = sqlite3.Row
    result = refresh(json.loads(target.read_text()), json.loads((root/'govap.json').read_text()),
                     db.execute("SELECT * FROM raw_videos WHERE platform='tiktok' ORDER BY video_id"),
                     root/'rmap-web/covers')
    db.close()
    tmp = target.with_suffix('.tmp')
    tmp.write_text(json.dumps(result, ensure_ascii=False))
    tmp.replace(target)
    for place in result['places']:
        print(len(place['videoCards']), place['name'])
