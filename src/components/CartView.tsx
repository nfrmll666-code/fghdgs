import { motion } from 'motion/react';
import { CheckCircle2, Copy, MessageCircle, Send, ShoppingBag, Trash2, Truck } from 'lucide-react';
import { useState } from 'react';
import type { CartItem, OrderResponse, OrderSubmission } from '../types/store';
import { openExternalUrl, triggerHaptic } from '../utils/telegram';
import { SmartImage } from './SmartImage';

interface CartViewProps {
  items: CartItem[];
  pricingMode: 'retail' | 'wholesale';
  onUpdateQty: (productId: string, size: string, delta: number) => void;
  onRemoveItem: (productId: string, size: string) => void;
  onClearCart: () => void;
  onGoToCatalog: () => void;
}

const DELIVERY_OPTIONS: OrderSubmission['deliveryMethod'][] = [
  'Самовывоз Садовод (24 линия, пав. 42)',
  'СДЭК',
  'ПЭК',
  'Почта России',
  'Деловые Линии',
  'КИТ',
  'Энергия',
];

export function CartView({
  items,
  pricingMode,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onGoToCatalog,
}: CartViewProps) {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<OrderSubmission['deliveryMethod']>('СДЭК');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<OrderResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const totals = items.reduce(
    (acc, item) => {
      const useWholesale =
        item.wholesalePriceRub !== null &&
        (pricingMode === 'wholesale' || item.quantity >= item.wholesaleMinQty);
      const unitPrice =
        useWholesale && item.wholesalePriceRub ? item.wholesalePriceRub : item.priceRub;
      acc.total += unitPrice * item.quantity;
      acc.retailBaseline += item.priceRub * item.quantity;
      acc.units += item.quantity;
      return acc;
    },
    { total: 0, retailBaseline: 0, units: 0 }
  );

  const wholesaleSavings = Math.max(0, totals.retailBaseline - totals.total);

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || submitting) return;
    setSubmitting(true);
    triggerHaptic('medium');

    try {
      const res = await fetch('/api/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          phone,
          city,
          deliveryMethod,
          comment,
          pricingMode,
          items,
        } satisfies OrderSubmission),
      });
      if (!res.ok) throw new Error('Order failed');
      const data = (await res.json()) as OrderResponse;
      setReceipt(data);
      triggerHaptic('success');
    } catch {
      const msg = items
        .map((i) => `${i.title} (${i.size}) × ${i.quantity} шт`)
        .join('\n');
      const encoded = encodeURIComponent(`Заказ Rasim Shop:\n${msg}`);
      setReceipt({
        orderCode: 'RS-OFFLINE',
        totalRub: totals.total,
        savingsRub: wholesaleSavings,
        formattedMessage: msg,
        telegramUrl: `https://t.me/Rasim2778?text=${encoded}`,
        whatsappUrl: `https://wa.me/79997280119?text=${encoded}`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="rounded-xl bg-[#FDFCF9] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10 p-5 space-y-5"
      >
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-mono-num text-[#8E6F42] dark:text-[#C9A76E]">
              Заявка {receipt.orderCode} сформирована
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#181512] dark:text-[#F5F2EB]">
              Отправьте менеджеру для резерва
            </h2>
            <p className="text-xs text-[#6B645A] dark:text-[#A69F95] mt-1">
              Сумма заказа:{' '}
              <strong className="font-mono-num">{receipt.totalRub.toLocaleString('ru-RU')}₽</strong>
              {receipt.savingsRub > 0
                ? ` · Оптовая выгода ${receipt.savingsRub.toLocaleString('ru-RU')}₽`
                : ''}
            </p>
          </div>
        </div>

        <pre className="p-3.5 rounded-lg bg-[#F4F1EA] dark:bg-[#0D0C0B] border border-[#E5DFD3] dark:border-white/10 text-xs font-mono-num whitespace-pre-wrap text-[#3E3933] dark:text-[#C5BEB3] max-h-60 overflow-y-auto">
          {receipt.formattedMessage}
        </pre>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => openExternalUrl(receipt.telegramUrl)}
            className="h-12 rounded-lg bg-[#181512] dark:bg-[#C9A76E] text-[#F5F2EB] dark:text-[#0D0C0B] font-semibold text-sm flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            Отправить в Telegram @Rasim2778
          </button>
          <button
            type="button"
            onClick={() => openExternalUrl(receipt.whatsappUrl)}
            className="h-12 rounded-lg bg-emerald-800 text-white font-semibold text-sm flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            Отправить в WhatsApp
          </button>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#ECE6DA] dark:border-white/5 text-xs">
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(receipt.formattedMessage);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              } catch {
                // ignore clipboard failure
              }
            }}
            className="inline-flex items-center gap-1.5 font-medium text-[#181512] dark:text-[#C9A76E]"
          >
            <Copy className="w-3.5 h-3.5" />
            {copied ? 'Скопировано' : 'Скопировать текст заказа'}
          </button>

          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              onClearCart();
              onGoToCatalog();
            }}
            className="text-[#6B645A] dark:text-[#A69F95] hover:text-[#181512] dark:hover:text-white"
          >
            Новый заказ
          </button>
        </div>
      </motion.div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl bg-[#FDFCF9] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10 p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-xl bg-[#F4F1EA] dark:bg-[#0D0C0B] flex items-center justify-center text-[#B5915B]">
          <ShoppingBag className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-[#181512] dark:text-[#F5F2EB]">
            Корзина пока пуста
          </h2>
          <p className="text-xs text-[#6B645A] dark:text-[#A69F95] max-w-xs mx-auto">
            Добавляйте модели из витрины: при заказе от оптового порога цена пересчитается автоматически.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToCatalog}
          className="min-h-[44px] px-6 rounded-lg bg-[#181512] dark:bg-[#C9A76E] text-[#F5F2EB] dark:text-[#0D0C0B] text-xs font-semibold"
        >
          Перейти в витрину
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmitOrder} className="space-y-5">
      <div className="flex items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[#8E6F42] dark:text-[#C9A76E]">
            {totals.units} шт · {pricingMode === 'wholesale' ? 'Оптовый расчёт' : 'Авто-опт от порога'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#181512] dark:text-[#F5F2EB]">
            Оформление заказа
          </h2>
        </div>
        <button
          type="button"
          onClick={onClearCart}
          className="text-xs font-medium text-[#6B645A] dark:text-[#A69F95] hover:text-rose-600 min-h-[44px]"
        >
          Очистить
        </button>
      </div>

      <div className="space-y-2.5">
        {items.map((item) => {
          const isWholesale =
            item.wholesalePriceRub !== null &&
            (pricingMode === 'wholesale' || item.quantity >= item.wholesaleMinQty);
          const unitPrice =
            isWholesale && item.wholesalePriceRub ? item.wholesalePriceRub : item.priceRub;

          return (
            <div
              key={`${item.productId}-${item.size}`}
              className="flex gap-3 p-3 rounded-xl bg-[#FDFCF9] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10"
            >
              <div className="w-20 h-24 rounded-lg overflow-hidden shrink-0">
                <SmartImage src={item.photo} alt={item.title} className="w-full h-full" />
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#181512] dark:text-[#F5F2EB] truncate">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#6B645A] dark:text-[#A69F95] font-mono-num">
                      Размер: {item.size} · {item.sku}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.productId, item.size)}
                    aria-label="Удалить позицию"
                    className="p-2 text-[#9A9287] hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2">
                  <div>
                    <span className="font-mono-num text-sm font-bold text-[#181512] dark:text-[#C9A76E]">
                      {(unitPrice * item.quantity).toLocaleString('ru-RU')}₽
                    </span>
                    <span className="ml-1.5 text-[11px] font-mono-num text-[#6B645A] dark:text-[#A69F95]">
                      ({unitPrice}₽/шт{isWholesale ? ' опт' : ''})
                    </span>
                  </div>

                  <div className="flex items-center rounded-lg border border-[#E5DFD3] dark:border-white/15 bg-[#F4F1EA] dark:bg-[#0D0C0B] h-9">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('select');
                        onUpdateQty(item.productId, item.size, -1);
                      }}
                      className="w-8 h-full flex items-center justify-center text-sm font-semibold"
                    >
                      −
                    </button>
                    <span className="w-7 text-center font-mono-num text-xs font-semibold">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('select');
                        onUpdateQty(item.productId, item.size, 1);
                      }}
                      className="w-8 h-full flex items-center justify-center text-sm font-semibold"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl bg-[#FDFCF9] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10 p-4 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#181512] dark:text-[#F5F2EB]">
          <Truck className="w-4 h-4 text-[#B5915B]" />
          Способ получения и контакты
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs">
            <span className="text-[#5C554C] dark:text-[#C5BEB3]">Ваше имя</span>
            <input
              type="text"
              required
              placeholder="Например, Алина"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg bg-[#F4F1EA] dark:bg-[#0D0C0B] border border-[#E5DFD3] dark:border-white/10 text-sm text-[#181512] dark:text-[#F5F2EB] focus:outline-none focus:border-[#B5915B]"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-[#5C554C] dark:text-[#C5BEB3]">Телефон или @username</span>
            <input
              type="text"
              required
              placeholder="+7 999 000-00-00"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg bg-[#F4F1EA] dark:bg-[#0D0C0B] border border-[#E5DFD3] dark:border-white/10 text-sm text-[#181512] dark:text-[#F5F2EB] focus:outline-none focus:border-[#B5915B]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs">
            <span className="text-[#5C554C] dark:text-[#C5BEB3]">Транспортная компания / Самовывоз</span>
            <select
              value={deliveryMethod}
              onChange={(e) =>
                setDeliveryMethod(e.target.value as OrderSubmission['deliveryMethod'])
              }
              className="w-full h-11 px-3 rounded-lg bg-[#F4F1EA] dark:bg-[#0D0C0B] border border-[#E5DFD3] dark:border-white/10 text-sm text-[#181512] dark:text-[#F5F2EB] focus:outline-none focus:border-[#B5915B]"
            >
              {DELIVERY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-[#5C554C] dark:text-[#C5BEB3]">Город доставки</span>
            <input
              type="text"
              placeholder="Москва / Казань / Екатеринбург"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg bg-[#F4F1EA] dark:bg-[#0D0C0B] border border-[#E5DFD3] dark:border-white/10 text-sm text-[#181512] dark:text-[#F5F2EB] focus:outline-none focus:border-[#B5915B]"
            />
          </label>
        </div>

        <label className="space-y-1 text-xs block">
          <span className="text-[#5C554C] dark:text-[#C5BEB3]">Комментарий по цветам или упаковке</span>
          <input
            type="text"
            placeholder="Например: чёрный и бежевый цвет, без замен"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="w-full h-11 px-3.5 rounded-lg bg-[#F4F1EA] dark:bg-[#0D0C0B] border border-[#E5DFD3] dark:border-white/10 text-sm text-[#181512] dark:text-[#F5F2EB] focus:outline-none focus:border-[#B5915B]"
          />
        </label>
      </div>

      <div className="rounded-xl bg-[#181512] dark:bg-[#1E1B18] text-[#F5F2EB] border border-white/10 p-4 space-y-3">
        <div className="flex items-center justify-between text-xs text-white/75">
          <span>Итого к оплате ({totals.units} шт)</span>
          {wholesaleSavings > 0 && (
            <span className="text-[#C9A76E] font-medium">
              Выгода оптом: −{wholesaleSavings.toLocaleString('ru-RU')}₽
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono-num text-2xl font-bold text-[#F5F2EB]">
            {totals.total.toLocaleString('ru-RU')}₽
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="h-12 px-6 rounded-lg bg-[#C9A76E] text-[#0D0C0B] font-semibold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Формируем…' : 'Оформить заказ'}
          </button>
        </div>
      </div>
    </form>
  );
}
