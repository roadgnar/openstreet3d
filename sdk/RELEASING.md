# Releasing the Python package

The package in this folder goes to [PyPI](https://pypi.org/project/openstreet3d/) as `openstreet3d`, so people can run `pip install openstreet3d`. The workflow [`.github/workflows/publish-python.yml`](../.github/workflows/publish-python.yml) builds it, tests the built wheel and sends it. PyPI trusts that workflow directly (trusted publishing), so there is no password or token to store.

## Once: tell PyPI and GitHub about the workflow

A maintainer with a PyPI account does this once, before the first release.

1. **PyPI.** Sign in to pypi.org and open **Your account → Publishing → Add a new pending publisher → GitHub**. Fill in:
   - PyPI project name: `openstreet3d`
   - Owner: `roadgnar`
   - Repository name: `openstreet3d`
   - Workflow name: `publish-python.yml`
   - Environment name: `pypi`

   The first upload creates the project, and the pending publisher becomes a normal one.
2. **TestPyPI** (optional, for practice runs). Do the same on test.pypi.org, with environment name `testpypi`.
3. **GitHub.** In the repository, open **Settings → Environments** and make an environment called `pypi`, and one called `testpypi` if you did step 2. For `pypi`, limit deployments to tags matching `sdk-v*`, and add required reviewers if you want a second person to approve each release.

Until these are done, the publish step fails and nothing is uploaded.

## Each release

1. Change `__version__` in [`src/openstreet3d/__init__.py`](src/openstreet3d/__init__.py). It is the only place the version lives; `pyproject.toml` reads it from there.
2. Check it builds and passes on your machine:

   ```sh
   cd sdk
   python -m pip install build twine
   python -m build
   python -m twine check --strict dist/*
   ```

3. Merge the change into `main`.
4. *(Optional)* Try it on TestPyPI: **Actions → Publish Python package → Run workflow**. A hand run only ever goes to TestPyPI; only a pushed tag goes to PyPI. Then `pip install -i https://test.pypi.org/simple/ --extra-index-url https://pypi.org/simple/ openstreet3d`.
5. Tag `main` and push the tag. The tag must be `sdk-v` plus the version, or the workflow stops:

   ```sh
   git tag sdk-v0.1.0
   git push origin sdk-v0.1.0
   ```

6. Watch the run under **Actions**. When it is green, `pip install openstreet3d` gets the new version.

PyPI never lets you upload the same version twice, even after deleting it. If a release goes wrong, fix it and release the next version.
