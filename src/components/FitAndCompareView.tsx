import { motion } from 'motion/react';
import { Calculator, Check, Ruler, Scale, Sparkles, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ProductItem } from '../types/store';
import { triggerHaptic } from '../utils/telegram';
import { SmartImage } from './SmartImage';

interface FitAndCompareViewProps {
  products: ProductItem[];
  compareIds: string[];
  recommendedSize: string | null;
  onSetRecommendedSize: (size: string | null) => void;
  onFilterBySize: (size: string) => void;
  onRemoveCompare: (id: string) => void;
  onOpenProduct: (product: ProductItem) => void;
}

export function FitAndCompareView({
  products,
  compareIds,
  recommendedSize,
  onSetRecommendedSize,
  onFilterBySize,
  onRemoveCompare,
  onOpenProduct,
}: FitAndCompareViewProps) {
  const [chestCm, setChestCm] = useState(92);
  const [waistCm, setWaistCm] = useState(74);
  const [hipsCm, setHipsCm] = useState(98);
  const [fitPreference, setFitPreference] = useState<'fitted' | 'oversize'>('fitted');

  const [calcUnitCost, setCalcUnitCost] = useState(1500);
  const [calcQty, setCalcQty] = useState(10);
  const [calcMarkupPct, setCalcMarkupPct] = useState(65);

  const computedFit = useMemo(() => {
    const chestSize = Math.round(chestCm / 2);
    const hipSize = Math.round((hipsCm - 6) / 2);
    let rawRu = Math.max(chestSize, hipSize);
    if (fitPreference === 'oversize') rawRu += 2;
    const clamped = Math.max(40, Math.min(56, Math.round(rawRu / 2) * 2));

    const intlMap: Record<number, string> = {
      40: 'XS',
      42: 'S',
      44: 'S / M',
      46: 'M',
      48: 'L',
      50: 'XL',
      52: 'XXL',
      54: '2XL',
      56: '3XL',
    };

    const matchingCount = products.filter((p) =>
      p.sizes.some((s) => s.includes(String(clamped)) || s.includes('Единый'))
    ).length;

    return {
      ru: String(clamped),
      intl: intlMap[clamped] || 'M',
      matchingCount,
    };
  }, [chestCm, hipsCm, fitPreference, products]);

  const comparedProducts = useMemo(
    () => products.filter((p) => compareIds.includes(p.id)),
    [products, compareIds]
  );

  const calcRetailPrice = Math.round((calcUnitCost * (1 + calcMarkupPct / 100)) / 10) * 10;
  const calcTotalInvestment = calcUnitCost * calcQty;
  const calcTotalRevenue = calcRetailPrice * calcQty;
  const calcNetProfit = calcTotalRevenue - calcTotalInvestment;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#8E6F42] dark:text-[#C9A76E]">
          Персональные инструменты бутика
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#181512] dark:text-[#F5F2EB]">
          Подбор размера, сравнение и опт
        </h2>
      </div>

      {/* 1. Smart Size & Fit Assistant */}
      <section className="rounded-xl bg-[#FDFCF9] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10 p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-lg bg-[#181512] dark:bg-[#C9A76E]/15 text-[#C9A76E] flex items-center justify-center shrink-0">
              <Ruler className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#181512] dark:text-[#F5F2EB]">
                Умный подбор размера
              </h3>
              <p className="text-xs text-[#6B645A] dark:text-[#A69F95]">
                Точный российский размер под лекала фабрики
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className="font-mono-num text-2xl font-bold text-[#181512] dark:text-[#C9A76E]">
              {computedFit.ru}
            </span>
            <span className="block text-[11px] font-mono-num text-[#6B645A] dark:text-[#A69F95]">
              {computedFit.intl}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-[#5C554C] dark:text-[#C5BEB3]">Обхват груди</span>
              <span className="font-mono-num font-semibold text-[#181512] dark:text-[#F5F2EB]">
                {chestCm} см
              </span>
            </div>
            <input
              type="range"
              min={78}
              max={118}
              value={chestCm}
              onChange={(e) => setChestCm(Number(e.target.value))}
              className="w-full accent-[#181512] dark:accent-[#C9A76E]"
            />
          </label>

          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-[#5C554C] dark:text-[#C5BEB3]">Обхват талии</span>
              <span className="font-mono-num font-semibold text-[#181512] dark:text-[#F5F2EB]">
                {waistCm} см
              </span>
            </div>
            <input
              type="range"
              min={58}
              max={102}
              value={waistCm}
              onChange={(e) => setWaistCm(Number(e.target.value))}
              className="w-full accent-[#181512] dark:accent-[#C9A76E]"
            />
          </label>

          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-[#5C554C] dark:text-[#C5BEB3]">Обхват бёдер</span>
              <span className="font-mono-num font-semibold text-[#181512] dark:text-[#F5F2EB]">
                {hipsCm} см
              </span>
            </div>
            <input
              type="range"
              min={84}
              max={124}
              value={hipsCm}
              onChange={(e) => setHipsCm(Number(e.target.value))}
              className="w-full accent-[#181512] dark:accent-[#C9A76E]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#ECE6DA] dark:border-white/5">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F4F1EA] dark:bg-[#0D0C0B] border border-[#E5DFD3] dark:border-white/10">
            {[
              { id: 'fitted', label: 'По фигуре' },
              { id: 'oversize', label: 'Свободно / Оверсайз' },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  triggerHaptic('select');
                  setFitPreference(mode.id as 'fitted' | 'oversize');
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  fitPreference === mode.id
                    ? 'bg-[#FDFCF9] dark:bg-[#26231F] text-[#181512] dark:text-[#F5F2EB] shadow-sm'
                    : 'text-[#6B645A] dark:text-[#A69F95]'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {recommendedSize === computedFit.ru ? (
              <button
                type="button"
                onClick={() => onSetRecommendedSize(null)}
                className="min-h-[44px] px-4 rounded-lg border border-[#E5DFD3] dark:border-white/15 text-xs font-medium text-[#5C554C] dark:text-[#C5BEB3]"
              >
                Сбросить ({recommendedSize})
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('success');
                onSetRecommendedSize(computedFit.ru);
                onFilterBySize(computedFit.ru);
              }}
              className="min-h-[44px] px-4 rounded-lg bg-[#181512] dark:bg-[#C9A76E] text-[#F5F2EB] dark:text-[#0D0C0B] text-xs font-semibold inline-flex items-center gap-1.5 active:scale-95 transition-transform"
            >
              <Check className="w-4 h-4" />
              Показать {computedFit.matchingCount} моделей ({computedFit.ru})
            </button>
          </div>
        </div>
      </section>

      {/* 2. Side-by-Side Comparison */}
      <section className="rounded-xl bg-[#FDFCF9] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10 p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-lg bg-[#B5915B]/15 text-[#9A7B4F] dark:text-[#C9A76E] flex items-center justify-center shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#181512] dark:text-[#F5F2EB]">
                Сравнение моделей
              </h3>
              <p className="text-xs text-[#6B645A] dark:text-[#A69F95]">
                Нажмите на иконку весов на любой карточке товара в витрине
              </p>
            </div>
          </div>
          <span className="font-mono-num text-xs text-[#6B645A] dark:text-[#A69F95]">
            {comparedProducts.length} / 3
          </span>
        </div>

        {comparedProducts.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#6B645A] dark:text-[#A69F95] border border-dashed border-[#E5DFD3] dark:border-white/10 rounded-lg">
            Пока не выбрано ни одной модели для сравнения. Добавьте 2–3 позиции с витрины.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {comparedProducts.map((item) => (
              <motion.div
                key={item.id}
                layout
                className="rounded-lg border border-[#E5DFD3] dark:border-white/10 bg-[#F4F1EA]/70 dark:bg-[#0D0C0B]/60 overflow-hidden flex flex-col"
              >
                <div className="relative aspect-[3/4]">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(item)}
                    className="w-full h-full block"
                  >
                    <SmartImage src={item.photos[0]} alt={item.title} className="w-full h-full" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveCompare(item.id)}
                    aria-label="Убрать из сравнения"
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="p-2.5 space-y-1.5 text-xs flex-1 flex flex-col">
                  <p className="font-semibold text-[#181512] dark:text-[#F5F2EB] line-clamp-2">
                    {item.title}
                  </p>
                  <div className="pt-1 border-t border-[#E5DFD3] dark:border-white/10 space-y-1 mt-auto">
                    <div className="flex justify-between">
                      <span className="text-[#6B645A] dark:text-[#A69F95]">Розница</span>
                      <span className="font-mono-num font-semibold text-[#181512] dark:text-[#F5F2EB]">
                        {item.priceRub}₽
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B645A] dark:text-[#A69F95]">Опт</span>
                      <span className="font-mono-num font-semibold text-[#8E6F42] dark:text-[#C9A76E]">
                        {item.wholesalePriceRub ? `${item.wholesalePriceRub}₽` : 'По запросу'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-1">
                      <span className="text-[#6B645A] dark:text-[#A69F95]">Ткань</span>
                      <span className="truncate text-right text-[#181512] dark:text-[#F5F2EB]">
                        {item.fabric || '—'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-1">
                      <span className="text-[#6B645A] dark:text-[#A69F95]">Размеры</span>
                      <span className="font-mono-num truncate text-right text-[#181512] dark:text-[#F5F2EB]">
                        {item.sizes[0]}–{item.sizes[item.sizes.length - 1]}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Wholesale Profit Calculator */}
      <section className="rounded-xl bg-[#FDFCF9] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10 p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-lg bg-[#181512] dark:bg-[#C9A76E]/15 text-[#C9A76E] flex items-center justify-center shrink-0">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[#181512] dark:text-[#F5F2EB]">
              Калькулятор маржи для оптовиков
            </h3>
            <p className="text-xs text-[#6B645A] dark:text-[#A69F95]">
              Рассчитайте закупку на Садоводе и чистую прибыль с партии
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-[#5C554C] dark:text-[#C5BEB3]">Цена закупки</span>
              <span className="font-mono-num font-semibold text-[#181512] dark:text-[#F5F2EB]">
                {calcUnitCost}₽
              </span>
            </div>
            <input
              type="range"
              min={300}
              max={4000}
              step={100}
              value={calcUnitCost}
              onChange={(e) => setCalcUnitCost(Number(e.target.value))}
              className="w-full accent-[#181512] dark:accent-[#C9A76E]"
            />
          </label>

          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-[#5C554C] dark:text-[#C5BEB3]">Партия (шт)</span>
              <span className="font-mono-num font-semibold text-[#181512] dark:text-[#F5F2EB]">
                {calcQty} шт
              </span>
            </div>
            <input
              type="range"
              min={3}
              max={60}
              step={1}
              value={calcQty}
              onChange={(e) => setCalcQty(Number(e.target.value))}
              className="w-full accent-[#181512] dark:accent-[#C9A76E]"
            />
          </label>

          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-[#5C554C] dark:text-[#C5BEB3]">Ваша наценка</span>
              <span className="font-mono-num font-semibold text-[#181512] dark:text-[#F5F2EB]">
                +{calcMarkupPct}%
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={200}
              step={5}
              value={calcMarkupPct}
              onChange={(e) => setCalcMarkupPct(Number(e.target.value))}
              className="w-full accent-[#181512] dark:accent-[#C9A76E]"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2.5 pt-2">
          <div className="p-3 rounded-lg bg-[#F4F1EA] dark:bg-[#0D0C0B] border border-[#E5DFD3] dark:border-white/10">
            <span className="text-[11px] text-[#6B645A] dark:text-[#A69F95] block">Закуп</span>
            <span className="font-mono-num text-sm sm:text-base font-bold text-[#181512] dark:text-[#F5F2EB]">
              {calcTotalInvestment.toLocaleString('ru-RU')}₽
            </span>
          </div>
          <div className="p-3 rounded-lg bg-[#F4F1EA] dark:bg-[#0D0C0B] border border-[#E5DFD3] dark:border-white/10">
            <span className="text-[11px] text-[#6B645A] dark:text-[#A69F95] block">
              Розница (~{calcRetailPrice}₽)
            </span>
            <span className="font-mono-num text-sm sm:text-base font-bold text-[#181512] dark:text-[#F5F2EB]">
              {calcTotalRevenue.toLocaleString('ru-RU')}₽
            </span>
          </div>
          <div className="p-3 rounded-lg bg-[#181512] dark:bg-[#C9A76E]/15 border border-[#181512] dark:border-[#C9A76E]/30">
            <span className="text-[11px] text-[#C9A76E] flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Прибыль
            </span>
            <span className="font-mono-num text-sm sm:text-base font-bold text-[#F5F2EB] dark:text-[#C9A76E]">
              +{calcNetProfit.toLocaleString('ru-RU')}₽
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
