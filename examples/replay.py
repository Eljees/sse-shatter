"""Replay the synthetic delta fixture at split:52. No SSE parsing required."""

import base64
import codecs
import json
import sys


def replay(record):
    encoded = record["chunks"]
    if record["case"] != "split:52" or not isinstance(encoded, list) or len(encoded) != 2:
        raise ValueError
    chunks = [base64.b64decode(item, validate=True) for item in encoded]
    # Verify the actual boundary, even if the case label was copied by hand.
    first, last = chunks
    if len(first) != 52 or not first.endswith(b"a\xc3") or not last.startswith(b"\xa7\xc3\xa3o"):
        raise ValueError

    # The two bytes of ç straddle the cut. A fresh decoder loses both halves.
    separate = [chunk.decode("utf-8", errors="replace") for chunk in chunks]
    if not (separate[0].endswith("\ufffd") and separate[1].startswith("\ufffd")):
        raise ValueError

    # Keep the decoder alive across reads. Only signal EOF after the last read.
    decoder = codecs.getincrementaldecoder("utf-8")()
    parts = [decoder.decode(chunk) for chunk in chunks]
    parts.append(decoder.decode(b"", final=True))
    restored = "".join(parts)
    if "ação" not in restored or "\ufffd" in restored:
        raise ValueError


if __name__ == "__main__":
    try:
        replay(json.load(sys.stdin))
    except (ValueError, TypeError, KeyError):
        sys.exit("Expected the synthetic delta fixture with --case split:52")
    print("Independent decoding: two replacement characters")
    print("Incremental decoding: OK")
