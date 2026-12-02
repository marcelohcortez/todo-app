import { Fragment } from "react";

interface TaskTextProps {
  text: string;
  done?: boolean;
}

const URL_REGEX = /(https?:\/\/[^\s]+)/g;

// Task text, with links made clickable. Completed tasks are struck through.
export function TaskText({ text, done = false }: TaskTextProps) {
  const parts = text.split(URL_REGEX);

  return (
    <p
      className={`text-[14.5px] leading-[1.55] break-words whitespace-pre-wrap ${
        done
          ? "line-through text-[#8D95A7] dark:text-[#6B7280]"
          : "text-[#11131A] dark:text-[#F3F4F6]"
      }`}
    >
      {parts.map((part, idx) => {
        if (/^https?:\/\//.test(part)) {
          return (
            <a
              key={idx}
              href={part}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className={`underline underline-offset-3 transition-colors break-all ${
                done
                  ? "decoration-black/15 dark:decoration-white/15 text-[#8D95A7] dark:text-[#6B7280]"
                  : "decoration-[#6E54F7]/30 dark:decoration-white/20 text-[#5E43EB] hover:text-[#4C32D6] hover:decoration-[#5E43EB] dark:text-[#C4B8FF] dark:hover:text-[#DDD6FE] dark:hover:decoration-[#8B74FF]"
              }`}
            >
              {part}
            </a>
          );
        }
        return <Fragment key={idx}>{part}</Fragment>;
      })}
    </p>
  );
}
