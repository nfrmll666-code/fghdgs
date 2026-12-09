import { motion } from 'motion/react';
import { Check, Heart, Images, Scale, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import type { ProductItem } from '../types/store';
import { triggerHaptic } from '../utils/telegram';
import { SmartImage } from './SmartImage';

interface ProductCardProps {
  product: ProductItem;
  pricingMode: 'retail' | 'wholesale';
  isFavorite: boolean;
  isCompared: boolean;
  recommendedSize: string | null;
  onToggleFavorite: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onOpenDetail: (product: ProductItem) => void;
  onQuickAdd: (product: ProductItem) => void;
  index: number;
}

export function ProductCard({
  product,
  pricingMode,
  isFavorite,
  isCompared,
  recommendedSize,
  onToggleFavorite,
  onToggleCompare,
  onOpenDetail,
  onQuickAdd,
  index,
}: ProductCardProps) {
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [addedPulse, setAddedPulse] = useState(false);

  const showWholesale = pricingMode === 'wholesale' && product.wholesalePriceRub !== null;
  const displayPrice = showWholesale ? product.wholesalePriceRub! : product.priceRub;

  const matchesRecommendedSize =
    recommendedSize !== null &&
    product.sizes.some((s) => s.toUpperCase().includes(recommendedSize.toUpperCase()));

  const previewPhotos = product.photos.slice(0, 4);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic('medium');
    onQuickAdd(product);
    setAddedPulse(true);
    setTimeout(() => setAddedPulse(false), 900);
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.34,
        delay: Math.min(index * 0.03, 0.22),
        ease: [0.16, 1, 0.3, 1],
      }}
      className="group flex flex-col rounded-xl bg-[#FDFCF9] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
    >
      {/* Editorial Photo Frame */}
      <div className="relative aspect-[3/4] w-full overflow-hidden">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onOpenDetail(product);
          }}
          className="block w-full h-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5915B]"
          aria-label={`Открыть ${product.title}`}
        >
          <SmartImage
            src={previewPhotos[activePhotoIndex] || product.photos[0]}
            alt={product.title}
            eager={index < 4}
            className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
        </button>

        {/* Top right minimal glass icon buttons */}
        <div className="absolute top-2 right-2 flex flex-col gap-1 z-10">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic('select');
              onToggleFavorite(product.id);
            }}
            aria-label={isFavorite ? 'Убрать из избранного' : 'В избранное'}
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full backdrop-blur-md transition-transform active:scale-90 ${
              isFavorite
                ? 'bg-[#181512] text-[#C9A76E] dark:bg-[#C9A76E] dark:text-[#0D0C0B]'
                : 'bg-[#FDFCF9]/80 dark:bg-[#0D0C0B]/70 text-[#181512] dark:text-[#F5F2EB]'
            }`}
          >
            <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic('select');
              onToggleCompare(product.id);
            }}
            aria-label={isCompared ? 'Убрать из сравнения' : 'Сравнить модель'}
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full backdrop-blur-md transition-transform active:scale-90 ${
              isCompared
                ? 'bg-[#9A7B4F] text-white'
                : 'bg-[#FDFCF9]/80 dark:bg-[#0D0C0B]/70 text-[#181512] dark:text-[#F5F2EB]'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Bottom editorial gallery bar */}
        <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-2 pointer-events-none">
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-white/95 drop-shadow">
            <Images className="w-3 h-3" />
            <span className="font-mono-num">{product.photos.length}</span>
          </span>

          {previewPhotos.length > 1 && (
            <div className="flex items-center gap-1 pointer-events-auto">
              {previewPhotos.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerHaptic('select');
                    setActivePhotoIndex(i);
                  }}
                  aria-label={`Фото ${i + 1}`}
                  className="py-1.5 px-0.5 flex items-center justify-center"
                >
                  <span
                    className={`block h-[3px] rounded-full transition-all duration-200 ${
                      activePhotoIndex === i ? 'w-4 bg-[#C9A76E]' : 'w-2 bg-white/55'
                    }`}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Editorial Metadata & Pricing */}
      <div className="flex flex-col flex-1 p-3 gap-1.5">
        <div className="flex items-center gap-1.5 text-[11px] text-[#6B645A] dark:text-[#A69F95] truncate">
          <span className="truncate">{product.category}</span>
          {product.isNew && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#9A7B4F] dark:text-[#C9A76E] font-medium shrink-0">Новинка</span>
            </>
          )}
          {matchesRecommendedSize && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 dark:text-emerald-400 font-medium shrink-0">
                Ваш {recommendedSize}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onOpenDetail(product);
          }}
          className="text-left focus-visible:outline-none"
        >
          <h3 className="text-[13.5px] sm:text-[14px] leading-snug font-semibold text-[#181512] dark:text-[#F5F2EB] line-clamp-2 min-h-[2.4rem]">
            {product.title}
          </h3>
        </button>

        <p className="text-[11px] text-[#6B645A] dark:text-[#A69F95] font-mono-num truncate">
          {product.sizes.slice(0, 5).join(' · ')}
          {product.sizes.length > 5 ? '…' : ''}
        </p>

        <div className="mt-auto pt-2.5 border-t border-[#ECE6DA] dark:border-white/5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-num text-[15px] sm:text-[16px] font-semibold text-[#181512] dark:text-[#F5F2EB]">
                {displayPrice.toLocaleString('ru-RU')}₽
              </span>
              {showWholesale && product.priceRub > displayPrice && (
                <span className="font-mono-num text-[11px] line-through text-[#9A9287]">
                  {product.priceRub.toLocaleString('ru-RU')}₽
                </span>
              )}
            </div>
            {product.wholesalePriceRub && (
              <p className="text-[10px] text-[#8E6F42] dark:text-[#C9A76E] truncate">
                Опт {product.wholesalePriceRub.toLocaleString('ru-RU')}₽ ({product.wholesaleNote || `от ${product.wholesaleMinQty} шт`})
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleQuickAdd}
            aria-label={`Добавить ${product.title} в корзину`}
            className={`min-h-[42px] min-w-[42px] px-3 rounded-lg flex items-center justify-center text-xs font-semibold active:scale-95 transition-all shrink-0 ${
              addedPulse
                ? 'bg-emerald-700 text-white'
                : 'bg-[#181512] dark:bg-[#C9A76E] text-[#F5F2EB] dark:text-[#0D0C0B]'
            }`}
          >
            {addedPulse ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </motion.article>
  );
}
