import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Calendar,
  FilePenLine,
  Filter,
  Landmark,
  RotateCcw,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Pagination,
  SearchInput,
  Select,
  SkeletonCard,
  Tabs,
} from '@mtdd/ui';
import {
  getLawFiltersApi,
  getLawHighlightsApi,
  searchLawTrackingApi,
  type LawTrackingFilters,
  type LawTrackingItem,
} from '../api/lawApi';

function formatViDateHeader(iso?: string | null): string {
  if (!iso) return 'Mới cập nhật';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Mới cập nhật';
  const weekdays = [
    'Chủ Nhật',
    'Thứ Hai',
    'Thứ Ba',
    'Thứ Tư',
    'Thứ Năm',
    'Thứ Sáu',
    'Thứ Bảy',
  ];
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${weekdays[d.getDay()]}, ${dd}/${mm}/${d.getFullYear()}`;
}

function formatDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export function LawSearchPage() {
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<LawTrackingItem[]>([]);
  const [scopeTab, setScopeTab] = useState<'all' | 'affecting'>('all');

  const [filters, setFilters] = useState<LawTrackingFilters | null>(null);
  const [newestLaws, setNewestLaws] = useState<LawTrackingItem[]>([]);
  const [mostAmended, setMostAmended] = useState<Array<LawTrackingItem & { amend_count?: number }>>([]);

  const [sort, setSort] = useState('newest');
  const [effStatus, setEffStatus] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [items, setItems] = useState<LawTrackingItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLawFiltersApi().then(setFilters).catch(() => {});
    getLawHighlightsApi()
      .then((res) => {
        setNewestLaws(res.newest_laws || []);
        setMostAmended(res.most_amended || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      searchLawTrackingApi({ q: trimmed, suggest: true })
        .then((res) => setSuggestions(res.items))
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setLoading(true);
    searchLawTrackingApi({
      q: query.trim(),
      type: selectedType,
      status: scopeTab === 'affecting' ? 'affecting' : effStatus,
      year: selectedYear,
      sort,
      page,
      page_size: pageSize,
    })
      .then((res) => {
        setItems(res.items);
        setTotal(res.total || 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [query, scopeTab, selectedType, effStatus, selectedYear, sort, page, pageSize]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, LawTrackingItem[]>();
    for (const item of items) {
      const dateStr = formatViDateHeader(item.issued_on || item.effective_from || item.created_at);
      const list = map.get(dateStr) || [];
      list.push(item);
      map.set(dateStr, list);
    }
    return Array.from(map.entries());
  }, [items]);

  const typeCountMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of filters?.types || []) {
      m.set(t.type, t.count);
    }
    return m;
  }, [filters]);

  const typeChips = ['Luật', 'Nghị định', 'Thông tư', 'Quyết định', 'Nghị quyết'];

  function resetAllFilters() {
    setQuery('');
    setSelectedType('');
    setEffStatus('');
    setSelectedYear('');
    setSort('newest');
    setScopeTab('all');
    setPage(1);
  }

  function renderStatusBadge(status: number) {
    if (status === 1) return <Badge tone="success" dot>Còn hiệu lực</Badge>;
    if (status === 0) return <Badge tone="danger" dot>Hết hiệu lực</Badge>;
    return <Badge tone="warning" dot>Chưa có hiệu lực</Badge>;
  }

  function statusBorderAccent(status: number) {
    if (status === 1) return 'border-l-emerald-500';
    if (status === 0) return 'border-l-rose-500';
    return 'border-l-amber-500';
  }

  let runningIndex = (page - 1) * pageSize;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Hero Header Banner */}
      <div className="rounded-2xl border bg-gradient-to-br from-blue-600/10 via-indigo-500/5 to-transparent p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Tra cứu Văn bản Pháp luật</h1>
            <p className="text-sm opacity-75 mt-0.5">
              Tìm kiếm nhanh theo số hiệu, nội dung, theo dõi hiệu lực và lược đồ văn bản liên quan.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="primary">Tổng số: {filters?.total ?? total}</Badge>
            <Badge tone="info">Có liên kết: {filters?.affecting_total ?? 0}</Badge>
          </div>
        </div>

        <div className="relative">
          <SearchInput
            value={query}
            shortcut="/"
            onChange={(v) => {
              setQuery(v);
              setPage(1);
            }}
            placeholder="Nhập số hiệu hoặc tên văn bản... (VD: 91/2015/QH13, Luật Doanh nghiệp)"
          />
          {suggestions.length > 0 && (
            <div className="mt-1 rounded-xl border bg-white dark:bg-zinc-900 shadow-lg p-1.5 space-y-0.5 z-20 relative">
              {suggestions.slice(0, 6).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => navigate(`/tra-cuu-van-ban/${s.id}`)}
                  className="w-full text-left px-3 py-2 text-xs rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer flex items-center justify-between gap-2"
                >
                  <span className="truncate">
                    <strong>{s.number}</strong> — {s.title}
                  </span>
                  {renderStatusBadge(s.eff_status)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main 2-column layout: Left Sidebar (4 cols) + Right Cards (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Filters + Highlights */}
        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardContent className="pt-4 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <Filter className="h-4 w-4 text-blue-600" />
                  <span>Bộ lọc tìm kiếm</span>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="gap-1 text-xs"
                  onClick={resetAllFilters}
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Đặt lại</span>
                </Button>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-medium opacity-70">Sắp xếp</div>
                <Select
                  value={sort}
                  onChange={(v) => {
                    setSort(v);
                    setPage(1);
                  }}
                  options={[
                    { value: 'newest', label: 'Ban hành mới nhất trước' },
                    { value: 'effective', label: 'Hiệu lực mới nhất' },
                    { value: 'most_amenders', label: 'Có nhiều thay đổi nhất' },
                  ]}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <div className="text-xs font-medium opacity-70">Hiệu lực</div>
                  <Select
                    value={effStatus}
                    onChange={(v) => {
                      setEffStatus(v);
                      setPage(1);
                    }}
                    options={[
                      { value: '', label: 'Tất cả' },
                      { value: '1', label: 'Còn hiệu lực' },
                      { value: '0', label: 'Hết hiệu lực' },
                      { value: '2', label: 'Chưa có hiệu lực' },
                    ]}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-medium opacity-70">Năm ban hành</div>
                  <Select
                    value={selectedYear}
                    onChange={(v) => {
                      setSelectedYear(v);
                      setPage(1);
                    }}
                    options={[
                      { value: '', label: 'Tất cả' },
                      ...(filters?.years || []).map((y) => ({
                        value: String(y.year),
                        label: `${y.year} (${y.count})`,
                      })),
                    ]}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium opacity-70">Loại văn bản</div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedType('');
                      setPage(1);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      selectedType === ''
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    Tất cả
                  </button>
                  {typeChips.map((t) => {
                    const count = typeCountMap.get(t) || 0;
                    const active = selectedType === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setSelectedType(active ? '' : t);
                          setPage(1);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                          active
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                      >
                        {t} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Văn bản luật mới */}
          <Card>
            <CardContent className="pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <Landmark className="h-4 w-4 text-blue-600" />
                  <span>Văn bản luật mới</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setScopeTab('all');
                    setSort('newest');
                  }}
                  className="text-xs text-blue-600 hover:underline cursor-pointer"
                >
                  Xem tất cả &gt;
                </button>
              </div>
              <div className="space-y-2.5">
                {newestLaws.map((law, i) => (
                  <button
                    key={law.id}
                    type="button"
                    onClick={() => navigate(`/tra-cuu-van-ban/${law.id}`)}
                    className="w-full text-left flex items-start gap-2.5 group cursor-pointer rounded-lg p-1.5 hover:bg-black/5 dark:hover:bg-white/5 transition"
                  >
                    <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-blue-600/10 text-blue-600 shrink-0">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-medium leading-snug group-hover:text-blue-600 line-clamp-2">
                        {law.title} ({law.number})
                      </div>
                      <div className="text-[11px] opacity-60 mt-0.5">
                        Hiệu lực {formatDateShort(law.effective_from || law.created_at)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Bị sửa đổi nhiều */}
          <Card>
            <CardContent className="pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <FilePenLine className="h-4 w-4 text-violet-600" />
                  <span>Văn bản có nhiều thay đổi</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setScopeTab('all');
                    setSort('most_amenders');
                  }}
                  className="text-xs text-blue-600 hover:underline cursor-pointer"
                >
                  Xem tất cả &gt;
                </button>
              </div>
              <div className="space-y-2.5">
                {mostAmended.map((law, i) => (
                  <button
                    key={law.id}
                    type="button"
                    onClick={() => navigate(`/tra-cuu-van-ban/${law.id}`)}
                    className="w-full text-left flex items-start gap-2.5 group cursor-pointer rounded-lg p-1.5 hover:bg-black/5 dark:hover:bg-white/5 transition"
                  >
                    <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-violet-600/10 text-violet-600 shrink-0">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-medium leading-snug group-hover:text-blue-600 line-clamp-2">
                        {law.title} ({law.number})
                      </div>
                      <div className="text-[11px] opacity-60 mt-0.5">
                        {law.amend_count || 0} văn bản liên quan
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Content: Tabs + Elevated Cards */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <Tabs
              variant="pill"
              value={scopeTab}
              onChange={(v) => {
                setScopeTab(v === 'affecting' ? 'affecting' : 'all');
                setPage(1);
              }}
              items={[
                {
                  value: 'all',
                  label: 'Toàn bộ văn bản',
                  badge: filters?.total ?? total,
                },
                {
                  value: 'affecting',
                  label: 'Có ảnh hưởng',
                  badge: filters?.affecting_total ?? 0,
                },
              ]}
            />
            <span className="text-xs opacity-65">Hiển thị {items.length} / {total} văn bản</span>
          </div>

          {loading ? (
            <SkeletonCard />
          ) : groupedByDate.length === 0 ? (
            <Card>
              <CardContent className="py-12">
                <EmptyState
                  title="Chưa có văn bản phù hợp"
                  description="Thử đặt lại bộ lọc hoặc tìm kiếm với từ khóa khác."
                />
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              {groupedByDate.map(([dateLabel, groupItems]) => (
                <div key={dateLabel} className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold opacity-80">
                    <Calendar className="h-3.5 w-3.5 text-blue-600" />
                    <span>{dateLabel}</span>
                    <Badge tone="slate">{groupItems.length} văn bản</Badge>
                  </div>

                  <div className="space-y-3">
                    {groupItems.map((doc) => {
                      runningIndex += 1;
                      const replaces = Array.isArray(doc.replaces_numbers)
                        ? doc.replaces_numbers
                        : [];
                      const amendsCount = doc.amends_count || 0;
                      const totalRel = doc.total_relations || 0;

                      return (
                        <Card
                          key={doc.id}
                          className={`border-l-4 ${statusBorderAccent(doc.eff_status)} hover:shadow-md transition`}
                        >
                          <CardContent className="pt-4 space-y-3">
                            {/* Top Row: Index + Number/Type + Status */}
                            <div className="flex items-start justify-between gap-3 flex-wrap">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold px-2 py-0.5 rounded bg-black/5 dark:bg-white/10">
                                  #{runningIndex}
                                </span>
                                <Badge tone="slate">{doc.type || 'Văn bản'}</Badge>
                                <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                                  {doc.number}
                                </span>
                              </div>
                              {renderStatusBadge(doc.eff_status)}
                            </div>

                            {/* Title */}
                            <button
                              type="button"
                              onClick={() => navigate(`/tra-cuu-van-ban/${doc.id}`)}
                              className="text-left font-semibold text-base leading-snug hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer block"
                            >
                              {doc.title}
                            </button>

                            {/* Relations pills */}
                            {(replaces.length > 0 || amendsCount > 0) && (
                              <div className="flex flex-wrap items-center gap-3 text-xs opacity-80">
                                {replaces.length > 0 && (
                                  <span className="flex items-center gap-1.5">
                                    <span className="h-2 w-2 rounded-full bg-violet-500" />
                                    Thay thế: <strong>{replaces.join(', ')}</strong>
                                  </span>
                                )}
                                {amendsCount > 0 && (
                                  <span className="flex items-center gap-1.5">
                                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                                    Sửa đổi: <strong>{amendsCount} văn bản</strong>
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Metadata Strip + Actions */}
                            <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-3 text-xs">
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 opacity-75">
                                <span>
                                  Ban hành: <strong>{formatDateShort(doc.issued_on || doc.created_at)}</strong>
                                </span>
                                <span>
                                  Hiệu lực: <strong>{formatDateShort(doc.effective_from)}</strong>
                                </span>
                                <span>
                                  Ảnh hưởng: <strong>{totalRel} văn bản</strong>
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <Button
                                  size="sm"
                                  variant="soft"
                                  className="gap-1"
                                  onClick={() => navigate(`/tra-cuu-van-ban/${doc.id}`)}
                                >
                                  <span>Xem văn bản</span>
                                  <ArrowUpRight className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => navigate(`/tra-cuu-van-ban/${doc.id}`)}
                                >
                                  Văn bản liên quan ({totalRel})
                                </Button>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {total > 0 && (
            <Pagination
              page={page}
              totalPages={Math.max(1, Math.ceil(total / pageSize))}
              totalItems={total}
              pageSize={pageSize}
              pageSizeOptions={[10, 20, 50]}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
              onChange={(nextPage) => {
                setPage(nextPage);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
