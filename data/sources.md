# JLPT Vocabulary Data Sources

The app's expanded vocabulary deck is built from public study/dictionary data, not from an official JLPT vocabulary specification. The JLPT organizers do not publish a current official vocabulary list for N5-N1.

Sources used:

- Jisho public search API: https://jisho.org/api/v1/search/words
- Jisho entries are attributed to JMdict/JMnedict where indicated by the API.
- JMdict project background and license information: https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project
- Official JLPT level summary/caveat context: https://www.jlpt.jp/e/about/levelsummary.html

Generated fields:

- `term`: first Japanese headword from the API, falling back to reading.
- `reading`: first reading.
- `romaji`: generated locally from kana reading.
- `vi`: falls back to English gloss because the public source is English.
- `en`: first few English definitions.
- `example`: generated locally as a short study prompt.
