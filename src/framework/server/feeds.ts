import { parseXml, XmlElement } from '@rgrove/parse-xml';

// Everything here comes from other websites, so nothing in it is trusted.

const TIMEOUT = 20_000;
const MAX_BYTES = 5_000_000;
const MAX_TITLE = 300;

/** The message is short and safe to show on the page. */
export class FeedError extends Error {}

export type Entry = { title: string; url: string; publishedAt: Date | null; announceType: string | null; description: string | null };

/** Downloads text. Refuses redirects, so a listed address can't lead somewhere that isn't listed. */
export async function fetchText(url: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT),
      headers: { 'user-agent': 'news-reader/1.0' },
    });
  } catch {
    throw new FeedError('Could not be reached');
  }
  if (response.status >= 300 && response.status < 400) throw new FeedError('Has moved to another address');
  if (!response.ok) throw new FeedError(`Answered with error ${response.status}`);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for await (const chunk of response.body ?? []) {
      size += chunk.length;
      if (size > MAX_BYTES) break;
      chunks.push(chunk);
    }
  } catch {
    throw new FeedError('Stopped answering');
  }
  if (size > MAX_BYTES) throw new FeedError('Sent too much data');
  return Buffer.concat(chunks).toString('utf8');
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(text: string): string {
  return text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]+));/gi, (whole, decimal?: string, hex?: string, name?: string) => {
    if (name !== undefined) return NAMED[name.toLowerCase()] ?? whole;
    const code = decimal === undefined ? parseInt(hex ?? '', 16) : Number(decimal);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

/** One line of plain text, without control or invisible formatting characters. */
export function cleanTitle(text: string, isHtml = false): string {
  const plain = isHtml ? decode(text.replace(/<[^>]*>/g, '')) : decode(text);
  const line = plain.replace(/\s+/g, ' ').replace(/[\p{Cc}\p{Cf}\p{Cs}]/gu, '').trim();
  const letters = [...line];
  return letters.length > MAX_TITLE ? `${letters.slice(0, MAX_TITLE - 1).join('')}…` : line;
}

/** Only web links. Anything else, such as javascript:, becomes null. */
export function webLink(text: string): string | null {
  if (!URL.canParse(text.trim())) return null;
  const url = new URL(text.trim());
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username !== '' || url.password !== '' || url.href.length > 2000) return null;
  return url.href;
}

const elements = (parent: XmlElement, name: string) =>
  parent.children.filter((child): child is XmlElement => child instanceof XmlElement && child.name === name);

const textOf = (parent: XmlElement, ...names: string[]) => {
  for (const name of names) {
    const text = elements(parent, name)[0]?.text.trim();
    if (text !== undefined && text !== '') return text;
  }
  return null;
};

function linkOf(item: XmlElement): string {
  const links = elements(item, 'link');
  const atom = links.find(({ attributes }) => attributes['href'] !== undefined && (attributes['rel'] ?? 'alternate') === 'alternate');
  return atom?.attributes['href'] ?? textOf(item, 'link') ?? '';
}

/** Reads RSS and Atom. Entries without a title or a web link are left out. */
export function parseFeed(xml: string): Entry[] {
  let root: XmlElement | null;
  try {
    root = parseXml(xml.trim(), { ignoreUndefinedEntities: true }).root;
  } catch {
    throw new FeedError('Sent something that is not a feed');
  }
  const channel = root?.name === 'rss' ? elements(root, 'channel')[0] : root?.name === 'feed' ? root : undefined;
  if (!channel) throw new FeedError('Sent something that is not a feed');

  return [...elements(channel, 'item'), ...elements(channel, 'entry')].flatMap((item) => {
    const html = elements(item, 'title')[0]?.attributes['type'] === 'html';
    const title = cleanTitle(textOf(item, 'title') ?? '', html);
    const url = webLink(linkOf(item));
    if (title === '' || url === null) return [];
    const date = new Date(textOf(item, 'pubDate', 'published', 'updated', 'dc:date') ?? '');
    return [{ title, url, publishedAt: Number.isNaN(date.getTime()) ? null : date, announceType: textOf(item, 'arxiv:announce_type'), description: cleanTitle(textOf(item, 'description', 'summary', 'content') ?? '', true) || null }];
  });
}
