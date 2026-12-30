"""Runs without the internet: the page `openstreet3d start` writes checks and escapes what the site sent."""

import pytest

from openstreet3d import api, cli


class Answer:
    def __init__(self, data=None, text=""):
        self.data, self.text = data, text

    def json(self):
        return self.data


def fake_site(monkeypatch, name="Plan road repairs", block_id="davis-square"):
    def get(url, **kw):
        if url.endswith("examples.json"):
            return Answer(data=[{"id": "road-repairs", "name": name, "any": True}])
        return Answer(text="// code")

    monkeypatch.setattr(api, "get", get)
    monkeypatch.setattr(api, "place", lambda at: ({"id": block_id}, 42.0, -71.0))


def test_start_escapes_the_example_name(tmp_path, monkeypatch):
    fake_site(monkeypatch, name='<script>alert("x")</script> & co')
    assert cli.main(["start", "road-repairs", "--to", str(tmp_path / "out"), "--no-open"]) == 0
    page = (tmp_path / "out" / "index.html").read_text()
    assert "<script>alert" not in page
    assert "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; co" in page


@pytest.mark.parametrize("block_id", ['x" onload="y', "../x", "<b>", "a/b", "a\x00b"])
def test_start_refuses_a_block_id_that_is_not_plain(tmp_path, monkeypatch, block_id):
    fake_site(monkeypatch, block_id=block_id)
    assert cli.main(["start", "road-repairs", "--to", str(tmp_path / "out"), "--no-open"]) == 1
    assert not (tmp_path / "out").exists()


@pytest.mark.parametrize("example", ["../x", "/tmp/x", "a/b", "a\x00b"])
def test_start_refuses_an_example_name_that_is_not_plain(tmp_path, monkeypatch, example):
    fake_site(monkeypatch)
    assert cli.main(["start", example, "--to", str(tmp_path / "out"), "--no-open"]) == 1
    assert not (tmp_path / "out").exists()
