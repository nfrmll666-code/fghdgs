import { AnimatePresence, motion } from 'motion/react';
import {
  Heart,
  MapPin,
  MessageSquare,
  Newspaper,
  Ruler,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AnimatedBackground } from './components/AnimatedBackground';
import { CartView } from './components/CartView';
import { FitAndCompareView } from './components/FitAndCompareView';
import { NewsView } from './components/NewsView';
import { PoloCrest } from './components/PoloCrest';
import { ProductCard } from './components/ProductCard';
import { ProductDetailSheet } from './components/ProductDetailSheet';
import { SmartImage } from './components/SmartImage';
import type {
  CartItem,
  ChannelPayload,
  ProductCategory,
  ProductItem,
} from './types/store';
import {
  applyTelegramThemeToDocument,
  detectAdaptiveColorScheme,
  getTelegramWebApp,
  openExternalUrl,
  triggerHaptic,
} from './utils/telegram';

type ActiveTab = 'catalog' | 'news' | 'tools' | 'cart';
type StoryPreset = 'all' | 'under1500' | 'bamboo_fleece' | 'winter_hit' | 'favorites';

const CATEGORIES: ProductCategory[] = [
  'Все',
  'Куртки и пуховики',
  'Костюмы',
  'Шубы и экомех',
  'Бомберы и замша',
  'Платья и джинсы',
  'Мужское',
];

const BRAND_AVATAR = '/assets/aistudio/photo_2026-03-04_22-48-47_9d1c2ec1.jpg';
const ATELIER_IMAGE = '/src/assets/images/polo_wholesale_atelier_1796836397276.jpg';

const STORAGE_CART_KEY = 'rasim_shop_cart_v1';
const STORAGE_FAVS_KEY = 'rasim_shop_favs_v1';

