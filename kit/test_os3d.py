"""Run with: python3 -m unittest discover -s kit"""
import copy
import json
import tempfile
import unittest
from pathlib import Path

import os3d

GOOD = json.loads((os3d.ROOT / "examples/tiny-block/block.json").read_text())


class CheckBlock(unittest.TestCase):
    def problems(self, **changes):
        b = copy.deepcopy(GOOD)
        b.update(changes)
        with tempfile.TemporaryDirectory() as d:
            folder = Path(d) / "tiny-block"
            folder.mkdir()
            (folder / "block.json").write_text(json.dumps(b))
            return os3d.check_block(folder)

    def test_example_passes(self):
        self.assertEqual(self.problems(), [])

    def test_catches_bad_values(self):
        for change in ({"origin": [0, 0]}, {"origin": [200, 10]}, {"status": "done"}, {"spec": "9"},
                       {"id": "other"}, {"attribution": ""}, {"sources": []}, {"elements": None}):
            self.assertTrue(self.problems(**change), change)

    def test_catches_bad_elements(self):
        base = GOOD["elements"][0]
        for change in ({"source": "nope"}, {"source": []}, {"basis": "guess"}, {"height": -1}, {"polygon": [[0, 0]]},
                       {"point": [0, 0, 0]}, {"height": float("nan")}):
            self.assertTrue(self.problems(elements=[{**base, **change}]), change)
        self.assertTrue(self.problems(elements=[base, base]))

    def test_repo_is_clean(self):
        self.assertEqual(os3d.check_all(), {})


PROJECT = json.loads((os3d.ROOT / "showcase/projects.json").read_text())[0]
SCHEMA = json.loads((os3d.ROOT / "showcase/project.schema.json").read_text())


