import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  ChannelPayload,
  ChannelProfile,
  ChannelReaction,
  NewsPost,
  OrderResponse,
  OrderSubmission,
  ProductCategory,
  ProductItem,
} from './src/types/store.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const CHANNEL_USERNAME = 'muham7827';
const CHANNEL_BASE_URL = `https://t.me/s/${CHANNEL_USERNAME}`;
const SYNC_INTERVAL_MS = 30_000;

const ALLOWED_IMAGE_HOSTS = /^(cdn\d*\.telesco\.pe|t\.me|telegram\.org|[a-z0-9-]+\.telegram\.org)$/i;

interface CachedImage {
  buffer: Buffer;
  contentType: string;
  cachedAt: number;
}

const imageCache = new Map<string, CachedImage>();
const MAX_IMAGE_CACHE = 80;

let currentPayload: ChannelPayload | null = null;
let lastDigest = '';
let syncInFlight: Promise<ChannelPayload> | null = null;
const sseClients = new Set<Response>();

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function stripEmojiNoise(str: string): string {
  return str
    .replace(
      /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{1F900}-\u{1F9FF}\u{200D}\u{20E3}]/gu,
      ''
    )
    .replace(/[❗‼️✅✔️🔥💥✨❄️🤍❤️💖🫶👇🛍️📦💌📏🎨💰🇨🇳🏷️📸🔖😱🥳♥️👍]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toProxiedImageUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    if (u.protocol === 'https:' && ALLOWED_IMAGE_HOSTS.test(u.hostname)) {
      return `/api/tg-image?u=${encodeURIComponent(rawUrl)}`;
    }
  } catch {
    // ignore malformed URL
  }
  return rawUrl;
}

