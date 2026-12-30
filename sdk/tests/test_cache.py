"""Runs without the internet: cache file names stay plain names inside the cache folder."""

import pytest

from openstreet3d import api, street


class Answer:
    def __init__(self, content=b"", data=None):
        self.content, self.data = content, data

    def json(self):
        return self.data


@pytest.fixture()
def cache(tmp_path, monkeypatch):
    root = tmp_path / "cache"
    root.mkdir()
    monkeypatch.setattr(api, "CACHE", root)
    fetched = []
    monkeypatch.setattr(api, "get", lambda url, **kw: fetched.append(url) or Answer(b"data"))
    return root, fetched


def test_saved_downloads_once(cache):
    cache, fetched = cache
    path = api.saved("https://example.test/a", "blocks/davis-square-12.bin")
    assert path == cache.resolve() / "blocks" / "davis-square-12.bin" and path.read_bytes() == b"data"
    assert api.saved("https://example.test/a", "blocks/davis-square-12.bin") == path
    assert fetched == ["https://example.test/a"]
    assert [p.name for p in path.parent.iterdir()] == ["davis-square-12.bin"]   # no .part left behind


@pytest.mark.parametrize("name", ["../x", "/tmp/x", "blocks/../../x", "", "blocks//x", ".x", "Blocks/x", "a\\b"])
def test_saved_refuses_names_that_are_not_plain(cache, name):
    cache, fetched = cache
    with pytest.raises(ValueError):
        api.saved("https://example.test/a", name)
    assert fetched == [] and not (cache.parent / "x").exists()


def test_saved_refuses_a_linked_cache_entry(cache, tmp_path):
    cache, fetched = cache
    outside = tmp_path / "outside.bin"
    outside.write_bytes(b"keep")
    (cache / "blocks").mkdir()
    (cache / "blocks" / "a-1.bin").symlink_to(outside)
    with pytest.raises(ValueError):
        api.saved("https://example.test/a", "blocks/a-1.bin")
    (cache / "b-1.bin").symlink_to(cache / "c-1.bin")   # a link inside the cache is refused too
    with pytest.raises(ValueError):
        api.saved("https://example.test/a", "b-1.bin")
    assert outside.read_bytes() == b"keep" and fetched == []


def test_saved_refuses_a_linked_cache_folder(cache, tmp_path):
    cache, fetched = cache
    (tmp_path / "elsewhere").mkdir()
    (cache / "blocks").symlink_to(tmp_path / "elsewhere")
    with pytest.raises(ValueError):
        api.saved("https://example.test/a", "blocks/a-1.bin")
    assert list((tmp_path / "elsewhere").iterdir()) == []


@pytest.mark.parametrize("block_id, points", [("../x", 1), ("/tmp/x", 1), ("ok", "../x"), ("ok", "/tmp/x"), ("ok", -1), ("ok", 1.5), ("ok", True)])
def test_open_street_refuses_odd_names_from_the_site(cache, monkeypatch, block_id, points):
    cache, fetched = cache
    block = {"id": block_id, "info": "https://example.test/info", "data": "https://example.test/data"}
    monkeypatch.setattr(street, "place", lambda at: (block, 0.0, 0.0))
    monkeypatch.setattr(street, "get", lambda url, **kw: Answer(data={"points": points, "stride": 11}))
    with pytest.raises(ValueError):
        street.open_street("anything")
    assert fetched == [] and list(cache.iterdir()) == []


def test_open_street_reads_a_plain_block(cache, monkeypatch):
    cache, fetched = cache
    block = {"id": "elm-street", "info": "https://example.test/info", "data": "https://example.test/data"}
    info = {"id": "elm-street", "points": 2, "stride": 11, "source": "Test"}
    monkeypatch.setattr(street, "place", lambda at: (block, 0.0, 0.0))
    monkeypatch.setattr(street, "get", lambda url, **kw: Answer(data=info))
    monkeypatch.setattr(api, "get", lambda url, **kw: Answer(bytes(range(22))))
    s = street.open_street("elm-street")
    assert len(s) == 2 and (cache / "blocks" / "elm-street-2.bin").is_file()


def test_write_new_replaces_a_link_without_writing_through_it(tmp_path):
    outside = tmp_path / "outside.bin"
    outside.write_bytes(b"keep")
    (tmp_path / "a.bin").symlink_to(outside)
    api.write_new(tmp_path / "a.bin", [b"da", b"ta"])
    assert not (tmp_path / "a.bin").is_symlink() and (tmp_path / "a.bin").read_bytes() == b"data"
    assert outside.read_bytes() == b"keep" and sorted(p.name for p in tmp_path.iterdir()) == ["a.bin", "outside.bin"]