class CheckShowcase(unittest.TestCase):
    def problems(self, *projects):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "projects.json"
            path.write_text(json.dumps(list(projects)))
            return os3d.check_showcase(path)

    def changed(self, drop=(), story=None, **changes):
        p = copy.deepcopy(PROJECT)
        p.update(changes)
        p["story"].update(story or {})
        for key in drop:
            if key.startswith("story."):
                p["story"].pop(key[6:])
            else:
                p.pop(key)
        return p

    def test_example_passes(self):
        self.assertEqual(self.problems(PROJECT), [])

    def test_optional_parts(self):
        self.assertEqual(self.problems(self.changed(drop=("live", "by_url", "media", "links", "story.next"))), [])

    def test_catches_missing_parts(self):
        for key in SCHEMA["required"] + ["story." + k for k in SCHEMA["properties"]["story"]["required"]]:
            found = self.problems(self.changed(drop=(key,)))
            self.assertTrue(any(key in m for m in found), (key, found))

    def test_catches_bad_values(self):
        for change in ({"id": "Has Spaces"}, {"date": "2026-13"}, {"date": "2026-12-01"}, {"streets": []},
                       {"summary": "x" * 161}, {"name": ""}, {"color": "red"}, {"repo": "http://github.com/a/b"},
                       {"live": "javascript:alert(1)"}, {"image": "https://example.com/a b.jpg"},
                       {"by_url": "https://user:pw@example.com/"}, {"repo": 'https://example.com/"onmouseover="x'},
                       {"story": {"built": "x" * 1501}}, {"story": {"extra": "x"}}):
            self.assertTrue(self.problems(self.changed(**change)), change)

    def test_catches_bad_media(self):
        for m in ({"type": "gif", "src": "https://example.com/a.gif", "caption": "A"},
                  {"type": "image", "src": "http://example.com/a.jpg", "caption": "A"},
                  {"type": "image", "src": "https://example.com/a.jpg"},
                  {"type": "image", "src": "https://example.com/a.jpg", "caption": "A", "poster": "https://example.com/p.jpg"},
                  {"type": "video", "src": "https://example.com/watch?v=abc", "caption": "A"},
                  {"type": "video", "src": "https://evil.example/embed/dQw4w9WgXcQ", "caption": "A"},
                  {"type": "video", "src": "https://www.youtube.com/watch?v=short", "caption": "A"},
                  {"type": "video", "src": "https://vimeo.com/channels/staff", "caption": "A"},
                  {"type": "video", "src": "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "caption": "A", "poster": "https://example.com/p.jpg"}):
            self.assertTrue(self.problems(self.changed(media=[m])), m)

    def test_video_hosts(self):
        for src, kind in (("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10", "youtube"), ("https://youtu.be/dQw4w9WgXcQ", "youtube"),
                          ("https://www.youtube.com/shorts/dQw4w9WgXcQ", "youtube"), ("https://vimeo.com/76979871", "vimeo"),
                          ("https://player.vimeo.com/video/76979871", "vimeo"), ("https://example.com/clip.WEBM", "file")):
            self.assertEqual(os3d.video(src)[0], kind, src)
            self.assertEqual(self.problems(self.changed(media=[{"type": "video", "src": src, "caption": "A"}])), [], src)

    def test_story_parts_take_text_or_media(self):
        pic = {"type": "image", "src": "https://example.com/a.jpg", "caption": "A"}
        self.assertEqual(self.problems(self.changed(story={"uses": {"text": "Plain words."}, "next": {"text": "Help.", "media": [pic]}})), [])
        for part in ({"media": [pic]}, {"text": ""}, {"text": "x", "media": pic}, {"text": "x", "extra": 1},
                     {"text": "x", "media": [{**pic, "src": "http://example.com/a.jpg"}]}, {"text": "x" * 1501}, 42):
            self.assertTrue(self.problems(self.changed(story={"uses": part})), part)

    def test_catches_too_much_media(self):
        pic = {"type": "image", "src": "https://example.com/a.jpg", "caption": "A"}
        self.assertEqual(self.problems(self.changed(media=[pic] * 4, story={"uses": {"text": "x", "media": [pic] * 6}})), [])
        found = self.problems(self.changed(media=[pic] * 4, story={"uses": {"text": "x", "media": [pic] * 7}}))
        self.assertTrue(any("12 in all" in m for m in found), found)

    def test_catches_bad_links(self):
        for links in ({"label": "A", "url": "https://example.com/"}, [{"label": "A"}], [{"label": "", "url": "https://example.com/"}],
                      [{"label": "A", "url": "http://example.com/"}], [{"label": "A", "url": "https://example.com/", "x": 1}],
                      [{"label": "A", "url": "https://example.com/"}] * 21):
            self.assertTrue(self.problems(self.changed(links=links)), links)

    def test_catches_card_as_poster(self):
        film = {"type": "video", "src": "https://example.com/a.mp4", "caption": "A", "poster": PROJECT["image"]}
        self.assertTrue(any("card picture" in m for m in self.problems(self.changed(media=[film]))))

    def test_catches_long_hook(self):
        self.assertTrue(self.problems(self.changed(hook="x" * 241)))

    def test_catches_duplicate_ids(self):
        self.assertTrue(any("used twice" in m for m in self.problems(PROJECT, PROJECT)))

    def test_schema_matches_check(self):
        props = SCHEMA["properties"]
        self.assertEqual(set(props), os3d.SHOWCASE_KEYS)
        for key, most in os3d.SHOWCASE_TEXT.items():
            self.assertEqual(props[key].get("maxLength") or SCHEMA["$defs"]["long"]["maxLength"], most, key)
        for key, most in os3d.STORY_TEXT.items():
            part = SCHEMA["$defs"][props["story"]["properties"][key]["$ref"].split("/")[-1]]["oneOf"][0]
            self.assertEqual(part.get("maxLength") or SCHEMA["$defs"]["long"]["maxLength"], most, key)
        self.assertEqual(set(props["story"]["properties"]), set(os3d.STORY_TEXT))


if __name__ == "__main__":
    unittest.main()
