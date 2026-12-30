import { afterEach, expect, test, vi } from 'vitest';
import { cleanTitle, fetchText, parseFeed, webLink } from '../server/feeds.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

const rss = (items: string) => `<?xml version="1.0"?>\n<rss version="2.0" xmlns:arxiv="http://arxiv.org/schemas/atom"><channel><title>x</title>${items}</channel></rss>`;

test('reads RSS', () => {
  const xml = rss(
    '<item><title><![CDATA[Fast & small]]></title><link>https://a.example/1</link><pubDate>Tue, 29 Dec 2026 06:27:20 GMT</pubDate><arxiv:announce_type>new</arxiv:announce_type></item>',
  );
  expect(parseFeed(xml)).toEqual([
    { title: 'Fast & small', url: 'https://a.example/1', publishedAt: new Date('2026-12-29T06:27:20Z'), announceType: 'new', description: null },
  ]);
});

test('reads Atom, choosing the page and the first published date', () => {
  const xml = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title type="html">&lt;b&gt;v1&lt;/b&gt; &amp;amp; more</title>
    <link rel="self" href="https://a.example/feed"/><link href="https://a.example/v1"/>
    <updated>2026-12-29T10:00:00Z</updated><published>2026-12-28T10:00:00Z</published></entry></feed>`;
  expect(parseFeed(xml)).toEqual([{ title: 'v1 & more', url: 'https://a.example/v1', publishedAt: new Date('2026-12-28T10:00:00Z'), announceType: null, description: null }]);
});

test('leaves out entries with an unsafe link or no title, and survives a bad date', () => {
  const xml = rss(`<item><title>bad</title><link>javascript:alert(1)</link></item><item><link>https://a.example/2</link></item>
    <item><title>ok</title><link>https://a.example/3</link><pubDate>soon</pubDate></item>`);
  expect(parseFeed(xml)).toEqual([{ title: 'ok', url: 'https://a.example/3', publishedAt: null, announceType: null, description: null }]);
});

test('refuses anything that is not a feed', () => {
  for (const text of ['', '<html><body>Sign in</body></html>', 'not xml', '{"a":1}']) expect(() => parseFeed(text)).toThrow('not a feed');
});

test('entity tricks are not expanded', () => {
  const xml = `<!DOCTYPE rss [<!ENTITY a SYSTEM "file:///etc/passwd">]><rss><channel><item><title>x &a; y</title><link>https://a.example/4</link></item></channel></rss>`;
  expect(parseFeed(xml)[0]?.title).toBe('x &a; y');
});

test('titles are one line without invisible characters', () => {
  expect(cleanTitle(' a\n  b\u202Ec\u0000 &#39;d&#39; ')).toBe("a bc 'd'");
  expect(cleanTitle('x'.repeat(400))).toHaveLength(300);
});

test('only plain web links are allowed', () => {
  expect(webLink(' https://a.example/x ')).toBe('https://a.example/x');
  for (const text of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', '/relative', 'https://user:pw@a.example/']) expect(webLink(text)).toBeNull();
});

test('downloads refuse errors, redirects and huge answers', async () => {
  const answer = (response: Response) => {
    vi.stubGlobal('fetch', () => Promise.resolve(response));
    return fetchText('https://a.example/');
  };
  await expect(answer(new Response('hi'))).resolves.toBe('hi');
  await expect(answer(new Response('', { status: 503 }))).rejects.toThrow('error 503');
  await expect(answer(new Response(null, { status: 301, headers: { location: 'http://127.0.0.1/' } }))).rejects.toThrow('moved');
  await expect(answer(new Response(new Uint8Array(5_000_001)))).rejects.toThrow('too much');
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('fetch failed')));
  await expect(fetchText('https://a.example/')).rejects.toThrow('Could not be reached');
});

test('a description becomes one line of plain text, wherever the feed keeps it', () => {
  const rss = (body: string) => `<rss><channel><item><title>x</title><link>https://a.example/1</link>${body}</item></channel></rss>`;
  const atom = '<feed><entry><title>x</title><link href="https://a.example/1"/><summary type="html">Short &amp;amp; sweet</summary></entry></feed>';
  expect(parseFeed(rss('<description><![CDATA[<p>One.</p>\n<p>Two &amp; three.</p>]]></description>'))[0]?.description).toBe('One. Two & three.');
  expect(parseFeed(rss('<description>  </description>'))[0]?.description).toBeNull();
  expect(parseFeed(atom)[0]?.description).toBe('Short & sweet');
  expect([...(parseFeed(rss(`<description>${'a'.repeat(900)}</description>`))[0]?.description ?? '')]).toHaveLength(300);
});
