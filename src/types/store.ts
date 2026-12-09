export type ProductCategory =
  | 'Все'
  | 'Куртки и пуховики'
  | 'Костюмы'
  | 'Шубы и экомех'
  | 'Бомберы и замша'
  | 'Платья и джинсы'
  | 'Мужское';

export interface ChannelReaction {
  emoji: string;
  count: number;
}

export interface ProductItem {
  id: string;
  postUrl: string;
  title: string;
  description: string;
  category: Exclude<ProductCategory, 'Все'>;
  priceRub: number;
  wholesalePriceRub: number | null;
  wholesaleMinQty: number;
  wholesaleNote: string | null;
  sizes: string[];
  fabric: string | null;
  origin: string | null;
  lengthCm: string | null;
  sku: string;
  photos: string[];
  views: string | null;
  reactions: ChannelReaction[];
  publishedAt: string;
  isNew: boolean;
  isHit: boolean;
}

export interface NewsPost {
  id: string;
  postUrl: string;
  kind: 'review' | 'news' | 'lookbook';
  title: string;
  body: string;
  photos: string[];
  views: string | null;
  reactions: ChannelReaction[];
  publishedAt: string;
  hasVideo: boolean;
}

export interface ChannelProfile {
  username: string;
  channelUrl: string;
  title: string;
  description: string;
  subscribers: string;
  avatarUrl: string | null;
  pavilion: string;
  telegramManager: string;
  whatsappPhone: string;
  lastSyncedAt: string;
  syncVersion: number;
}

export interface ChannelPayload {
  channel: ChannelProfile;
  products: ProductItem[];
  news: NewsPost[];
}

export interface CartItem {
  productId: string;
  title: string;
  photo: string;
  size: string;
  quantity: number;
  priceRub: number;
  wholesalePriceRub: number | null;
  wholesaleMinQty: number;
  sku: string;
}

export interface OrderSubmission {
  customerName: string;
  phone: string;
  deliveryMethod:
    | 'Самовывоз Садовод (24 линия, пав. 42)'
    | 'СДЭК'
    | 'ПЭК'
    | 'Почта России'
    | 'Деловые Линии'
    | 'КИТ'
    | 'Энергия';
  city: string;
  comment: string;
  pricingMode: 'retail' | 'wholesale';
  items: CartItem[];
}

export interface OrderResponse {
  orderCode: string;
  totalRub: number;
  savingsRub: number;
  formattedMessage: string;
  telegramUrl: string;
  whatsappUrl: string;
}
