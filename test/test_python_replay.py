"""Exercise the optional Python consumer against bytes emitted by the CLI."""

import base64
import json
import subprocess
import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def emit(offset):
    return subprocess.check_output(
        ["node", "bin/cli.js", "emit", "--fixture", "delta", "--case", f"split:{offset}"],
        cwd=ROOT, timeout=10,
    )


def consume(payload):
    return subprocess.run(
        [sys.executable, "-I", "-B", "examples/replay.py"], input=payload,
        cwd=ROOT, capture_output=True, timeout=10,
    )


class PythonReplay(unittest.TestCase):
    def test_readme_output(self):
        result = consume(emit(52))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, b"")
        self.assertEqual(result.stdout.splitlines(), [
            b"Independent decoding: two replacement characters",
            b"Incremental decoding: OK",
        ])

    def assert_rejected(self, payload):
        result = consume(payload)
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stdout, b"")
        self.assertEqual(result.stderr.splitlines(), [
            b"Expected the synthetic delta fixture with --case split:52"
        ])

    def test_reject_neighbors_and_truncated_utf8(self):
        for offset in (51, 53):
            self.assert_rejected(emit(offset))
        record = json.loads(emit(52))
        tail = base64.b64decode(record["chunks"][1])
        record["chunks"][1] = base64.b64encode(tail + b"\xc3").decode()
        self.assert_rejected(json.dumps(record).encode())

    def test_split_label_alone_cannot_prove_where_the_character_broke(self):
        record = json.loads(emit(52))
        for first, last in [(b"a\xc3", b"\xa7" + "ão".encode()),
                            (b"x" * 51 + b"\xc3", b"\xa7 " + "ação".encode())]:
            record["chunks"] = [base64.b64encode(item).decode() for item in (first, last)]
            self.assert_rejected(json.dumps(record).encode())

    def test_bad_input_never_echoes_payload(self):
        for payload in (b"PRIVATE", b"null", b"{}", b'{"case":"split:52","chunks":["PRIVATE!",""]}'):
            self.assert_rejected(payload)
