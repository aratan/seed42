#!/usr/bin/env python3
"""Synchronize the public SC256 YouTube Atom feed into a static JSON file."""

from __future__ import annotations

import json
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

CHANNEL_ID = "UCIehR0_0f5zzffcz93CmuXw"
FEED_URL = f"https://www.youtube.com/feeds/videos.xml?channel_id={CHANNEL_ID}"
OUTPUT = Path("videos.json")
ATOM = "{http://www.w3.org/2005/Atom}"
YT = "{http://www.youtube.com/xml/schemas/2015}"
VIDEO_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")


def parse_feed(xml_data: bytes) -> list[dict[str, str]]:
    """Return up to six validated public uploads from an Atom feed."""
    root = ET.fromstring(xml_data)
    videos = []
    for entry in root.findall(f"{ATOM}entry"):
        video_id = (entry.findtext(f"{YT}videoId") or "").strip()
        title = (entry.findtext(f"{ATOM}title") or "").strip()
        published = (entry.findtext(f"{ATOM}published") or "").strip()
        if not VIDEO_ID.fullmatch(video_id) or not title or not published:
            continue
        videos.append(
            {
                "videoId": video_id,
                "title": title,
                "published": published,
                "url": f"https://www.youtube.com/watch?v={video_id}",
            }
        )
        if len(videos) == 6:
            break
    return videos


def main() -> int:
    request = urllib.request.Request(
        FEED_URL,
        headers={"User-Agent": "SC256-YouTube-Feed-Sync/1.0", "Accept": "application/atom+xml, application/xml"},
    )
    try:
        with urllib.request.urlopen(request, timeout=25) as response:
            if response.status != 200:
                raise RuntimeError(f"YouTube returned HTTP {response.status}")
            feed_data = response.read()
    except Exception as exc:
        print(f"Feed sync failed; preserving existing videos.json: {exc}", file=sys.stderr)
        return 1

    try:
        videos = parse_feed(feed_data)
    except ET.ParseError as exc:
        print(f"YouTube returned invalid Atom XML; preserving existing videos.json: {exc}", file=sys.stderr)
        return 1

    if not videos:
        print("The official feed contained no valid entries; preserving existing videos.json.", file=sys.stderr)
        return 1

    payload = {
        "channelId": CHANNEL_ID,
        "source": FEED_URL,
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "videos": videos,
    }
    OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + chr(10), encoding="utf-8")
    print(f"Updated {OUTPUT} with {len(videos)} official channel uploads.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
