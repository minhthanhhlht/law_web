import { useEffect, useState } from 'react';
import { Badge, Button, Checkbox, Dialog, SearchInput } from '@mtdd/ui';
import { searchLawTrackingApi } from '../api/lawApi';
import type { LawDocumentItem } from '../api/adminApi';

interface FocusLawModalProps {
  open: boolean;
  onClose: () => void;
  selected: string[];
  onChange: (next: string[]) => void;
}

export function FocusLawModal({ open, onClose, selected, onChange }: FocusLawModalProps) {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<LawDocumentItem[]>([]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      searchLawTrackingApi({ q: query.trim(), page_size: 20 })
        .then((res) => setItems(res.items))
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [open, query]);

  function toggleLaw(number: string, checked: boolean) {
    if (checked) {
      if (!selected.includes(number)) onChange([...selected, number]);
    } else {
      onChange(selected.filter((n) => n !== number));
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Chọn văn bản pháp luật áp dụng"
      description="AI sẽ ưu tiên tra cứu và đối chiếu các văn bản bạn chọn."
      size="md"
    >
      <div className="space-y-4">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Tìm theo số hiệu hoặc tên văn bản..."
        />

        <div className="max-h-72 overflow-y-auto space-y-2">
          {items.map((doc) => (
            <div
              key={doc.id}
              className="rounded-lg border p-2.5 flex items-center justify-between gap-2"
            >
              <Checkbox
                checked={selected.includes(doc.number)}
                onChange={(checked) => toggleLaw(doc.number, checked)}
                label={`${doc.number} — ${doc.title}`}
                description={doc.agency}
              />
              <Badge tone={doc.eff_status === 1 ? 'success' : 'danger'}>
                {doc.eff_status === 1 ? 'Còn hiệu lực' : 'Hết hiệu lực'}
              </Badge>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-2">
          <Button variant="ghost" size="sm" onClick={() => onChange([])}>
            Bỏ chọn tất cả
          </Button>
          <Button onClick={onClose}>Xong ({selected.length})</Button>
        </div>
      </div>
    </Dialog>
  );
}
