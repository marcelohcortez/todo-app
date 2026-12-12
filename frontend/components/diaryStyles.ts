// Classes shared by the Diary screens. They follow the rest of the app, with two changes needed for WCAG AA
// contrast: dark text on the light purple buttons in dark mode, and no fainter grey than #646B7D / #788096.

export const card = "rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#111318]";
export const textStrong = "text-[#11131A] dark:text-[#F4F5F8]";
export const textBody = "text-[#4B5263] dark:text-[#A1A7B5]";
export const textMuted = "text-[#646B7D] dark:text-[#8A92A6]";
export const textAccent = "text-[#5E43EB] dark:text-[#A694FF]";

export const primaryButton =
  "min-h-[44px] md:min-h-[40px] px-4 rounded-xl bg-[#6E54F7] hover:bg-[#5D43E8] dark:bg-[#8B74FF] dark:hover:bg-[#9D8AFF] text-sm font-medium text-white dark:text-[#0B0C10] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-40";
export const secondaryButton =
  "min-h-[44px] md:min-h-[36px] px-3 rounded-xl border border-black/[0.1] dark:border-white/[0.1] bg-white dark:bg-[#111318] hover:bg-[#F0F2F8] dark:hover:bg-[#161922] text-xs font-medium text-[#11131A] dark:text-[#F4F5F8] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-40";
export const linkButton = `min-h-[44px] md:min-h-[32px] px-2 rounded-lg text-xs font-medium ${textAccent} hover:bg-[#6E54F7]/10 dark:hover:bg-[#8B74FF]/15 inline-flex items-center gap-1 transition-colors whitespace-nowrap`;
export const iconButton =
  "min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] flex items-center justify-center rounded-lg text-[#646B7D] dark:text-[#8A92A6] hover:text-[#11131A] dark:hover:text-[#F4F5F8] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors";
export const dangerIconButton = `${iconButton} hover:!text-[#DC2626] dark:hover:!text-[#F87171]`;

export const field =
  "w-full min-h-[44px] md:min-h-[40px] rounded-xl bg-[#F7F8FC] dark:bg-[#0B0C10] border border-black/[0.45] dark:border-white/[0.35] px-3 text-base md:text-sm text-[#11131A] dark:text-[#F4F5F8] placeholder:text-[#646B7D] dark:placeholder:text-[#8A92A6] focus:border-[#6E54F7] dark:focus:border-[#8B74FF]";
export const label = `block text-xs font-medium mb-1.5 ${textBody}`;
