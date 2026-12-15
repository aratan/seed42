import unittest

from tools.update_youtube_feed import parse_feed


class YouTubeFeedParserTests(unittest.TestCase):
    def test_extracts_valid_videos_and_constructs_safe_urls(self):
        xml = """<?xml version="1.0" encoding="UTF-8"?>
        <feed xmlns="http://www.w3.org/2005/Atom"
              xmlns:yt="http://www.youtube.com/xml/schemas/2015">
          <entry>
            <yt:videoId>abcdefghijk</yt:videoId>
            <title>Prueba &amp; análisis</title>
            <published>2026-12-15T08:00:00+00:00</published>
          </entry>
          <entry>
            <yt:videoId>invalid</yt:videoId>
            <title>Entrada inválida</title>
            <published>2026-12-15T07:00:00+00:00</published>
          </entry>
          <entry>
            <yt:videoId>ZYXWVUTSRQ0</yt:videoId>
            <title>Segundo vídeo</title>
            <published>2026-12-14T08:00:00+00:00</published>
          </entry>
        </feed>""".encode("utf-8")
        videos = parse_feed(xml)
        self.assertEqual(len(videos), 2)
        self.assertEqual(videos[0]["videoId"], "abcdefghijk")
        self.assertEqual(videos[0]["title"], "Prueba & análisis")
        self.assertEqual(videos[0]["url"], "https://www.youtube.com/watch?v=abcdefghijk")

    def test_limits_output_to_six_entries(self):
        entries = "".join(
            f"""<entry><yt:videoId>{index:011d}</yt:videoId>
            <title>Video {index}</title><published>2026-12-15T08:00:00+00:00</published></entry>"""
            for index in range(8)
        )
        xml = (
            '<feed xmlns="http://www.w3.org/2005/Atom" '
            'xmlns:yt="http://www.youtube.com/xml/schemas/2015">'
            + entries
            + "</feed>"
        ).encode()
        self.assertEqual(len(parse_feed(xml)), 6)

    def test_invalid_xml_is_rejected(self):
        with self.assertRaises(Exception):
            parse_feed(b"<not-xml>")


if __name__ == "__main__":
    unittest.main()
