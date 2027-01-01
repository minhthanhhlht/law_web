import { Alert } from '@mtdd/ui';
import type { ExpiredLawNotice } from '../types/review';

export function ExpiredLawBanner({ laws }: { laws: ExpiredLawNotice[] }) {
  if (!laws || laws.length === 0) return null;

  return (
    <Alert
      tone="warning"
      className="rounded-2xl"
      title={`Cảnh báo: Phát hiện ${laws.length} văn bản pháp luật hết hiệu lực`}
    >
      <ul className="list-disc pl-4 mt-1 space-y-0.5 text-xs">
        {laws.map((law, idx) => (
          <li key={`${law.number}-${idx}`}>
            <strong>{law.number}</strong> — {law.title}
          </li>
        ))}
      </ul>
    </Alert>
  );
}
