#!/usr/bin/env python3
# greenline robot v11
"""Publish updated data.js / index.html to GitHub via the Contents API.

Why not `git commit && git push`? The self-hosted runner PC has no
`git` on its PATH (verified 2026-12-10: the commit step failed with
"git is not recognized"), and asking the owner to install Git just for
this is unnecessary -- the workflow's own GITHUB_TOKEN (with
contents: write) can update the two files through the API.

Only files whose content actually changed are updated, each with the
commit message "Update bus timings from official e-Transit data".
GitHub Pages then republishes the site from main as usual.
"""
import base64
import json
import os
import sys
import urllib.error
import urllib.request

FILES = ["data.js", "index.html"]
MESSAGE = "Update bus timings from official e-Transit data"
BRANCH = "main"


def _api(method, path, token, body=None):
    req = urllib.request.Request(
        "https://api.github.com" + path,
        data=json.dumps(body).encode() if body is not None else None,
        method=method,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "greenline-timings-robot",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return json.loads(resp.read().decode("utf-8", "replace"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", "replace")[:500]
        raise RuntimeError(f"GitHub API {method} {path} -> HTTP {exc.code}: {detail}") from exc


def publish_file(repo, path, token):
    with open(path, "rb") as fh:
        local = fh.read()
    current = _api("GET", f"/repos/{repo}/contents/{path}?ref={BRANCH}", token)
    remote = base64.b64decode(current.get("content", ""))
    if remote == local:
        print(f"{path}: no change")
        return False
    result = _api("PUT", f"/repos/{repo}/contents/{path}", token, {
        "message": MESSAGE,
        "content": base64.b64encode(local).decode(),
        "sha": current["sha"],
        "branch": BRANCH,
    })
    commit = (result.get("commit") or {}).get("sha", "")[:7]
    print(f"{path}: updated (commit {commit})")
    return True


def main():
    token = os.environ.get("GITHUB_TOKEN", "").strip()
    repo = os.environ.get("GITHUB_REPOSITORY", "").strip()
    if not token or not repo:
        print("GITHUB_TOKEN / GITHUB_REPOSITORY not set -- cannot publish", file=sys.stderr)
        return 1
    changed = [publish_file(repo, path, token) for path in FILES]
    if any(changed):
        print("Updated timings published.")
    else:
        print("No changes -- site already up to date.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
