import { Accordion, Badge } from '@mtdd/ui';
import type { RagStep } from '../types/review';

export function RagLogPanel({ steps }: { steps: RagStep[] }) {
  if (!steps || steps.length === 0) return null;

  return (
    <Accordion
      items={[
        {
          id: 'rag-steps',
          title: `Cách tìm căn cứ pháp lý (${steps.length} nguồn)`,
          content: (
            <div className="space-y-2 text-xs">
              {steps.map((s, idx) => (
                <div key={idx} className="flex items-start justify-between gap-2 border-b border-zinc-200/80 dark:border-zinc-800 pb-1.5 last:border-b-0">
                  <div>
                    <div className="font-medium">
                      {s.number} — {s.title}
                    </div>
                    {s.article && <div className="opacity-70">{s.article}</div>}
                  </div>
                  <Badge tone={s.eff_status === 0 ? 'danger' : 'success'}>
                    {s.eff_status === 0 ? 'Hết hiệu lực' : 'Còn hiệu lực'}
                  </Badge>
                </div>
              ))}
            </div>
          ),
        },
      ]}
    />
  );
}
