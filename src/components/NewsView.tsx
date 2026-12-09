import { AnimatePresence, motion } from 'motion/react';
import { ExternalLink, Eye, Film, MessageSquareHeart, Newspaper, X } from 'lucide-react';
import { useState } from 'react';
import type { NewsPost } from '../types/store';
import { openExternalUrl, triggerHaptic } from '../utils/telegram';
import { SmartImage } from './SmartImage';

interface NewsViewProps {
  news: NewsPost[];
  channelUrl: string;
  brandAvatar: string;
}

export function NewsView({ news, channelUrl, brandAvatar }: NewsViewProps) {
  const [filterKind, setFilterKind] = useState<'all' | 'review' | 'news' | 'lookbook'>('all');
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);

  const filtered = news.filter((item) => (filterKind === 'all' ? true : item.kind === filterKind));

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('ru-RU', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return '';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src={brandAvatar}
            alt="Rasim Shop"
            className="w-11 h-11 rounded-full object-cover border border-[#B5915B]/50 shrink-0"
          />
          <div>
            <p className="text-xs font-medium text-[#8E6F42] dark:text-[#C9A76E]">
              Прямой поток @muham7827
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#181512] dark:text-[#F5F2EB]">
              Новости и отзывы
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openExternalUrl(channelUrl)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#181512] dark:text-[#C9A76E] whitespace-nowrap shrink-0 min-h-[44px]"
        >
          Открыть канал <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#EAE4D8] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10 overflow-x-auto no-scrollbar">
        {[
          { id: 'all', label: 'Всё подряд' },
          { id: 'review', label: 'Отзывы клиентов' },
          { id: 'lookbook', label: 'Видео-обзоры' },
          { id: 'news', label: 'Объявления' },
        ].map((tab) => {
          const active = filterKind === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                triggerHaptic('select');
                setFilterKind(tab.id as typeof filterKind);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#FDFCF9] dark:bg-[#26231F] text-[#181512] dark:text-[#F5F2EB] shadow-sm'
                  : 'text-[#6B645A] dark:text-[#A69F95]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 rounded-xl bg-[#FDFCF9] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10 text-center space-y-2">
          <Newspaper className="w-8 h-8 mx-auto text-[#B5915B]" />
          <p className="text-sm font-medium text-[#181512] dark:text-[#F5F2EB]">
            В этой категории пока нет публикаций
          </p>
          <p className="text-xs text-[#6B645A] dark:text-[#A69F95]">
            Все новые отзывы и новости из Telegram-канала появятся здесь автоматически.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((post, idx) => (
            <motion.article
              key={post.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: Math.min(idx * 0.05, 0.2) }}
              className="rounded-xl bg-[#FDFCF9] dark:bg-[#161412] border border-[#E5DFD3] dark:border-white/10 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[#6B645A] dark:text-[#A69F95]">
                <div className="flex items-center gap-1.5 min-w-0">
                  {post.kind === 'review' ? (
                    <MessageSquareHeart className="w-4 h-4 text-[#B5915B] shrink-0" />
                  ) : post.kind === 'lookbook' ? (
                    <Film className="w-4 h-4 text-[#181512] dark:text-[#C9A76E] shrink-0" />
                  ) : (
                    <Newspaper className="w-4 h-4 text-[#181512] dark:text-[#C9A76E] shrink-0" />
                  )}
                  <span className="font-medium text-[#181512] dark:text-[#F5F2EB] truncate">
                    {post.kind === 'review'
                      ? 'Отзывы покупателей'
                      : post.kind === 'lookbook'
                      ? 'Живой обзор'
                      : 'Новость магазина'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="shrink-0">{formatDate(post.publishedAt)}</span>
                </div>
                {post.views && (
                  <span className="inline-flex items-center gap-1 font-mono-num shrink-0">
                    <Eye className="w-3.5 h-3.5" />
                    {post.views}
                  </span>
                )}
              </div>

              <h3 className="text-base font-semibold text-[#181512] dark:text-[#F5F2EB]">
                {post.title}
              </h3>

              <p className="text-sm leading-relaxed whitespace-pre-line text-[#3E3933] dark:text-[#C5BEB3]">
                {post.body}
              </p>

              {post.photos.length > 0 && (
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {post.photos.slice(0, 6).map((photo, pIdx) => (
                    <button
                      key={pIdx}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setLightboxPhoto(photo);
                      }}
                      className="relative aspect-[3/4] rounded-lg overflow-hidden group"
                    >
                      <SmartImage src={photo} alt={`${post.title} ${pIdx + 1}`} className="w-full h-full" />
                      {pIdx === 5 && post.photos.length > 6 && (
                        <div className="absolute inset-0 bg-black/55 flex items-center justify-center text-white font-mono-num text-sm font-semibold">
                          +{post.photos.length - 6}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              )}

              <div className="pt-2 border-t border-[#ECE6DA] dark:border-white/5 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-3 text-[#5C554C] dark:text-[#C5BEB3]">
                  {post.reactions.map((r, rIdx) => (
                    <span key={rIdx} className="font-mono-num">
                      {r.emoji} {r.count}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => openExternalUrl(post.postUrl)}
                  className="inline-flex items-center gap-1 font-medium text-[#181512] dark:text-[#C9A76E]"
                >
                  Оригинал в ТГ <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </motion.article>
          ))}
        </div>
      )}

      <AnimatePresence>
        {lightboxPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxPhoto(null)}
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              aria-label="Закрыть фото"
              className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-full bg-white/15 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxPhoto}
              alt="Просмотр фото отзыва"
              referrerPolicy="no-referrer"
              className="max-h-[85dvh] max-w-full rounded-xl object-contain"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