function parsePrices(text: string): {
  priceRub: number | null;
  wholesalePriceRub: number | null;
  wholesaleMinQty: number;
  wholesaleNote: string | null;
} {
  const normalized = text.replace(/\u00A0/g, ' ');
  let priceRub: number | null = null;
  let wholesalePriceRub: number | null = null;
  let wholesaleMinQty = 3;
  let wholesaleNote: string | null = null;

  // Pattern for explicit wholesale: "опт:5*2500", "оптом 1200р уп 3шт", "от 2 лт по 1300₽", "цена опт:1800руб"
  const wholesalePatterns = [
    /опт(?:ом)?\s*[:\-—]?\s*(\d+)\s*[*×xх]\s*(\d{3,6})/i,
    /опт(?:ом)?\s*[:\-—]?\s*(\d{3,6})\s*(?:₽|руб|р)?(?:\s*\(?\s*(?:уп(?:ак)?\.?|от)\s*(\d+)\s*(?:шт|лт))?/i,
    /от\s*(\d+)\s*(?:шт|лт|уп)\s*(?:по\s*)?(\d{3,6})\s*(?:₽|руб|р)?/i,
    /упаковк[аи]\s*[:\-—]?\s*(\d{3,6})\s*(?:₽|руб|р)?/i,
  ];

  for (let i = 0; i < wholesalePatterns.length; i++) {
    const m = normalized.match(wholesalePatterns[i]);
    if (m) {
      if (i === 0) {
        wholesaleMinQty = Math.max(2, Number(m[1]));
        wholesalePriceRub = Number(m[2]);
        wholesaleNote = `от ${wholesaleMinQty} шт`;
      } else if (i === 1) {
        wholesalePriceRub = Number(m[1]);
        if (m[2]) wholesaleMinQty = Math.max(2, Number(m[2]));
        wholesaleNote = `от ${wholesaleMinQty} шт`;
      } else if (i === 2) {
        wholesaleMinQty = Math.max(2, Number(m[1]));
        wholesalePriceRub = Number(m[2]);
        wholesaleNote = `от ${wholesaleMinQty} шт`;
      } else if (i === 3) {
        wholesalePriceRub = Number(m[1]);
        wholesaleNote = `упаковка`;
      }
      break;
    }
  }

  // Pattern for retail price
  const retailPatterns = [
    /(?:цена\s*штучно|цена\s*штуки|цена\s*штук|штучно)\s*[:\-—]?\s*(\d{3,6})\s*(?:₽|руб|р)?/i,
    /(?:стоимость|цена(?:\s*шок)?)\s*[:\-—]?\s*(?:всего\s*)?(\d{3,6})\s*(?:₽|руб|р)?/i,
    /по\s*(\d{3,6})\s*(?:₽|руб|р)(?:\s|$|[.,!])/i,
    /(\d{3,6})\s*(?:₽|руб(?:лей)?)/i,
  ];

  for (const re of retailPatterns) {
    const m = normalized.match(re);
    if (m) {
      const val = Number(m[1]);
      if (val >= 150 && val <= 150000) {
        priceRub = val;
        break;
      }
    }
  }

  // Extract pack size if mentioned separately like "упак. 3шт"
  if (wholesalePriceRub && !wholesaleNote) {
    const packMatch = normalized.match(/(?:уп(?:ак)?\.?|от)\s*(\d+)\s*шт/i);
    if (packMatch) {
      wholesaleMinQty = Math.max(2, Number(packMatch[1]));
      wholesaleNote = `от ${wholesaleMinQty} шт`;
    }
  }

  return { priceRub, wholesalePriceRub, wholesaleMinQty, wholesaleNote };
}

function parseSizes(text: string): string[] {
  const sizes = new Set<string>();
  const sizeLines = text
    .split('\n')
    .filter((l) => /размер|xs|xl|xxl|единый/i.test(l) || /\b(40|42|44|46|48|50|52|54|56)\b/.test(l));
  const target = sizeLines.join(' ') || text;

  if (/единый/i.test(target)) {
    const range = target.match(/(4\d\s*[-–]\s*[45]\d)/);
    return [range ? `Единый (${range[1].replace(/\s+/g, '')})` : 'Единый'];
  }

  const numMatches = target.match(/\b(40|42|44|46|48|50|52|54|56)\b/g);
  if (numMatches) {
    for (const s of numMatches) sizes.add(s);
  }

  const letterMatches = target.match(/\b(XS|S|M|L|XL|2XL|XXL)\b/gi);
  if (letterMatches) {
    for (const s of letterMatches) sizes.add(s.toUpperCase());
  }

  if (sizes.size === 0) {
    return ['44', '46', '48', '50'];
  }
  return Array.from(sizes).slice(0, 8);
}

function inferCategory(text: string): Exclude<ProductCategory, 'Все'> {
  const lower = text.toLowerCase();
  if (/мужск/i.test(lower)) return 'Мужское';
  if (/шуб|экомех|чебурашк|полушуб/i.test(lower)) return 'Шубы и экомех';
  if (/бомбер|замш/i.test(lower)) return 'Бомберы и замша';
  if (/костюм|двойка|вязаный|вязк|флис|бамбук/i.test(lower)) return 'Костюмы';
  if (/джинс|плать|юбк|брюк/i.test(lower)) return 'Платья и джинсы';
  return 'Куртки и пуховики';
}

function toCleanSentenceCase(str: string): string {
  const trimmed = str.trim();
  if (!trimmed) return trimmed;
  const lower = trimmed.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function extractCleanTitle(text: string, category: Exclude<ProductCategory, 'Все'>): string {
  const lower = text.toLowerCase();

  // High-precision boutique title normalization for common channel items
  if (/бамбуковый костюм с гербом/i.test(lower)) return 'Бамбуковый костюм с гербом';
  if (/двухсторонн.*флис/i.test(lower)) return 'Женский костюм двойка (двухсторонний флис)';
  if (/вяза|вязк/i.test(lower) && /костюм/i.test(lower)) return 'Трикотажный костюм мягкой вязки';
  if (/чебурашк/i.test(lower)) return 'Шуба из экомеха «Чебурашка»';
  if (/роскошная шубка из экомеха|шубка из экомеха/i.test(lower)) return 'Укороченная шубка из экомеха';
  if (/замш.*бомбер/i.test(lower)) return 'Замшевый бомбер';
  if (/замш.*куртк/i.test(lower)) return 'Замшевая куртка';
  if (/джинс.*принт/i.test(lower)) return 'Джинсы с дизайнерским принтом';
  if (/плать/i.test(lower) && /299/i.test(lower)) return 'Платье базовое (спеццена)';
  if (/мужск.*куртк/i.test(lower)) return 'Мужская зимняя куртка до -30°C';
  if (/холлофайбер/i.test(lower)) return 'Зимняя куртка на холлофайбере с ремнём';
  if (/куртка бомбер оверсайз/i.test(lower)) return 'Утеплённая куртка-бомбер оверсайз';
  if (/куртка с роскошным мехом/i.test(lower)) return 'Зимняя куртка со съёмным мехом';
  if (/зимняя куртка с капюшоном/i.test(lower)) return 'Зимняя куртка с капюшоном';
  if (/зимняя новинка 2026/i.test(lower) && /куртк/i.test(lower)) {
    return /капюшон/i.test(lower)
      ? 'Зимняя куртка с капюшоном 2026–2027'
      : 'Зимняя куртка коллекции 2026–2027';
  }

  const lines = text
    .split('\n')
    .map((l) => stripEmojiNoise(l))
    .filter((l) => l.length > 3);

  const keywordRegex =
    /(куртк|пуховик|шуб|полушуб|костюм|бомбер|джинс|плать|свитер|пальто|ветровк|модел)/i;
  const ignoredRegex =
    /^(цена|стоимость|размер|длина|арт|для заказа|телеграм|отправка|фабричный|качество|наличии|распродажа|новинка|зимняя новинка|new collection|девочки|успейте|опт)/i;

  for (const line of lines) {
    if (line.length <= 68 && keywordRegex.test(line) && !/^(для заказа|телеграм|отправка)/i.test(line)) {
      let cleaned = line
        .replace(/^(?:распродажа|новинка|тот самый|получили|новый получил|шикарный|роскошная|роскошный|классные|мега стильные|модная и стильная)\s+/i, '')
        .replace(/\s+(?:просто любовь.*|по суперцене.*|успейте.*|для заказа.*)$/i, '')
        .trim();
      if (cleaned.length >= 6) {
        cleaned = toCleanSentenceCase(cleaned);
        if (cleaned.length > 54) cleaned = cleaned.slice(0, 51).trim() + '…';
        return cleaned;
      }
    }
  }

  for (const line of lines) {
    if (!ignoredRegex.test(line) && line.length >= 6) {
      const cleaned = toCleanSentenceCase(line);
      return cleaned.length > 52 ? cleaned.slice(0, 49).trim() + '…' : cleaned;
    }
  }
  return category === 'Куртки и пуховики' ? 'Зимняя куртка коллекции 2026–2027' : `${category} — модель сезона`;
}

function extractDetails(text: string): {
  fabric: string | null;
  origin: string | null;
  lengthCm: string | null;
  sku: string | null;
} {
  const fabricMatch = text.match(
    /(?:ткань|материал|утеплитель)\s*[:\-—]?\s*([^\n.;,]{3,36})/i
  );
  let fabric = fabricMatch ? stripEmojiNoise(fabricMatch[1]) : null;
  if (!fabric) {
    if (/бамбук/i.test(text)) fabric = 'Бамбуковый бархат';
    else if (/холлофайбер/i.test(text)) fabric = 'Холлофайбер (зима)';
    else if (/экомех|искусственного меха/i.test(text)) fabric = 'Премиальный экомех';
    else if (/флис/i.test(text)) fabric = 'Двухсторонний флис';
    else if (/замш/i.test(text)) fabric = 'Мягкая замша';
    else if (/синтепон/i.test(text)) fabric = 'Синтепон';
    else if (/вязк/i.test(text)) fabric = 'Мягкая вязка';
  }

  const origin = /фабричный\s*китай/i.test(text) ? 'Фабричный Китай' : null;
  const lengthMatch = text.match(/длина\s*[:\-—]?\s*(\d{2,3}(?:\s*[-–]\s*\d{2,3})?\s*см)/i);
  const lengthCm = lengthMatch ? lengthMatch[1].replace(/\s+/g, ' ') : null;
  const skuMatch = text.match(/арт(?:\.|икул)?\s*[:\-—]?\s*([A-Za-zА-Яа-я0-9\-]{2,14})/i);
  const sku = skuMatch ? `Арт. ${skuMatch[1]}` : null;

  return { fabric, origin, lengthCm, sku };
}

function isNewsOrReviewPost(text: string, priceRub: number | null, hasVideo: boolean): boolean {
  const lower = text.toLowerCase();
  if (
    /спасибо всем|оставляет отзыв|оцениваете нашу работу|график работы|режим работы|осторожно мошенники|внимание|подписывайтесь|ждём вас за покупками/i.test(
      lower
    )
  ) {
    return true;
  }
  if (priceRub === null) {
    return true;
  }
  if (!text.trim() && hasVideo) {
    return true;
  }
  return false;
}

function parseTelegramHtmlPage(html: string): {
  profilePartial: Partial<ChannelProfile>;
  rawMessages: Array<{
    id: string;
    numericId: number;
    text: string;
    photos: string[];
    views: string | null;
    reactions: ChannelReaction[];
    publishedAt: string;
    hasVideo: boolean;
  }>;
  minId: number | null;
} {
  const titleMatch = html.match(/<div class="tgme_channel_info_header_title"><span[^>]*>(.*?)<\/span>/s);
  const descMatch = html.match(/<div class="tgme_channel_info_description">(.*?)<\/div>/s);
  const subsMatch = html.match(/<span class="counter_value">(.*?)<\/span>/s);
  const avatarMatch = html.match(/class="tgme_page_photo_image"[^>]*>\s*<img[^>]*src="([^"]+)"/s);

  const profilePartial: Partial<ChannelProfile> = {};
  if (titleMatch) profilePartial.title = decodeHtmlEntities(titleMatch[1]);
  if (descMatch) profilePartial.description = decodeHtmlEntities(descMatch[1]);
  if (subsMatch) profilePartial.subscribers = decodeHtmlEntities(subsMatch[1]);
  if (avatarMatch) profilePartial.avatarUrl = toProxiedImageUrl(avatarMatch[1]);

  const chunks = html.split('class="tgme_widget_message_wrap').slice(1);
  const rawMessages: Array<{
    id: string;
    numericId: number;
    text: string;
    photos: string[];
    views: string | null;
    reactions: ChannelReaction[];
    publishedAt: string;
    hasVideo: boolean;
  }> = [];

  let minId = Infinity;

  for (const chunk of chunks) {
    const idMatch = chunk.match(/data-post="muham7827\/(\d+)"/);
    if (!idMatch) continue;
    const id = idMatch[1];
    const numericId = Number(id);
    if (numericId < minId) minId = numericId;

    const textMatch = chunk.match(/class="tgme_widget_message_text js-message_text"[^>]*>(.*?)<\/div>/s);
    const text = textMatch ? decodeHtmlEntities(textMatch[1]) : '';

    const photoSet = new Set<string>();
    const photoWrapRegex = /class="tgme_widget_message_photo_wrap[^"]*"[^>]*background-image:url\('([^']+)'\)/g;
    for (const m of chunk.matchAll(photoWrapRegex)) {
      if (m[1]) photoSet.add(toProxiedImageUrl(m[1]));
    }
    // Fallback for video thumb if photo wrap wasn't matched
    if (photoSet.size === 0) {
      const thumbRegex = /class="tgme_widget_message_video_thumb"[^>]*background-image:url\('([^']+)'\)/g;
      for (const m of chunk.matchAll(thumbRegex)) {
        if (m[1]) photoSet.add(toProxiedImageUrl(m[1]));
      }
    }

    const viewsMatch = chunk.match(/<span class="tgme_widget_message_views">([^<]+)<\/span>/);
    const views = viewsMatch ? viewsMatch[1].trim() : null;

    const dateMatch = chunk.match(/datetime="([^"]+)"/);
    const publishedAt = dateMatch ? dateMatch[1] : new Date().toISOString();

    const reactions: ChannelReaction[] = [];
    const reactionRegex = /class="tgme_reaction[^"]*">.*?<b>([^<]+)<\/b><\/i>(\d+)/gs;
    for (const r of chunk.matchAll(reactionRegex)) {
      reactions.push({ emoji: r[1], count: Number(r[2]) });
    }

    const hasVideo = chunk.includes('tgme_widget_message_video');

    rawMessages.push({
      id,
      numericId,
      text,
      photos: Array.from(photoSet),
      views,
      reactions,
      publishedAt,
      hasVideo,
    });
  }

  return {
    profilePartial,
    rawMessages,
    minId: Number.isFinite(minId) ? minId : null,
  };
}

