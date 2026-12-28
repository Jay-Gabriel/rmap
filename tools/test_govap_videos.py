import tempfile
import unittest
from pathlib import Path
from govap_videos import refresh, uid


class GoVapTest(unittest.TestCase):
    def test_multi_author_and_missing_cover(self):
        with tempfile.TemporaryDirectory() as directory:
            covers = Path(directory)
            catalog = dict(places=[dict(id=uid('12'), name='H', shortStreet='X',
                                       address='X', category='cafe', lat=10.84, lng=106.67)], reviewers=[])

            def video(author, number, poi=12):
                key = str(7700000000000000000 + number)
                return dict(author=author, video_id=key, poi_json='{"poi_id":%d}' % poi,
                            url=f'https://www.tiktok.com/@{author}/video/{key}')

            first = video('one', 1)
            seed = dict(catalog['places'][0], poi='12', decision='preview-only', url=first['url'])
            rows = [first, first, video('one', 2), video('two', 3), video('other', 4, 13)]
            for invalid in ([], [dict(first, url='')], [dict(first, author='a'*50)]):
                with self.assertRaises(ValueError):
                    refresh(catalog, [seed], invalid, covers)
            (covers / (first['video_id']+'.jpg')).touch()
            for _ in range(2):
                catalog = refresh(catalog, [seed], rows, covers)
                place = catalog['places'][0]
                self.assertEqual(len(place['videoCards']), 3)
                self.assertEqual([r['videoCount'] for r in catalog['reviewers']], [2, 1])
                self.assertEqual([r['placeCount'] for r in catalog['reviewers']], [1, 1])
                self.assertEqual(place['coverImageUrl'], place['videoCards'][-1]['thumbnailUrl'])
                self.assertNotIn('thumbnailUrl', place['videoCards'][0])
