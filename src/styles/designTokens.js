// Shared TravelMap India design system class tokens (warm ivory, dark charcoal/brown, terracotta-orange)

export const PAGE_SHELL_CLASS = 'flex flex-col min-h-screen bg-[#F8F6F1] text-[#292521]';

export const CONTAINER_NARROW_CLASS =
  'flex-grow max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 w-full';

export const CONTAINER_WIDE_CLASS =
  'flex-grow max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 w-full';

export const CONTAINER_DASHBOARD_CLASS =
  'flex-grow max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 w-full';

export const CARD_CLASS =
  'bg-white border border-[#E9E3D9] rounded-2xl shadow-[0_2px_8px_-4px_rgba(41,37,33,0.06)]';

export const CARD_INTERACTIVE_CLASS =
  'bg-white border border-[#E9E3D9] hover:border-[#D93608]/45 rounded-2xl shadow-[0_2px_8px_-4px_rgba(41,37,33,0.06)] hover:shadow-[0_14px_32px_-12px_rgba(41,37,33,0.14)] transition-all duration-200';

export const LABEL_CLASS =
  'block text-xs font-semibold uppercase tracking-[0.08em] text-stone-600 mb-1.5';

export const INPUT_BASE_CLASS =
  'w-full h-11 px-3.5 rounded-xl border bg-white text-sm text-[#292521] placeholder:text-stone-400 transition-all duration-150 focus:outline-none focus:ring-2 disabled:opacity-60 disabled:cursor-not-allowed';

export const INPUT_CLASS = `${INPUT_BASE_CLASS} border-[#E9E3D9] hover:border-[#d6cdc0] focus:border-[#D93608] focus:ring-[#D93608]/15`;

export const INPUT_ERROR_CLASS = `${INPUT_BASE_CLASS} border-red-400 focus:border-red-600 focus:ring-red-600/15`;

export const SELECT_CLASS =
  'w-full h-10 px-3 rounded-xl border border-[#E9E3D9] bg-[#F8F6F1] hover:border-[#d6cdc0] focus:bg-white text-sm text-[#292521] focus:outline-none focus:border-[#D93608] focus:ring-2 focus:ring-[#D93608]/15 transition-colors cursor-pointer';

export const BTN_PRIMARY_CLASS =
  'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] active:from-[#C92D00] active:to-[#9F2200] disabled:opacity-60 disabled:cursor-not-allowed transition-all duration-150 shadow-xs hover:shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] focus-visible:ring-offset-2';

export const BTN_SECONDARY_CLASS =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-[#292521] bg-white border border-[#E9E3D9] hover:bg-[#F8F6F1] hover:border-[#d6cdc0] disabled:opacity-60 disabled:cursor-not-allowed transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]';

export const BADGE_ACCENT_CLASS =
  'inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#C92D00] bg-orange-50/90 border border-orange-200/80 px-2.5 py-0.5 rounded-full';

export const BADGE_NEUTRAL_CLASS =
  'inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone-600 bg-[#F3EFE6] border border-[#E9E3D9] px-2.5 py-0.5 rounded-full';

export const BADGE_SUCCESS_CLASS =
  'inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full';

export const BADGE_ERROR_CLASS =
  'inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-red-800 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full';

export const TEXTAREA_CLASS =
  'w-full px-3.5 py-2.5 rounded-xl border border-[#E9E3D9] hover:border-[#d6cdc0] bg-white text-sm text-[#292521] placeholder:text-stone-400 transition-all duration-150 focus:outline-none focus:border-[#D93608] focus:ring-2 focus:ring-[#D93608]/15 resize-y';

export const AUTH_BTN_CLASS = `${BTN_PRIMARY_CLASS} w-full h-11 shadow-[0_8px_20px_-6px_rgba(201,45,0,0.42)] hover:shadow-[0_12px_24px_-6px_rgba(201,45,0,0.52)] hover:-translate-y-[1px] active:translate-y-0`;