async function fetchChannelFromTelegram(): Promise<ChannelPayload> {
  const allMessagesMap = new Map<
    string,
    {
      id: string;
      numericId: number;
      text: string;
      photos: string[];
      views: string | null;
      reactions: ChannelReaction[];
      publishedAt: string;
      hasVideo: boolean;
    }
  >();

  let mergedProfile: Partial<ChannelProfile> = {};
  let nextUrl = CHANNEL_BASE_URL;

  for (let page = 0; page < 7; page++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const resp = await fetch(nextUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
          'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
        },
        signal: controller.signal,
      });
      if (!resp.ok) break;
      const html = await resp.text();
      const parsed = parseTelegramHtmlPage(html);
      mergedProfile = { ...parsed.profilePartial, ...mergedProfile };

      for (const msg of parsed.rawMessages) {
        if (!allMessagesMap.has(msg.id)) {
          allMessagesMap.set(msg.id, msg);
        }
      }

      if (!parsed.minId || parsed.rawMessages.length === 0) break;
      nextUrl = `${CHANNEL_BASE_URL}?before=${parsed.minId}`;
    } finally {
      clearTimeout(timer);
    }
  }

  const sortedMsgs = Array.from(allMessagesMap.values()).sort((a, b) => b.numericId - a.numericId);

  const products: ProductItem[] = [];
  const news: NewsPost[] = [];

  for (const msg of sortedMsgs) {
    const prices = parsePrices(msg.text);
    const isNews = isNewsOrReviewPost(msg.text, prices.priceRub, msg.hasVideo);

    if (isNews) {
      const lower = msg.text.toLowerCase();
      const kind: NewsPost['kind'] = /отзыв|спасибо/i.test(lower)
        ? 'review'
        : msg.hasVideo && !msg.text.trim()
        ? 'lookbook'
        : 'news';

      let title = 'Новости бутика Rasim Shop';
      if (kind === 'review') {
        title = 'Отзывы покупателей и благодарность';
      } else if (kind === 'lookbook') {
        title = 'Видеообзор новой поставки';
      } else {
        const firstLine = stripEmojiNoise(msg.text.split('\n')[0] || '');
        if (firstLine.length >= 6) {
          title = firstLine.length > 60 ? firstLine.slice(0, 57) + '…' : firstLine;
        }
      }

      const body =
        msg.text.trim() ||
        'Живой видео-обзор новой партии из павильона 42 (ТК Садовод). Уточняйте наличие размеров у менеджера.';

      if (msg.photos.length > 0 || msg.text.trim().length > 0) {
        news.push({
          id: msg.id,
          postUrl: `https://t.me/${CHANNEL_USERNAME}/${msg.id}`,
          kind,
          title,
          body,
          photos: msg.photos,
          views: msg.views,
          reactions: msg.reactions,
          publishedAt: msg.publishedAt,
          hasVideo: msg.hasVideo,
        });
      }
      continue;
    }

    if (msg.photos.length === 0 || prices.priceRub === null) {
      continue;
    }

    const category = inferCategory(msg.text);
    const title = extractCleanTitle(msg.text, category);
    const sizes = parseSizes(msg.text);
    const details = extractDetails(msg.text);
    const ageHours = (Date.now() - new Date(msg.publishedAt).getTime()) / (1000 * 60 * 60);

    products.push({
      id: msg.id,
      postUrl: `https://t.me/${CHANNEL_USERNAME}/${msg.id}`,
      title,
      description: msg.text,
      category,
      priceRub: prices.priceRub,
      wholesalePriceRub: prices.wholesalePriceRub,
      wholesaleMinQty: prices.wholesaleMinQty,
      wholesaleNote: prices.wholesaleNote,
      sizes,
      fabric: details.fabric,
      origin: details.origin,
      lengthCm: details.lengthCm,
      sku: details.sku || `#${msg.id}`,
      photos: msg.photos,
      views: msg.views,
      reactions: msg.reactions,
      publishedAt: msg.publishedAt,
      isNew: ageHours <= 48 || products.length < 4,
      isHit: msg.photos.length >= 14 || /хит|тот самый|нашумевш|распродажа/i.test(msg.text),
    });
  }

  const prevVersion = currentPayload?.channel.syncVersion ?? 0;
  const digest = JSON.stringify({
    p: products.map((x) => `${x.id}:${x.priceRub}:${x.photos.length}`),
    n: news.map((x) => `${x.id}:${x.photos.length}`),
  });
  const changed = digest !== lastDigest;
  lastDigest = digest;

  const channel: ChannelProfile = {
    username: CHANNEL_USERNAME,
    channelUrl: `https://t.me/${CHANNEL_USERNAME}`,
    title: mergedProfile.title || 'Rasim Shop Оптом и розница',
    description:
      mergedProfile.description ||
      'Женская и верхняя одежда оптом и в розницу. ТК «Садовод», 24 линия, павильон 42.',
    subscribers: mergedProfile.subscribers || '18.9K',
    avatarUrl: mergedProfile.avatarUrl || null,
    pavilion: 'ТК «Садовод», 24 линия, павильон 42',
    telegramManager: '@Rasim2778',
    whatsappPhone: '+79997280119',
    lastSyncedAt: new Date().toISOString(),
    syncVersion: changed ? prevVersion + 1 : prevVersion || 1,
  };

  const payload: ChannelPayload = { channel, products, news };
  currentPayload = payload;

  if (changed && sseClients.size > 0) {
    const serialized = `event: update\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of sseClients) {
      try {
        client.write(serialized);
      } catch {
        sseClients.delete(client);
      }
    }
  }

  return payload;
}

async function getChannelPayload(): Promise<ChannelPayload> {
  if (currentPayload) {
    return currentPayload;
  }
  if (!syncInFlight) {
    syncInFlight = fetchChannelFromTelegram().finally(() => {
      syncInFlight = null;
    });
  }
  return syncInFlight;
}

async function triggerBackgroundSync() {
  if (syncInFlight) return;
  syncInFlight = fetchChannelFromTelegram()
    .catch((err) => {
      console.error('Background Telegram sync error:', err?.message || err);
      return currentPayload!;
    })
    .finally(() => {
      syncInFlight = null;
    });
  await syncInFlight;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  // Warm cache immediately at server boot
  triggerBackgroundSync();
  setInterval(() => {
    void triggerBackgroundSync();
  }, SYNC_INTERVAL_MS);

  // Instant channel payload endpoint (auto-synced with @muham7827)
  app.get('/api/channel', async (_req: Request, res: Response) => {
    try {
      const payload = await getChannelPayload();
      res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=30');
      res.json(payload);
    } catch (err) {
      console.error('Failed to sync channel:', err);
      res.status(502).json({ error: 'Не удалось получить данные канала Telegram' });
    }
  });

  // Real-time Server-Sent Events stream for instant updates when channel posts/prices change
  app.get('/api/channel/stream', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    sseClients.add(res);

    try {
      const payload = await getChannelPayload();
      res.write(`event: snapshot\ndata: ${JSON.stringify(payload)}\n\n`);
    } catch {
      // ignore initial stream write error
    }

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 20_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  // Safe, cached Telegram CDN image proxy optimized for mobile connections
  app.get('/api/tg-image', async (req: Request, res: Response) => {
    const raw = typeof req.query.u === 'string' ? req.query.u : '';
    if (!raw) {
      res.status(400).send('Missing image URL');
      return;
    }

    let targetUrl: URL;
    try {
      targetUrl = new URL(raw);
    } catch {
      res.status(400).send('Invalid URL');
      return;
    }

    if (targetUrl.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.test(targetUrl.hostname)) {
      res.status(403).send('Host not allowed');
      return;
    }

    const cached = imageCache.get(raw);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      res.send(cached.buffer);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);

    try {
      const upstream = await fetch(targetUrl.toString(), {
        headers: {
          'User-Agent': 'Mozilla/5.0',
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        },
        signal: controller.signal,
      });

      if (!upstream.ok) {
        res.status(upstream.status).send('Upstream error');
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        res.status(415).send('Unsupported content type');
        return;
      }

      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength > 8 * 1024 * 1024) {
        res.status(413).send('Image too large');
        return;
      }

      const buffer = Buffer.from(arrayBuf);
      if (imageCache.size >= MAX_IMAGE_CACHE) {
        const oldestKey = imageCache.keys().next().value;
        if (oldestKey) imageCache.delete(oldestKey);
      }
      imageCache.set(raw, { buffer, contentType, cachedAt: Date.now() });

      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      res.send(buffer);
    } catch {
      res.status(504).send('Image timeout');
    } finally {
      clearTimeout(timer);
    }
  });

  // Order builder endpoint returning structured receipt & direct Telegram/WhatsApp links
  app.post('/api/order', (req: Request, res: Response) => {
    const body = req.body as Partial<OrderSubmission>;
    if (!body || !Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'Корзина пуста' });
      return;
    }

    const pricingMode = body.pricingMode === 'wholesale' ? 'wholesale' : 'retail';
    let totalRub = 0;
    let retailBaseline = 0;

    const lines = body.items.map((item, idx) => {
      const qty = Math.max(1, Math.min(999, Number(item.quantity) || 1));
      const useWholesale =
        item.wholesalePriceRub !== null &&
        (pricingMode === 'wholesale' || qty >= (item.wholesaleMinQty || 3));
      const unitPrice = useWholesale && item.wholesalePriceRub ? item.wholesalePriceRub : item.priceRub;
      const lineTotal = unitPrice * qty;
      totalRub += lineTotal;
      retailBaseline += item.priceRub * qty;

      return `${idx + 1}. ${item.title} (${item.sku})\n   Размер: ${item.size} · ${qty} шт × ${unitPrice}₽ = ${lineTotal}₽${
        useWholesale ? ' [ОПТ]' : ''
      }`;
    });

    const savingsRub = Math.max(0, retailBaseline - totalRub);
    const orderCode = `RS-${Date.now().toString(36).toUpperCase().slice(-5)}`;

    const formattedMessage = [
      `🛍 Заказ ${orderCode} — Rasim Shop`,
      ``,
      ...lines,
      ``,
      `💰 Итого: ${totalRub.toLocaleString('ru-RU')}₽${
        savingsRub > 0 ? ` (экономия оптом: ${savingsRub.toLocaleString('ru-RU')}₽)` : ''
      }`,
      `🚚 Доставка: ${body.deliveryMethod || 'Уточнить'}${body.city ? `, г. ${body.city}` : ''}`,
      body.customerName ? `👤 Имя: ${body.customerName}` : '',
      body.phone ? `📞 Контакт: ${body.phone}` : '',
      body.comment ? `💬 Комментарий: ${body.comment}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const encoded = encodeURIComponent(formattedMessage);
    const response: OrderResponse = {
      orderCode,
      totalRub,
      savingsRub,
      formattedMessage,
      telegramUrl: `https://t.me/Rasim2778?text=${encoded}`,
      whatsappUrl: `https://wa.me/79997280119?text=${encoded}`,
    };

    res.json(response);
  });

  // Direct ZIP download of the pure standalone HTML GitHub Pages site
  app.get('/rasim-shop-html.zip', (_req: Request, res: Response) => {
    const zipPath = path.resolve(__dirname, 'public', 'rasim-shop-html.zip');
    if (fs.existsSync(zipPath)) {
      res.download(zipPath, 'rasim-shop-html.zip');
      return;
    }
    res.status(404).send('Archive not found');
  });

  // Mount Vite middleware in dev or serve static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath, { maxAge: '7d' }));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rasim Shop Mini App server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
