import { TrendChart } from '@/components/charts';
import { cx, signed } from '@/utils/labels';
import { SKILLS, TREND } from './samples';

export function ProgressShowcase() {
  return (
    <div className="grid items-center gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
      <div>
        <h2 className="text-[2rem] leading-[1.12] tracking-[-0.03em] sm:text-[2.625rem]">Watch the gap close</h2>
        <p className="mt-4 text-lg text-mute">Every scored answer counts toward a skill. After a few interviews you can see which ones are moving, and which need another look.</p>
        <table className="mt-8 w-full text-[0.9375rem]">
          <caption className="sr-only">Example change by skill</caption>
          <tbody>
            {SKILLS.map((s) => (
              <tr key={s.skill} className="border-t border-line">
                <th scope="row" className="py-3 text-left font-normal">{s.skill}</th>
                <td className="nums py-3 text-right font-medium">{s.average.toFixed(1)}</td>
                <td className={cx('nums w-20 py-3 text-right', s.change! > 0 ? 'text-good' : 'text-warn')}>{signed(s.change!)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figure>
        <TrendChart points={TREND} height={340} />
        <figcaption className="mt-4 text-[0.8125rem] text-mute">Example: seven practice interviews over one month.</figcaption>
      </figure>
    </div>
  );
}
