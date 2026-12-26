"""Rebuild the Cancel All Photos film from the offline prototype on macOS."""
import argparse
import os
import subprocess
import sys
import tempfile
from pathlib import Path

film = Path(__file__).resolve().parent
project = film.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--theme", choices=("dark", "light"), default="dark")
parser.add_argument("output", nargs="?", type=Path)
args = parser.parse_args()
os.environ["CANCEL_THEME"] = args.theme
default_name = "Cancel-All-Photos-Light.mp4" if args.theme == "light" else "Cancel-All-Photos.mp4"
out = args.output.resolve() if args.output else project / default_name
if out.exists():
    sys.exit(f"Choose a new output file. {out} already exists.")
out.parent.mkdir(parents=True, exist_ok=True)

def run(*args):
    subprocess.run(args, cwd=film, check=True)

with tempfile.TemporaryDirectory(prefix="CancelAll-") as work:
    cache = Path(work)
    run("node", project / "Tools/build.cjs")
    run("node", "frames.cjs", cache)
    run("bash", "build.sh")
    run("./Stage", cache, "1920", out, "60")
    run("swiftc", "-suppress-warnings", "-O", "Verify.swift", "-o", cache / "verify")
    run(cache / "verify", out)
