"""Runs without the internet: names read from downloaded scan data stay plain names inside the cache folder."""

import pytest

from openstreet3d.photos import download
from openstreet3d.photos.viewer import viewer_dir

ODD = ["../x", "/tmp/x", "a/b", "a\x00b", "", ".x", "..", "a\\b"]


@pytest.fixture()
def cache(tmp_path, monkeypatch):
    root = tmp_path / "cache"
    root.mkdir()
    monkeypatch.setenv("OPENSTREET3D_CACHE", str(root))
    fetched = []

    def fake_download(url, destination, **kw):
        fetched.append(url)
        destination.write_bytes(b"data")
        return destination

    monkeypatch.setattr(download, "download_to", fake_download)
    return root, fetched


SOURCE = download.SceneSource(name="somerville", base_url="https://example.test/scan")


def test_viewer_dir_takes_a_real_frame_id(cache):
    root, _ = cache
    assert viewer_dir("GX010763_MP4_1763411255426418_front_3000") == root.resolve() / "viewer" / "GX010763_MP4_1763411255426418_front_3000"


@pytest.mark.parametrize("frame_id", ODD + [None, 3])
def test_viewer_dir_refuses_frame_ids_that_are_not_plain(cache, frame_id):
    with pytest.raises(ValueError):
        viewer_dir(frame_id)


def test_viewer_dir_refuses_links(cache, tmp_path):
    root, _ = cache
    (tmp_path / "elsewhere").mkdir()
    (root / "viewer").symlink_to(tmp_path / "elsewhere")
    with pytest.raises(ValueError):
        viewer_dir("frame-1")
    (root / "viewer").unlink()
    (root / "viewer").mkdir()
    (root / "viewer" / "frame-1").symlink_to(root / "viewer" / "frame-2")   # a link inside the cache is refused too
    with pytest.raises(ValueError):
        viewer_dir("frame-1")


def test_ensure_artifact_downloads_once(cache):
    root, fetched = cache
    path = download.ensure_artifact(SOURCE, "parquet/layers/aboveGroundAssets.parquet")
    assert path == root.resolve() / "scenes" / "somerville" / "parquet" / "layers" / "aboveGroundAssets.parquet"
    assert not path.is_symlink() and path.read_bytes() == b"data"
    assert download.ensure_artifact(SOURCE, "parquet/layers/aboveGroundAssets.parquet") == path
    assert fetched == ["https://example.test/scan/parquet/layers/aboveGroundAssets.parquet"]


@pytest.mark.parametrize("relative", ["../x", "/tmp/x", "parquet/../../x", "parquet//x", "parquet/a\x00b", "parquet/.x", ""])
def test_ensure_artifact_refuses_paths_that_are_not_plain(cache, relative):
    root, fetched = cache
    with pytest.raises(ValueError):
        download.ensure_artifact(SOURCE, relative)
    assert fetched == [] and not (root.parent / "x").exists()


def test_ensure_artifact_refuses_an_odd_scene_name(cache):
    with pytest.raises(ValueError):
        download.ensure_artifact(download.SceneSource(name="../x", base_url="https://example.test"), "parquet/frames.parquet")


def test_ensure_artifact_refuses_a_linked_folder(cache, tmp_path):
    root, fetched = cache
    (tmp_path / "elsewhere").mkdir()
    (root / "scenes" / "somerville").mkdir(parents=True)
    (root / "scenes" / "somerville" / "parquet").symlink_to(tmp_path / "elsewhere")
    with pytest.raises(ValueError):
        download.ensure_artifact(SOURCE, "parquet/frames.parquet")
    assert fetched == [] and list((tmp_path / "elsewhere").iterdir()) == []


def test_ensure_artifact_replaces_a_link_without_writing_through_it(cache, tmp_path):
    root, fetched = cache
    outside = tmp_path / "outside.parquet"
    outside.write_bytes(b"keep")
    folder = root / "scenes" / "somerville" / "parquet"
    folder.mkdir(parents=True)
    (folder / "frames.parquet").symlink_to(outside)
    path = download.ensure_artifact(SOURCE, "parquet/frames.parquet")
    assert not path.is_symlink() and path.read_bytes() == b"data"
    assert outside.read_bytes() == b"keep" and len(fetched) == 1


def test_ensure_artifact_keeps_a_file_an_older_version_linked(cache):
    root, fetched = cache
    old = root / "downloads" / "abc_frames.parquet"
    old.parent.mkdir()
    old.write_bytes(b"old")
    folder = root / "scenes" / "somerville" / "parquet"
    folder.mkdir(parents=True)
    (folder / "frames.parquet").symlink_to(old)
    path = download.ensure_artifact(SOURCE, "parquet/frames.parquet")
    assert not path.is_symlink() and path.read_bytes() == b"old" and fetched == [] and not old.exists()


def test_cached_download_refuses_a_linked_entry(cache, tmp_path, monkeypatch):
    from openstreet3d.photos import cache as photo_cache

    outside = tmp_path / "outside.jpg"
    outside.write_bytes(b"keep")
    entry = photo_cache.cached_path("https://example.test/a.jpg")
    entry.parent.mkdir(parents=True)
    entry.symlink_to(outside)
    monkeypatch.setattr(photo_cache.requests, "get", lambda *a, **kw: pytest.fail("should not download"))
    with pytest.raises(ValueError):
        photo_cache.cached_download("https://example.test/a.jpg")


def test_cached_download_refuses_a_linked_downloads_folder(cache, tmp_path, monkeypatch):
    from openstreet3d.photos import cache as photo_cache

    root, _ = cache
    (tmp_path / "elsewhere").mkdir()
    (root / "downloads").symlink_to(tmp_path / "elsewhere")
    monkeypatch.setattr(photo_cache.requests, "get", lambda *a, **kw: pytest.fail("should not download"))
    with pytest.raises(ValueError):
        photo_cache.cached_download("https://example.test/a.jpg")
    assert list((tmp_path / "elsewhere").iterdir()) == []
