import { motion } from 'framer-motion';
import { band, cx } from '@/utils/labels';

const FILL = { good: 'bg-good', fair: 'bg-accent', low: 'bg-warn' };

/**
 * The ten-notch scale. Every score in the product is drawn this way, so a 7
 * looks the same on a question, a skill and a whole interview.
 */
export function ScoreScale({ score, size = 'md', animate = false, className }: { score: number | null; size?: 'sm' | 'md' | 'lg'; animate?: boolean; className?: string }) {
  const filled = score === null ? 0 : Math.round(score);
  const dims = { sm: 'h-2 gap-[2px]', md: 'h-3 gap-[3px]', lg: 'h-6 gap-1' }[size];
  return (
    <div role="img" aria-label={score === null ? 'Not scored' : `${score.toFixed(1)} out of 10`} className={cx('flex', dims, className ?? 'w-28')}>
      {Array.from({ length: 10 }, (_, i) => {
        const on = i < filled;
        const color = on ? FILL[band(score ?? 0)] : 'bg-notch';
        return animate && on ? (
          <motion.span
            key={i}
            initial={{ scaleY: 0.25, opacity: 0.3 }}
            animate={{ scaleY: 1, opacity: 1 }}
            transition={{ delay: 0.05 * i, duration: 0.25, ease: 'easeOut' }}
            className={cx('flex-1 rounded-[1.5px] transition-colors duration-300', color)}
          />
        ) : (
          <span key={i} className={cx('flex-1 rounded-[1.5px] transition-colors duration-300', color)} />
        );
      })}
    </div>
  );
}
export function ScoreRow({ label, score, note }: { label: string; score: number | null; note?: string }) {
  return (
    <div className="flex items-center gap-4 py-2">
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm">{label}</div>
        {note && <div className="text-[0.8125rem] text-mute">{note}</div>}
      </div>
      <ScoreScale score={score} size="sm" className="w-24 sm:w-32" />
      <span className="nums w-8 text-right text-sm font-medium">{score === null ? <span className="text-mute">n/a</span> : score.toFixed(1)}</span>
    </div>
  );
}
