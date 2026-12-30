import { useState } from 'react';
import {
  Button,
  Dialog,
  Field,
  FilterBar,
  SegmentedControl,
  Textarea,
} from '@mtdd/ui';

interface PreAnalysisModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  onStart: (options: {
    prompt: string;
    quality: 'basic' | 'advanced';
    focusLaws: string[];
  }) => void;
}

const LAW_OPTIONS = [
  { value: '91/2015/QH13', label: 'Bộ luật Dân sự 2015' },
  { value: '36/2005/QH11', label: 'Luật Thương mại 2005' },
  { value: '59/2020/QH14', label: 'Luật Doanh nghiệp 2020' },
  { value: '45/2019/QH14', label: 'Bộ luật Lao động 2019' },
];

export function PreAnalysisModal({ open, onClose, title, onStart }: PreAnalysisModalProps) {
  const [prompt, setPrompt] = useState(
    'Rà soát toàn diện các rủi ro pháp lý, điều khoản phạt vi phạm, thanh toán và chấm dứt hợp đồng.'
  );
  const [quality, setQuality] = useState<'basic' | 'advanced'>('basic');
  const [focusLaws, setFocusLaws] = useState<string[]>(['91/2015/QH13', '36/2005/QH11']);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Tùy chọn trước khi AI rà soát"
      description={`Tài liệu: ${title}`}
      size="md"
    >
      <div className="space-y-4">
        <Field label="Chế độ phân tích">
          <SegmentedControl
            value={quality}
            onChange={(val) => setQuality(val === 'advanced' ? 'advanced' : 'basic')}
            options={[
              { value: 'basic', label: 'Cơ bản (Nhanh)' },
              { value: 'advanced', label: 'Nâng cao (Chuyên sâu)' },
            ]}
          />
        </Field>

        <Field label="Luật trọng tâm đối chiếu">
          <FilterBar
            multiple
            options={LAW_OPTIONS}
            selected={focusLaws}
            onChange={setFocusLaws}
            showClear
            clearLabel="Bỏ chọn"
          />
        </Field>

        <Field label="Hướng phân tích / Vai trò bảo vệ">
          <Textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="VD: Bảo vệ quyền lợi Bên A, kiểm tra kỹ điều khoản bất khả kháng..."
          />
        </Field>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Đóng
          </Button>
          <Button
            onClick={() => {
              onStart({ prompt, quality, focusLaws });
            }}
          >
            Bắt đầu rà soát AI
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
