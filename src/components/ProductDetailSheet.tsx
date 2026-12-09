import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  Ruler,
  Scale,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ProductItem } from '../types/store';
import { openExternalUrl, triggerHaptic } from '../utils/telegram';
import { SmartImage } from './SmartImage';

interface ProductDetailSheetProps {
  product: ProductItem | null;
  pricingMode: 'retail' | 'wholesale';
  recommendedSize: string | null;
  isFavorite: boolean;
  isCompared: boolean;
  onClose: () => void;
  onAddToCart: (product: ProductItem, size: string, qty: number) => void;
  onToggleFavorite: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onOpenFitAssistant: () => void;
}

export function ProductDetailSheet({
  product,
  pricingMode,
  recommendedSize,
  isFavorite,
  isCompared,
  onClose,
  onAddToCart,
  onToggleFavorite,
  onToggleCompare,
  onOpenFitAssistant,
}: ProductDetailSheetProps) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [qty, setQty] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    if (!product) return;
    setPhotoIdx(0);
    setJustAdded(false);
    setQty(pricingMode === 'wholesale' && product.wholesalePriceRub ? product.wholesaleMinQty : 1);

    if (
      recommendedSize &&
      product.sizes.some((s) => s.toUpperCase().includes(recommendedSize.toUpperCase()))
    ) {
      const matched = product.sizes.find((s) =>
        s.toUpperCase().includes(recommendedSize.toUpperCase())
      );
      setSelectedSize(matched || product.sizes[0] || 'Единый');
    } else {
      setSelectedSize(product.sizes[0] || 'Единый');
    }
  }, [product, pricingMode, recommendedSize]);

  if (!product) return null;

  const isWholesaleActive =
    product.wholesalePriceRub !== null &&
    (pricingMode === 'wholesale' || qty >= product.wholesaleMinQty);
  const unitPrice = isWholesaleActive ? product.wholesalePriceRub! : product.priceRub;
  const totalPrice = unitPrice * qty;

  const handlePrev = () => {
    triggerHaptic('select');
    setPhotoIdx((p) => (p === 0 ? product.photos.length - 1 : p - 1));
  };

  const handleNext = () => {
    triggerHaptic('select');
    setPhotoIdx((p) => (p === product.photos.length - 1 ? 0 : p + 1));
  };

  const handleConfirmAdd = () => {
    triggerHaptic('success');
    onAddToCart(product, selectedSize || product.sizes[0] || 'Единый', qty);
    setJustAdded(true);
    setTimeout(() => {
      setJustAdded(false);
    }, 1200);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/65 backdrop-blur-sm"
        />

        <motion.div
          initial={{ y: '100%', opacity: 0.7 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 30, stiffness: 320 }}
          className="relative z-10 w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#F4F1EA] dark:bg-[#12110F] border-t sm:border border-[#E5DFD3] dark:border-white/10 overflow-hidden shadow-2xl"
        >
          <div className="shrink-0 flex items-center justify-between px-4 pt-3 pb-2 bg-[#F4F1EA]/90 dark:bg-[#12110F]/90 backdrop-blur-md border-b border-[#E5DFD3]/70 dark:border-white/5">
            <span className="text-xs font-mono-num text-[#6B645A] dark:text-[#A69F95]">
              {product.sku} · {product.category}
            </span>
            <div className="w-10 h-1 rounded-full bg-[#CFC8BB] dark:bg-white/20 sm:hidden" />
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  onToggleFavorite(product.id);
                }}
                aria-label="В избранное"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#181512] dark:text-[#F5F2EB] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <Heart
                  className={`w-5 h-5 ${isFavorite ? 'text-[#9A7B4F] dark:text-[#C9A76E] fill-current' : ''}`}
                />
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  onToggleCompare(product.id);
                }}
                aria-label="Сравнить"
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/5 ${
                  isCompared ? 'text-[#9A7B4F] dark:text-[#C9A76E]' : 'text-[#181512] dark:text-[#F5F2EB]'
                }`}
              >
                <Scale className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть карточку товара"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#181512] dark:text-[#F5F2EB] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain">
            <div className="relative aspect-[4/4] sm:aspect-[16/11] w-full bg-[#E9E3D7] dark:bg-[#1A1815]">
              <SmartImage
                src={product.photos[photoIdx]}
                alt={`${product.title} — фото ${photoIdx + 1}`}
                eager
                className="w-full h-full"
              />
              {product.photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Предыдущее фото"
                    className="absolute left-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-black/50 text-white backdrop-blur-md flex items-center justify-center active:scale-90 transition-transform"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Следующее фото"
                    className="absolute right-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-black/50 text-white backdrop-blur-md flex items-center justify-center active:scale-90 transition-transform"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md text-white text-xs font-mono-num">
                    {photoIdx + 1} / {product.photos.length}
                  </div>
                </>
              )}
            </div>

            {product.photos.length > 1 && (
              <div className="flex items-center gap-2 px-4 py-3 overflow-x-auto no-scrollbar bg-[#FDFCF9]/70 dark:bg-white/[0.02] border-b border-[#E5DFD3] dark:border-white/5">
                {product.photos.map((photo, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      triggerHaptic('select');
                      setPhotoIdx(idx);
                    }}
                    className={`relative w-14 h-16 rounded-lg overflow-hidden shrink-0 border-2 transition-transform ${
                      photoIdx === idx
                        ? 'border-[#B5915B] scale-105'
                        : 'border-transparent opacity-65 hover:opacity-100'
                    }`}
                  >
                    <SmartImage src={photo} alt={`Миниатюра ${idx + 1}`} className="w-full h-full" />
                  </button>
                ))}
              </div>
            )}

            <div className="p-4 sm:p-6 space-y-5">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#181512] dark:text-[#F5F2EB] leading-tight">
                  {product.title}
                </h2>
                <div className="mt-2 flex flex-wrap items-baseline gap-3">
                  <span className="font-mono-num text-2xl font-bold text-[#181512] dark:text-[#C9A76E]">
                    {unitPrice.toLocaleString('ru-RU')}₽
                  </span>
                  {isWholesaleActive && product.priceRub > unitPrice && (
                    <span className="font-mono-num text-sm line-through text-[#9A9287]">
                      {product.priceRub.toLocaleString('ru-RU')}₽ розница
                    </span>
                  )}
                  {!isWholesaleActive && product.wholesalePriceRub && (
                    <span className="text-xs text-[#8E6F42] dark:text-[#C9A76E] font-medium">
                      Опт: {product.wholesalePriceRub.toLocaleString('ru-RU')}₽ ({product.wholesaleNote || `от ${product.wholesaleMinQty} шт`})
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5C554C] dark:text-[#C5BEB3]">
                    Выберите размер
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenFitAssistant();
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#181512] dark:text-[#C9A76E] underline underline-offset-4"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    Подобрать по параметрам
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => {
                    const active = selectedSize === size;
                    const isRecommended =
                      recommendedSize && size.toUpperCase().includes(recommendedSize.toUpperCase());
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => {
                          triggerHaptic('select');
                          setSelectedSize(size);
                        }}
                        className={`min-h-[44px] px-4 rounded-lg font-mono-num text-sm font-medium border transition-all active:scale-95 ${
                          active
                            ? 'bg-[#181512] dark:bg-[#C9A76E] text-[#F5F2EB] dark:text-[#0D0C0B] border-[#181512] dark:border-[#C9A76E]'
                            : 'bg-[#FDFCF9] dark:bg-[#161412] text-[#181512] dark:text-[#F5F2EB] border-[#E5DFD3] dark:border-white/10'
                        }`}
                      >
                        {size}
                        {isRecommended ? ' ★' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#FDFCF9] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10 text-xs">
                <div>
                  <span className="text-[#6B645A] dark:text-[#A69F95] block">Материал / утеплитель</span>
                  <span className="font-semibold text-[#181512] dark:text-[#F5F2EB]">
                    {product.fabric || 'Фабричный пошив'}
                  </span>
                </div>
                <div>
                  <span className="text-[#6B645A] dark:text-[#A69F95] block">Производство</span>
                  <span className="font-semibold text-[#181512] dark:text-[#F5F2EB]">
                    {product.origin || 'Проверенная фабрика'}
                  </span>
                </div>
                {product.lengthCm && (
                  <div>
                    <span className="text-[#6B645A] dark:text-[#A69F95] block">Длина изделия</span>
                    <span className="font-semibold font-mono-num text-[#181512] dark:text-[#F5F2EB]">
                      {product.lengthCm}
                    </span>
                  </div>
                )}
                <div>
                  <span className="text-[#6B645A] dark:text-[#A69F95] block">Отправка</span>
                  <span className="font-semibold text-[#181512] dark:text-[#F5F2EB]">
                    СДЭК, ПЭК, Почта, Садовод
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5C554C] dark:text-[#C5BEB3]">
                    Описание из канала @muham7827
                  </span>
                  <button
                    type="button"
                    onClick={() => openExternalUrl(product.postUrl)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#181512] dark:text-[#C9A76E]"
                  >
                    Пост в Telegram <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
                <p className="text-sm leading-relaxed whitespace-pre-line text-[#3E3933] dark:text-[#C5BEB3]">
                  {product.description}
                </p>
              </div>
            </div>
          </div>

          <div className="shrink-0 p-4 pb-safe bg-[#FDFCF9]/95 dark:bg-[#161412]/95 backdrop-blur-md border-t border-[#E5DFD3] dark:border-white/10 flex items-center gap-3">
            <div className="flex items-center rounded-lg border border-[#E5DFD3] dark:border-white/15 bg-[#F4F1EA] dark:bg-[#0D0C0B] h-12">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  setQty((q) => Math.max(1, q - 1));
                }}
                className="w-10 h-full flex items-center justify-center text-lg font-medium text-[#181512] dark:text-[#F5F2EB]"
                aria-label="Уменьшить количество"
              >
                −
              </button>
              <span className="w-8 text-center font-mono-num text-sm font-semibold text-[#181512] dark:text-[#F5F2EB]">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  setQty((q) => q + 1);
                }}
                className="w-10 h-full flex items-center justify-center text-lg font-medium text-[#181512] dark:text-[#F5F2EB]"
                aria-label="Увеличить количество"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={handleConfirmAdd}
              className="flex-1 h-12 rounded-lg bg-[#181512] dark:bg-[#C9A76E] text-[#F5F2EB] dark:text-[#0D0C0B] font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              {justAdded ? (
                <>
                  <Check className="w-4 h-4" />
                  Добавлено в корзину
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" />
                  В корзину · <span className="font-mono-num">{totalPrice.toLocaleString('ru-RU')}₽</span>
                </>
              )}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