export default function App() {
  const [payload, setPayload] = useState<ChannelPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('catalog');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>('Все');
  const [storyPreset, setStoryPreset] = useState<StoryPreset>('all');
  const [pricingMode, setPricingMode] = useState<'retail' | 'wholesale'>('retail');
  const [searchQuery, setSearchQuery] = useState('');
  const [sizeFilter, setSizeFilter] = useState<string | null>(null);

  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [recommendedSize, setRecommendedSize] = useState<string | null>(null);

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_FAVS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [compareIds, setCompareIds] = useState<string[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CART_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Automatic device + Telegram theme adaptation (zero theme toggle buttons)
  useEffect(() => {
    const tg = getTelegramWebApp();
    tg?.ready?.();
    tg?.expand?.();

    const syncTheme = () => {
      applyTelegramThemeToDocument(detectAdaptiveColorScheme());
    };
    syncTheme();

    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener?.('change', syncTheme);
    tg?.onEvent?.('themeChanged', syncTheme);

    return () => {
      mq?.removeEventListener?.('change', syncTheme);
      tg?.offEvent?.('themeChanged', syncTheme);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FAVS_KEY, JSON.stringify(favorites));
    } catch {
      // ignore storage quota errors
    }
  }, [favorites]);

  // Automatic real-time Telegram channel sync (zero manual sync buttons)
  useEffect(() => {
    let active = true;

    fetch('/api/channel')
      .then((res) => {
        if (!res.ok) throw new Error('Channel unavailable');
        return res.json() as Promise<ChannelPayload>;
      })
      .then((data) => {
        if (!active) return;
        setPayload(data);
        setLoading(false);
        setErrorMsg(null);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
        setErrorMsg('Не удалось загрузить витрину канала. Проверьте подключение к интернету.');
      });

    const es = new EventSource('/api/channel/stream');
    es.addEventListener('snapshot', (evt) => {
      if (!active) return;
      try {
        const data = JSON.parse((evt as MessageEvent).data) as ChannelPayload;
        setPayload(data);
        setLoading(false);
        setErrorMsg(null);
      } catch {
        // ignore parse error
      }
    });
    es.addEventListener('update', (evt) => {
      if (!active) return;
      try {
        const data = JSON.parse((evt as MessageEvent).data) as ChannelPayload;
        setPayload(data);
        setLoading(false);
        setErrorMsg(null);
      } catch {
        // ignore parse error
      }
    });

    return () => {
      active = false;
      es.close();
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2000);
  };

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      showToast(exists ? 'Убрано из избранного' : 'Сохранено в избранное');
      return next;
    });
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        showToast('Убрано из сравнения');
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= 3) {
        showToast('Сравнение вмещает до 3 моделей');
        return [...prev.slice(1), id];
      }
      showToast('Добавлено в сравнение');
      return [...prev, id];
    });
  };

  const addToCart = (product: ProductItem, size: string, qty: number) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id && i.size === size);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + qty };
        return copy;
      }
      return [
        ...prev,
        {
          productId: product.id,
          title: product.title,
          photo: product.photos[0],
          size,
          quantity: qty,
          priceRub: product.priceRub,
          wholesalePriceRub: product.wholesalePriceRub,
          wholesaleMinQty: product.wholesaleMinQty,
          sku: product.sku,
        },
      ];
    });
    showToast(`В корзине: ${product.title}`);
  };

  const quickAdd = (product: ProductItem) => {
    const defaultSize =
      (recommendedSize &&
        product.sizes.find((s) => s.toUpperCase().includes(recommendedSize.toUpperCase()))) ||
      product.sizes[0] ||
      'Единый';
    const qty = pricingMode === 'wholesale' && product.wholesalePriceRub ? product.wholesaleMinQty : 1;
    addToCart(product, defaultSize, qty);
  };

  const updateCartQty = (productId: string, size: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.size === size
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeCartItem = (productId: string, size: string) => {
    setCart((prev) => prev.filter((item) => !(item.productId === productId && item.size === size)));
  };

  const products = payload?.products ?? [];
  const news = payload?.news ?? [];
  const channel = payload?.channel;

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedCategory !== 'Все' && p.category !== selectedCategory) return false;
      if (storyPreset === 'under1500' && p.priceRub > 1500) return false;
      if (storyPreset === 'bamboo_fleece' && !/бамбук|флис|вязк|костюм/i.test(`${p.title} ${p.description}`))
        return false;
      if (storyPreset === 'winter_hit' && !p.isHit && !/зим|шуб|пухов|-30/i.test(p.title))
        return false;
      if (storyPreset === 'favorites' && !favorites.includes(p.id)) return false;

      if (sizeFilter && !p.sizes.some((s) => s.toUpperCase().includes(sizeFilter.toUpperCase()))) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${p.title} ${p.description} ${p.category} ${p.fabric || ''} ${p.sku}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, selectedCategory, storyPreset, sizeFilter, searchQuery, favorites]);

  const totalCartUnits = cart.reduce((sum, i) => sum + i.quantity, 0);

  const stories: Array<{
    id: StoryPreset;
    label: string;
    thumb: string;
  }> = [
    { id: 'all', label: 'Твой стиль', thumb: BRAND_AVATAR },
    { id: 'under1500', label: 'До 1500₽', thumb: products.find((p) => p.priceRub <= 1500)?.photos[0] || ATELIER_IMAGE },
    { id: 'bamboo_fleece', label: 'Костюмы', thumb: products.find((p) => p.category === 'Костюмы')?.photos[0] || ATELIER_IMAGE },
    { id: 'winter_hit', label: 'Хиты зимы', thumb: products.find((p) => p.isHit)?.photos[0] || BRAND_AVATAR },
    { id: 'favorites', label: `Избранное (${favorites.length})`, thumb: products.find((p) => favorites.includes(p.id))?.photos[0] || BRAND_AVATAR },
  ];

  return (
    <div className="relative min-h-[100dvh] flex flex-col bg-[#F4F1EA] dark:bg-[#0D0C0B] text-[#181512] dark:text-[#F5F2EB] selection:bg-[#B5915B]/25">
      <AnimatedBackground />

      {/* Top Bar Contract (3 zones, <=52px compact height) */}
      <header className="sticky top-0 z-30 h-[54px] bg-[#F4F1EA]/90 dark:bg-[#0D0C0B]/90 backdrop-blur-md border-b border-[#E5DFD3] dark:border-white/10 pt-safe">
        <div className="max-w-6xl mx-auto h-full px-4 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Wordmark with official Rasim Shop avatar */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setActiveTab('catalog');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none"
          >
            <img
              src={BRAND_AVATAR}
              alt="Rasim Shop"
              className="w-8 h-8 rounded-full object-cover border border-[#B5915B]/70 shrink-0"
            />
            <span className="font-display text-xl font-bold tracking-tight text-[#181512] dark:text-[#F5F2EB]">
              Rasim Shop
            </span>
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5C554C] dark:text-[#C5BEB3]">
            {[
              { id: 'catalog', label: 'Витрина' },
              { id: 'news', label: `Новости (${news.length})` },
              { id: 'tools', label: 'Подбор и опт' },
              { id: 'cart', label: `Корзина (${totalCartUnits})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  setActiveTab(item.id as ActiveTab);
                }}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === item.id
                    ? 'text-[#181512] dark:text-[#C9A76E] font-semibold'
                    : 'hover:text-[#181512] dark:hover:text-white'
                }`}
              >
                {item.label}
                {activeTab === item.id && (
                  <motion.span
                    layoutId="desktopNavUnderline"
                    className="absolute inset-x-0 -bottom-1 h-0.5 rounded-full bg-[#B5915B]"
                  />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                if (window.innerWidth < 768) {
                  setActiveTab('cart');
                } else {
                  openExternalUrl('https://t.me/Rasim2778');
                }
              }}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#181512] dark:bg-[#C9A76E] text-[#F5F2EB] dark:text-[#0D0C0B] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-transform"
            >
              <ShoppingBag className="w-3.5 h-3.5 md:hidden" />
              <span className="md:hidden font-mono-num">
                {totalCartUnits > 0 ? totalCartUnits : 'Корзина'}
              </span>
              <span className="hidden md:inline">Менеджер @Rasim2778</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 pt-4 pb-24 md:pb-12 space-y-5">
        {loading && !payload ? (
          <div className="space-y-4">
            <div className="h-44 sm:h-60 rounded-2xl bg-[#EAE4D8] dark:bg-[#161412] animate-skeleton" />
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="aspect-[3/5] rounded-xl bg-[#EAE4D8] dark:bg-[#161412] animate-skeleton"
                />
              ))}
            </div>
          </div>
        ) : errorMsg && !payload ? (
          <div className="rounded-xl bg-[#FDFCF9] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10 p-8 text-center space-y-3">
            <PoloCrest className="w-12 h-12 mx-auto" />
            <h2 className="font-display text-2xl font-semibold">Временная пауза связи</h2>
            <p className="text-xs text-[#6B645A] dark:text-[#A69F95] max-w-sm mx-auto">{errorMsg}</p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {activeTab === 'catalog' && (
              <motion.div
                key="catalog"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                className="space-y-5"
              >
                {/* Chiaroscuro Editorial Hero featuring the official Rasim Shop — Твой стиль portrait */}
                <section className="relative rounded-2xl overflow-hidden border border-[#322C24]/40 dark:border-white/10 bg-[#171411] text-[#F5F2EB]">
                  <div className="grid grid-cols-12 items-stretch">
                    {/* Left Editorial Copy */}
                    <div className="col-span-8 sm:col-span-7 p-4 sm:p-7 flex flex-col justify-between relative overflow-hidden">
                      {/* Animated diagonal warm bronze sheen */}
                      <div
                        className="animate-polo-sheen pointer-events-none absolute inset-y-0 w-36 bg-gradient-to-r from-transparent via-[#C9A76E]/15 to-transparent"
                        aria-hidden="true"
                      />

                      <div className="space-y-2 relative z-10">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#C9A76E] font-medium">
                          <span>ТК «Садовод» · 24-42</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{channel?.subscribers || '18.9K'}</span>
                        </div>

                        <h1 className="font-display text-[26px] sm:text-4xl lg:text-[42px] font-semibold leading-[1.06] tracking-tight text-balance">
                          Твой стиль — зима оптом и в розницу
                        </h1>

                        <p className="text-[11px] sm:text-sm text-[#D6CFC3] max-w-md leading-relaxed line-clamp-2 sm:line-clamp-none">
                          Прямая витрина @muham7827: цены, фото и размеры обновляются автоматически. Отправка по всей России.
                        </p>
                      </div>

                      <div className="pt-3.5 mt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5 relative z-10">
                        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/35 border border-white/10">
                          {[
                            { id: 'retail', label: 'Розница' },
                            { id: 'wholesale', label: 'Опт' },
                          ].map((mode) => (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => {
                                triggerHaptic('select');
                                setPricingMode(mode.id as 'retail' | 'wholesale');
                              }}
                              className={`px-2.5 sm:px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-medium whitespace-nowrap transition-colors ${
                                pricingMode === mode.id
                                  ? 'bg-[#C9A76E] text-[#0D0C0B] font-semibold'
                                  : 'text-white/80 hover:text-white'
                              }`}
                            >
                              {mode.label}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            setActiveTab('tools');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-medium text-[#C9A76E] hover:underline whitespace-nowrap"
                        >
                          <Ruler className="w-3.5 h-3.5" />
                          {recommendedSize ? `Размер: ${recommendedSize}` : 'Подбор размера'}
                        </button>
                      </div>
                    </div>

                    {/* Right Chiaroscuro Brand Portrait (visible on mobile & desktop) */}
                    <div className="col-span-4 sm:col-span-5 relative min-h-[175px] sm:min-h-[250px] overflow-hidden">
                      <img
                        src={BRAND_AVATAR}
                        alt="Rasim Shop — Твой стиль"
                        className="w-full h-full object-cover object-top"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#171411] via-[#171411]/35 to-transparent" />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#171411]/50 via-transparent to-transparent" />
                    </div>
                  </div>
                </section>

                {/* Curated Story Circles */}
                <section aria-label="Быстрые подборки" className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1">
                  {stories.map((st) => {
                    const active = storyPreset === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('select');
                          setStoryPreset(st.id);
                        }}
                        className="flex flex-col items-center gap-1.5 shrink-0 group focus-visible:outline-none"
                      >
                        <div
                          className={`w-16 h-16 rounded-full p-0.5 transition-transform duration-200 group-active:scale-95 ${
                            active
                              ? 'bg-gradient-to-tr from-[#9A7B4F] via-[#DFC28D] to-[#181512]'
                              : 'bg-[#DDD5C7] dark:bg-white/15'
                          }`}
                        >
                          <div className="w-full h-full rounded-full overflow-hidden border-2 border-[#F4F1EA] dark:border-[#0D0C0B]">
                            <SmartImage src={st.thumb} alt={st.label} className="w-full h-full" />
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-medium whitespace-nowrap ${
                            active
                              ? 'text-[#181512] dark:text-[#C9A76E] font-semibold'
                              : 'text-[#6B645A] dark:text-[#A69F95]'
                          }`}
                        >
                          {st.label}
                        </span>
                      </button>
                    );
                  })}
                </section>

                {/* Search & Category Controls */}
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[#9A9287] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Поиск куртки, шубы, костюма или размера..."
                        className="w-full h-11 pl-10 pr-9 rounded-lg bg-[#FDFCF9] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10 text-sm text-[#181512] dark:text-[#F5F2EB] placeholder:text-[#9A9287] focus:outline-none focus:border-[#B5915B]"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Очистить поиск"
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#9A9287]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {sizeFilter && (
                      <button
                        type="button"
                        onClick={() => setSizeFilter(null)}
                        className="h-11 px-3 rounded-lg bg-[#181512] dark:bg-[#C9A76E] text-[#F5F2EB] dark:text-[#0D0C0B] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        Размер {sizeFilter} <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Category Tabs */}
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {CATEGORIES.map((cat) => {
                      const active = selectedCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            triggerHaptic('select');
                            setSelectedCategory(cat);
                          }}
                          className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors border ${
                            active
                              ? 'bg-[#181512] dark:bg-[#C9A76E] text-[#F5F2EB] dark:text-[#0D0C0B] border-[#181512] dark:border-[#C9A76E]'
                              : 'bg-[#FDFCF9] dark:bg-[#161412] text-[#5C554C] dark:text-[#C5BEB3] border-[#E5DFD3] dark:border-white/10'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Product Grid */}
                {filteredProducts.length === 0 ? (
                  <div className="rounded-xl bg-[#FDFCF9] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10 p-8 text-center space-y-3">
                    <Sparkles className="w-7 h-7 mx-auto text-[#B5915B]" />
                    <p className="text-sm font-medium">По выбранным фильтрам модели не найдены</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('Все');
                        setStoryPreset('all');
                        setSearchQuery('');
                        setSizeFilter(null);
                      }}
                      className="min-h-[44px] px-5 rounded-lg bg-[#181512] dark:bg-[#C9A76E] text-[#F5F2EB] dark:text-[#0D0C0B] text-xs font-semibold"
                    >
                      Сбросить фильтры
                    </button>
                  </div>
                ) : (
                  <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                    {filteredProducts.map((product, idx) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        pricingMode={pricingMode}
                        isFavorite={favorites.includes(product.id)}
                        isCompared={compareIds.includes(product.id)}
                        recommendedSize={recommendedSize}
                        onToggleFavorite={toggleFavorite}
                        onToggleCompare={toggleCompare}
                        onOpenDetail={setSelectedProduct}
                        onQuickAdd={quickAdd}
                        index={idx}
                      />
                    ))}
                  </section>
                )}

                {/* Atelier / Pavilion Showroom Card */}
                <section className="rounded-2xl overflow-hidden bg-[#FDFCF9] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10 grid grid-cols-1 md:grid-cols-12">
                  <div className="md:col-span-5 aspect-[16/10] md:aspect-auto">
                    <SmartImage
                      src={ATELIER_IMAGE}
                      alt="Павильон Rasim Shop на Садоводе"
                      className="w-full h-full"
                    />
                  </div>
                  <div className="md:col-span-7 p-5 sm:p-7 flex flex-col justify-center space-y-3">
                    <span className="text-xs font-medium text-[#8E6F42] dark:text-[#C9A76E]">
                      Прямые поставки · Садовод
                    </span>
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#181512] dark:text-[#F5F2EB]">
                      Павильон 42 на 24 линии и доставка по всей РФ
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5C554C] dark:text-[#C5BEB3] leading-relaxed">
                      Работаем с розничными покупателями и оптовыми клиентами. Отправляем заказы через СДЭК, ПЭК, Деловые Линии, КИТ, Энергию и Почту России.
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => openExternalUrl('https://t.me/Rasim2778')}
                        className="min-h-[44px] px-4 rounded-lg bg-[#181512] dark:bg-[#C9A76E] text-[#F5F2EB] dark:text-[#0D0C0B] text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <MessageSquare className="w-4 h-4" />
                        Написать @Rasim2778
                      </button>
                      <button
                        type="button"
                        onClick={() => openExternalUrl('https://wa.me/79997280119')}
                        className="min-h-[44px] px-4 rounded-lg border border-[#E5DFD3] dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <MapPin className="w-4 h-4 text-[#B5915B]" />
                        WhatsApp +7 999 728-01-19
                      </button>
                    </div>
                  </div>
                </section>
              </motion.div>
            )}

            {activeTab === 'news' && (
              <motion.div
                key="news"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
              >
                <NewsView
                  news={news}
                  channelUrl={channel?.channelUrl || 'https://t.me/muham7827'}
                  brandAvatar={BRAND_AVATAR}
                />
              </motion.div>
            )}

            {activeTab === 'tools' && (
              <motion.div
                key="tools"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
              >
                <FitAndCompareView
                  products={products}
                  compareIds={compareIds}
                  recommendedSize={recommendedSize}
                  onSetRecommendedSize={setRecommendedSize}
                  onFilterBySize={(size) => {
                    setSizeFilter(size);
                    setActiveTab('catalog');
                    showToast(`Показаны модели размера ${size}`);
                  }}
                  onRemoveCompare={(id) => setCompareIds((p) => p.filter((x) => x !== id))}
                  onOpenProduct={setSelectedProduct}
                />
              </motion.div>
            )}

            {activeTab === 'cart' && (
              <motion.div
                key="cart"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
              >
                <CartView
                  items={cart}
                  pricingMode={pricingMode}
                  onUpdateQty={updateCartQty}
                  onRemoveItem={removeCartItem}
                  onClearCart={() => setCart([])}
                  onGoToCatalog={() => setActiveTab('catalog')}
                />
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </main>

      {/* Mobile Thumb-Zone Bottom Navigation Bar (<= 58px height) */}
      <nav
        aria-label="Основная навигация"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#F4F1EA]/92 dark:bg-[#12110F]/92 backdrop-blur-md border-t border-[#E5DFD3] dark:border-white/10 pb-safe"
      >
        <div className="grid grid-cols-4 h-[58px] items-center">
          {[
            { id: 'catalog', label: 'Витрина', icon: Store, count: 0 },
            { id: 'news', label: 'Новости', icon: Newspaper, count: news.length },
            { id: 'tools', label: 'Подбор', icon: Ruler, count: compareIds.length },
            { id: 'cart', label: 'Корзина', icon: ShoppingBag, count: totalCartUnits },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  setActiveTab(tab.id as ActiveTab);
                }}
                className={`relative flex flex-col items-center justify-center h-full transition-colors ${
                  active
                    ? 'text-[#181512] dark:text-[#C9A76E]'
                    : 'text-[#6B645A] dark:text-[#A69F95]'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.75} />
                  {tab.count > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#B5915B] text-[#0D0C0B] font-mono-num text-[10px] font-bold flex items-center justify-center">
                      {tab.count}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-medium tracking-tight mt-0.5">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <ProductDetailSheet
        product={selectedProduct}
        pricingMode={pricingMode}
        recommendedSize={recommendedSize}
        isFavorite={selectedProduct ? favorites.includes(selectedProduct.id) : false}
        isCompared={selectedProduct ? compareIds.includes(selectedProduct.id) : false}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={addToCart}
        onToggleFavorite={toggleFavorite}
        onToggleCompare={toggleCompare}
        onOpenFitAssistant={() => setActiveTab('tools')}
      />

      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg bg-[#181512] dark:bg-[#C9A76E] text-[#F5F2EB] dark:text-[#0D0C0B] text-xs font-semibold shadow-lg flex items-center gap-2 whitespace-nowrap pointer-events-none"
          >
            <Heart className="w-3.5 h-3.5 fill-current" />
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
