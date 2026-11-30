import argparse
import base64
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import tarfile
from tempfile import TemporaryDirectory
from urllib.error import HTTPError
from urllib.request import Request, urlopen


SOURCE_NAME = "react-statelane"
PACKAGE_NAME = "@deepraj-dev/react-statelane"
SOURCE_REGISTRY = "https://registry.npmjs.org"
TARGET_REGISTRY = "https://npm.pkg.github.com"
TARGET_METADATA = TARGET_REGISTRY + "/@deepraj-dev%2freact-statelane"
REPOSITORY_URL = "git+https://github.com/Deepraj-dev/react-statelane.git"


def download(url, token=None):
    headers = {"User-Agent": "React-Statelane-Package-Publisher"}
    if token:
        headers["Authorization"] = "Bearer " + token
    with urlopen(Request(url, headers=headers), timeout=30) as response:
        return response.read()


def target_metadata(token):
    try:
        return json.loads(download(TARGET_METADATA, token))
    except HTTPError as error:
        if error.code != 404:
            raise
        return {}


def prepare_package(version, record, destination):
    url = SOURCE_REGISTRY + f"/{SOURCE_NAME}/-/{SOURCE_NAME}-{version}.tgz"
    if record["dist"]["tarball"] != url:
        raise ValueError(f"Unexpected npm tarball URL for {version}")
    source = download(url)
    integrity = "sha512-" + base64.b64encode(hashlib.sha512(source).digest()).decode()
    if record["dist"]["integrity"] != integrity:
        raise ValueError(f"Invalid npm tarball integrity for {version}")

    with tarfile.open(fileobj=io.BytesIO(source), mode="r:gz") as original:
        with tarfile.open(destination, mode="w:gz") as mirror:
            manifest_found = False
            for member in original:
                path = PurePosixPath(member.name)
                if not member.isfile() or path.parts[0] != "package" or ".." in path.parts:
                    raise ValueError(f"Unexpected package entry: {member.name}")
                contents = original.extractfile(member).read()
                if member.name == "package/package.json":
                    manifest = json.loads(contents)
                    if manifest["version"] != version or manifest["name"] != SOURCE_NAME:
                        raise ValueError(f"Unexpected npm package manifest for {version}")
                    manifest["name"] = PACKAGE_NAME
                    manifest["repository"] = {"type": "git", "url": REPOSITORY_URL}
                    manifest["publishConfig"] = {"registry": TARGET_REGISTRY, "access": "public"}
                    contents = (json.dumps(manifest, indent=2) + "\n").encode()
                    member.size = len(contents)
                    manifest_found = True
                mirror.addfile(member, io.BytesIO(contents))
            if not manifest_found:
                raise ValueError(f"Missing npm package manifest for {version}")


def run_npm(*arguments):
    subprocess.run(["npm", *arguments, "--registry", TARGET_REGISTRY], check=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true", help="Verify and prepare tarballs without publishing.")
    options = parser.parse_args()
    source = json.loads(download(SOURCE_REGISTRY + "/" + SOURCE_NAME))
    versions = sorted(
        (version for version in source["versions"] if re.fullmatch(r"\d+\.\d+\.\d+", version)),
        key=lambda version: tuple(map(int, version.split("."))),
    )
    latest = source["dist-tags"]["latest"]
    if latest not in versions:
        raise ValueError("The npm latest tag does not point to a stable version")

    token = None if options.dry_run else os.environ["NODE_AUTH_TOKEN"]
    existing = target_metadata(token).get("versions", {}) if token else {}
    with TemporaryDirectory() as directory:
        for version in versions:
            if version in existing:
                print(f"{PACKAGE_NAME}@{version} is already published", flush=True)
                continue
            tarball = Path(directory) / f"react-statelane-{version}.tgz"
            prepare_package(version, source["versions"][version], tarball)
            if options.dry_run:
                print(f"Verified and prepared {PACKAGE_NAME}@{version}", flush=True)
            else:
                run_npm("publish", str(tarball), "--access", "public", "--ignore-scripts")

    if token and target_metadata(token).get("dist-tags", {}).get("latest") != latest:
        run_npm("dist-tag", "add", f"{PACKAGE_NAME}@{latest}", "latest")


if __name__ == "__main__":
    main()
