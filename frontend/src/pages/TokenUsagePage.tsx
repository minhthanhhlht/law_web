import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
  Pagination,
  Progress,
  Select,
  StatCard,
  Table,
  TableBody,
  TableEmpty,
  TableHead,
  TableRow,
  TableTd,
  TableTh,
  useToast,
} from '@mtdd/ui';
import { RefreshCw } from 'lucide-react';
import { getAiUsageAnalyticsApi, type AiUsageAnalytics } from '../api/adminApi';

const FEATURE_LABELS: Record<string, string> = {
  chat: 'Hỏi đáp Pháp lý',
  review: 'Rà soát Hợp đồng',
  review_chat: 'Hỏi đáp trên Hợp đồng',
  debate_finding: 'Phản biện Thẻ rủi ro',
  debate_chat: 'Phòng tranh biện AI',
  ocr: 'OCR PDF',
};

function fmtNum(n: number) {
  return Number(n || 0).toLocaleString('vi-VN');
}

function fmtDateTime(iso: string) {
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour12: false,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function TokenUsagePage() {
  const toast = useToast();
  const [days, setDays] = useState('30');
  const [provider, setProvider] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<AiUsageAnalytics | null>(null);

  async function loadData(targetPage = page) {
    setLoading(true);
    try {
      const res = await getAiUsageAnalyticsApi({
        days: Number(days),
        provider,
        page: targetPage,
        pageSize,
      });
      setData(res);
    } catch (err) {
      toast.error('Không tải được thống kê Token', err instanceof Error ? err.message : 'Thất bại');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, provider, page, pageSize]);

  const summary = data?.summary;
  const maxDayTokens = Math.max(1, ...(data?.byDay.map((d) => d.total_tokens) || [1]));
  const totalTokensForPct = Math.max(1, summary?.total_tokens || 1);
  const totalPages = Math.max(1, Math.ceil((data?.pagination.total || 0) / pageSize));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lưu trữ & Phân tích Token AI"
        description="Theo dõi lượng token thực tế (Prompt / Completion) từ Gemini, Claude, OpenAI theo ngày, model và chức năng."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36">
              <Select
                value={days}
                onChange={(v) => {
                  setPage(1);
                  setDays(v);
                }}
                options={[
                  { value: '7', label: '7 ngày qua' },
                  { value: '30', label: '30 ngày qua' },
                  { value: '90', label: '90 ngày qua' },
                  { value: '365', label: '1 năm qua' },
                ]}
              />
            </div>
            <div className="w-36">
              <Select
                value={provider}
                onChange={(v) => {
                  setPage(1);
                  setProvider(v);
                }}
                options={[
                  { value: 'all', label: 'Tất cả AI' },
                  { value: 'gemini', label: 'Gemini' },
                  { value: 'claude', label: 'Claude' },
                  { value: 'openai', label: 'OpenAI' },
                ]}
              />
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="gap-1.5"
              loading={loading}
              onClick={() => loadData(page)}
            >
              <RefreshCw className="h-4 w-4" />
              <span>Làm mới</span>
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Tổng Token đã dùng"
          value={fmtNum(summary?.total_tokens || 0)}
          delta={`${fmtNum(summary?.total_requests || 0)} lượt gọi API`}
          deltaTone="neutral"
        />
        <StatCard
          label="Input (Prompt Tokens)"
          value={fmtNum(summary?.total_prompt_tokens || 0)}
          delta="Ngữ cảnh + Tài liệu"
          deltaTone="neutral"
        />
        <StatCard
          label="Output (Completion)"
          value={fmtNum(summary?.total_completion_tokens || 0)}
          delta="Nội dung AI trả về"
          deltaTone="neutral"
        />
        <StatCard
          label="Token hôm nay"
          value={fmtNum(summary?.today_tokens || 0)}
          delta={`${fmtNum(summary?.today_requests || 0)} lượt hôm nay`}
          deltaTone="positive"
        />
      </div>

      {/* Biểu đồ theo ngày */}
      <Card>
        <CardHeader>
          <CardTitle>Biểu đồ tiêu thụ Token theo ngày</CardTitle>
          <CardDescription>Tổng Prompt + Completion tokens mỗi ngày</CardDescription>
        </CardHeader>
        <CardContent>
          {!data || data.byDay.length === 0 ? (
            <EmptyState
              title="Chưa có dữ liệu Token"
              description="Hãy thử hỏi đáp AI hoặc rà soát một hợp đồng để hệ thống bắt đầu ghi nhận token thực tế."
            />
          ) : (
            <div className="space-y-2.5">
              {data.byDay.map((d) => {
                const pct = Math.max(2, Math.round((d.total_tokens / maxDayTokens) * 100));
                return (
                  <div key={d.day} className="grid grid-cols-[95px_1fr_130px] items-center gap-3 text-xs">
                    <span className="font-mono opacity-75">{d.day}</span>
                    <div className="h-3 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-right font-medium tabular-nums">
                      {fmtNum(d.total_tokens)} ({d.requests} lượt)
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Phân tích theo Model & Chức năng */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Phân tích theo Model</CardTitle>
            <CardDescription>Tỷ trọng token trên từng model AI</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {!data || data.byModel.length === 0 ? (
              <div className="text-sm opacity-60">Chưa có dữ liệu.</div>
            ) : (
              data.byModel.map((m) => {
                const pct = Math.round((m.total_tokens / totalTokensForPct) * 100);
                return (
                  <div key={`${m.provider}-${m.model}`} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <Badge tone="info">{m.provider.toUpperCase()}</Badge>
                        <span className="font-medium">{m.model}</span>
                      </div>
                      <span className="tabular-nums font-semibold">
                        {fmtNum(m.total_tokens)} ({pct}%)
                      </span>
                    </div>
                    <Progress value={pct} max={100} size="sm" tone="primary" />
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Phân tích theo Chức năng</CardTitle>
            <CardDescription>Mức tiêu thụ theo từng nghiệp vụ trong hệ thống</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {!data || data.byFeature.length === 0 ? (
              <div className="text-sm opacity-60">Chưa có dữ liệu.</div>
            ) : (
              data.byFeature.map((f) => {
                const pct = Math.round((f.total_tokens / totalTokensForPct) * 100);
                return (
                  <div key={f.feature} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">{FEATURE_LABELS[f.feature] || f.feature}</span>
                      <span className="tabular-nums font-semibold">
                        {fmtNum(f.total_tokens)} · {f.requests} lượt ({pct}%)
                      </span>
                    </div>
                    <Progress value={pct} max={100} size="sm" tone="success" />
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bảng nhật ký chi tiết */}
      <Card>
        <CardHeader>
          <CardTitle>Nhật ký tiêu thụ chi tiết ({fmtNum(data?.pagination.total || 0)})</CardTitle>
          <CardDescription>Ghi nhận tự động từ usageMetadata của API sau mỗi lượt gọi AI</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Table>
            <TableHead>
              <TableRow>
                <TableTh>Thời gian</TableTh>
                <TableTh>Người dùng</TableTh>
                <TableTh>Chức năng</TableTh>
                <TableTh>Model</TableTh>
                <TableTh>Input</TableTh>
                <TableTh>Output</TableTh>
                <TableTh>Tổng Token</TableTh>
              </TableRow>
            </TableHead>
            <TableBody>
              {!data || data.logs.length === 0 ? (
                <TableEmpty colSpan={7} message="Chưa có lịch sử gọi AI trong khoảng thời gian này" />
              ) : (
                data.logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableTd className="text-xs whitespace-nowrap">{fmtDateTime(log.created_at)}</TableTd>
                    <TableTd className="text-xs">
                      {log.user_name ? `${log.user_name} (${log.user_email})` : 'Khách / Hệ thống'}
                    </TableTd>
                    <TableTd className="text-xs">
                      <Badge tone="slate">{FEATURE_LABELS[log.feature] || log.feature}</Badge>
                    </TableTd>
                    <TableTd className="text-xs font-mono">
                      {log.provider.toUpperCase()} · {log.model}
                    </TableTd>
                    <TableTd className="text-xs tabular-nums">{fmtNum(log.prompt_tokens)}</TableTd>
                    <TableTd className="text-xs tabular-nums">{fmtNum(log.completion_tokens)}</TableTd>
                    <TableTd className="text-xs font-semibold tabular-nums">
                      {fmtNum(log.total_tokens)}
                      {log.estimated && (
                        <span className="ml-1 text-[10px] opacity-60">(ước tính)</span>
                      )}
                    </TableTd>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {(data?.pagination.total || 0) > 0 && (
            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={data?.pagination.total || 0}
              pageSize={pageSize}
              pageSizeOptions={[10, 20, 50]}
              onPageSizeChange={(s) => {
                setPage(1);
                setPageSize(s);
              }}
              onChange={setPage}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
