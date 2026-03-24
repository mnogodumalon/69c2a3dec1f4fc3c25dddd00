import { useState, useMemo } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { Ausgabenerfassung } from '@/types/app';
import { LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate, formatCurrency } from '@/lib/formatters';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { AusgabenerfassungDialog } from '@/components/dialogs/AusgabenerfassungDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { StatCard } from '@/components/StatCard';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import {
  IconAlertCircle,
  IconPlus,
  IconPencil,
  IconTrash,
  IconWallet,
  IconShoppingCart,
  IconCalendar,
  IconChartBar,
  IconReceipt,
} from '@tabler/icons-react';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';

const CATEGORY_COLORS: Record<string, string> = {
  lebensmittel: '#6366f1',
  miete_nebenkosten: '#8b5cf6',
  transport: '#06b6d4',
  gesundheit_pflege: '#10b981',
  kleidung: '#f59e0b',
  unterhaltung_freizeit: '#f97316',
  restaurantbesuche: '#ef4444',
  haushaltswaren: '#84cc16',
  bildung: '#3b82f6',
  versicherungen: '#64748b',
  elektronik: '#a855f7',
  sonstiges: '#94a3b8',
};

const PAYMENT_ICONS: Record<string, string> = {
  bargeld: '💵',
  ec_karte: '💳',
  kreditkarte: '💳',
  ueberweisung: '🏦',
  paypal: '🅿️',
  lastschrift: '📋',
  sonstige: '💰',
};

function getMonthKey(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    return format(parseISO(dateStr), 'yyyy-MM');
  } catch {
    return '';
  }
}

function getMonthLabel(monthKey: string): string {
  try {
    return format(parseISO(monthKey + '-01'), 'MMMM yyyy', { locale: de });
  } catch {
    return monthKey;
  }
}

export default function DashboardOverview() {
  const { ausgabenerfassung, loading, error, fetchAll } = useDashboardData();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<Ausgabenerfassung | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Ausgabenerfassung | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Compute available months
  const allMonths = useMemo(() => {
    const months = new Set<string>();
    ausgabenerfassung.forEach(r => {
      const mk = getMonthKey(r.fields.datum);
      if (mk) months.add(mk);
    });
    return Array.from(months).sort((a, b) => b.localeCompare(a));
  }, [ausgabenerfassung]);

  // Default to current or latest month
  const activeMonth = useMemo(() => {
    if (selectedMonth) return selectedMonth;
    const currentKey = format(new Date(), 'yyyy-MM');
    if (allMonths.includes(currentKey)) return currentKey;
    return allMonths[0] ?? currentKey;
  }, [selectedMonth, allMonths]);

  // Filter records for selected month
  const monthRecords = useMemo(() => {
    return ausgabenerfassung.filter(r => getMonthKey(r.fields.datum) === activeMonth);
  }, [ausgabenerfassung, activeMonth]);

  // Filter by category
  const filteredRecords = useMemo(() => {
    if (selectedCategory === 'all') return monthRecords;
    return monthRecords.filter(r => r.fields.kategorie?.key === selectedCategory);
  }, [monthRecords, selectedCategory]);

  // KPI stats for active month
  const totalMonth = useMemo(
    () => monthRecords.reduce((s, r) => s + (r.fields.betrag ?? 0), 0),
    [monthRecords]
  );

  const totalAll = useMemo(
    () => ausgabenerfassung.reduce((s, r) => s + (r.fields.betrag ?? 0), 0),
    [ausgabenerfassung]
  );

  // Previous month for comparison
  const prevMonthKey = useMemo(() => {
    const idx = allMonths.indexOf(activeMonth);
    return idx < allMonths.length - 1 ? allMonths[idx + 1] : null;
  }, [allMonths, activeMonth]);

  const prevMonthTotal = useMemo(() => {
    if (!prevMonthKey) return null;
    return ausgabenerfassung
      .filter(r => getMonthKey(r.fields.datum) === prevMonthKey)
      .reduce((s, r) => s + (r.fields.betrag ?? 0), 0);
  }, [ausgabenerfassung, prevMonthKey]);

  // Category breakdown for current month
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { key: string; label: string; total: number; count: number }>();
    monthRecords.forEach(r => {
      const key = r.fields.kategorie?.key ?? 'sonstiges';
      const label = r.fields.kategorie?.label ?? 'Sonstiges';
      const existing = map.get(key);
      if (existing) {
        existing.total += r.fields.betrag ?? 0;
        existing.count += 1;
      } else {
        map.set(key, { key, label, total: r.fields.betrag ?? 0, count: 1 });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [monthRecords]);

  // Monthly trend data (last 6 months)
  const trendData = useMemo(() => {
    const recent = allMonths.slice(0, 6).reverse();
    return recent.map(mk => {
      const total = ausgabenerfassung
        .filter(r => getMonthKey(r.fields.datum) === mk)
        .reduce((s, r) => s + (r.fields.betrag ?? 0), 0);
      return {
        month: format(parseISO(mk + '-01'), 'MMM', { locale: de }),
        total,
        key: mk,
      };
    });
  }, [ausgabenerfassung, allMonths]);

  // Sort filtered records by date desc
  const sortedRecords = useMemo(
    () => [...filteredRecords].sort((a, b) => (b.fields.datum ?? '').localeCompare(a.fields.datum ?? '')),
    [filteredRecords]
  );

  const handleCreate = async (fields: Ausgabenerfassung['fields']) => {
    await LivingAppsService.createAusgabenerfassungEntry(fields);
    fetchAll();
  };

  const handleEdit = async (fields: Ausgabenerfassung['fields']) => {
    if (!editRecord) return;
    await LivingAppsService.updateAusgabenerfassungEntry(editRecord.record_id, fields);
    fetchAll();
    setEditRecord(null);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteAusgabenerfassungEntry(deleteTarget.record_id);
    fetchAll();
    setDeleteTarget(null);
  };

  const diffPercent =
    prevMonthTotal != null && prevMonthTotal > 0
      ? Math.round(((totalMonth - prevMonthTotal) / prevMonthTotal) * 100)
      : null;

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Haushaltsausgaben</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {ausgabenerfassung.length} Einträge insgesamt
          </p>
        </div>
        <Button
          onClick={() => { setEditRecord(null); setDialogOpen(true); }}
          className="shrink-0 gap-2"
        >
          <IconPlus size={16} />
          Ausgabe erfassen
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Diesen Monat"
          value={formatCurrency(totalMonth)}
          description={
            diffPercent != null
              ? diffPercent > 0
                ? `+${diffPercent}% zum Vormonat`
                : `${diffPercent}% zum Vormonat`
              : 'Aktueller Monat'
          }
          icon={<IconWallet size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Ausgaben gesamt"
          value={formatCurrency(totalAll)}
          description={`${ausgabenerfassung.length} Buchungen`}
          icon={<IconReceipt size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Kategorien"
          value={String(categoryBreakdown.length)}
          description="Im aktuellen Monat"
          icon={<IconShoppingCart size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Durchschnitt"
          value={monthRecords.length > 0 ? formatCurrency(totalMonth / monthRecords.length) : '—'}
          description="Pro Ausgabe"
          icon={<IconChartBar size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Main Content: Chart + Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Trend Chart */}
        <div className="lg:col-span-2 bg-card rounded-[27px] shadow-lg p-6 overflow-hidden">
          <h2 className="text-base font-semibold text-foreground mb-4 flex items-center gap-2">
            <IconChartBar size={18} className="text-primary shrink-0" />
            Ausgaben der letzten Monate
          </h2>
          {trendData.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
              Noch keine Daten vorhanden
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={trendData} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}k €`}
                  width={48}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--background)',
                    border: '1px solid var(--border)',
                    borderRadius: '12px',
                    fontSize: '13px',
                  }}
                  formatter={(value: number) => [formatCurrency(value), 'Ausgaben']}
                  cursor={{ fill: 'var(--muted)', opacity: 0.3 }}
                />
                <Bar dataKey="total" radius={[6, 6, 0, 0]}>
                  {trendData.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={entry.key === activeMonth ? 'var(--primary)' : 'var(--primary)'}
                      opacity={entry.key === activeMonth ? 1 : 0.4}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Category Breakdown */}
        <div className="bg-card rounded-[27px] shadow-lg p-6 overflow-hidden">
          <h2 className="text-base font-semibold text-foreground mb-4">
            Kategorien
          </h2>
          {categoryBreakdown.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
              Keine Ausgaben diesen Monat
            </div>
          ) : (
            <div className="space-y-3 max-h-[260px] overflow-y-auto pr-1">
              {categoryBreakdown.map((cat) => {
                const pct = totalMonth > 0 ? Math.round((cat.total / totalMonth) * 100) : 0;
                const color = CATEGORY_COLORS[cat.key] ?? '#94a3b8';
                return (
                  <button
                    key={cat.key}
                    onClick={() =>
                      setSelectedCategory(prev => prev === cat.key ? 'all' : cat.key)
                    }
                    className={`w-full text-left space-y-1 p-2 rounded-xl transition-colors ${
                      selectedCategory === cat.key ? 'bg-primary/10' : 'hover:bg-muted/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <span className="text-sm font-medium truncate text-foreground">{cat.label}</span>
                      <span className="text-sm font-semibold shrink-0 text-foreground">
                        {formatCurrency(cat.total)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: color }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0">{pct}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Expense List */}
      <div className="bg-card rounded-[27px] shadow-lg overflow-hidden">
        {/* List Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-6 pb-4 border-b border-border">
          <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
            <IconCalendar size={18} className="text-primary shrink-0" />
            Ausgaben
            <Badge variant="secondary" className="ml-1">{filteredRecords.length}</Badge>
          </h2>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Month Filter */}
            <Select
              value={activeMonth}
              onValueChange={(v) => setSelectedMonth(v)}
            >
              <SelectTrigger className="h-8 text-sm w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {allMonths.length === 0 ? (
                  <SelectItem value={activeMonth}>{getMonthLabel(activeMonth)}</SelectItem>
                ) : (
                  allMonths.map(mk => (
                    <SelectItem key={mk} value={mk}>{getMonthLabel(mk)}</SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>

            {/* Category Filter */}
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="h-8 text-sm w-44">
                <SelectValue placeholder="Alle Kategorien" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Kategorien</SelectItem>
                {LOOKUP_OPTIONS.ausgabenerfassung?.kategorie?.map(opt => (
                  <SelectItem key={opt.key} value={opt.key}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {selectedCategory !== 'all' && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-sm"
                onClick={() => setSelectedCategory('all')}
              >
                Filter zurücksetzen
              </Button>
            )}
          </div>
        </div>

        {/* List Body */}
        {sortedRecords.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <IconReceipt size={48} className="text-muted-foreground" stroke={1.5} />
            <div className="text-center">
              <p className="font-medium text-foreground">Keine Ausgaben</p>
              <p className="text-sm text-muted-foreground mt-0.5">
                {selectedCategory !== 'all'
                  ? 'In dieser Kategorie gibt es keine Einträge.'
                  : 'Noch keine Ausgaben für diesen Monat.'}
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => { setEditRecord(null); setDialogOpen(true); }}
              className="gap-2 mt-1"
            >
              <IconPlus size={14} />
              Ausgabe erfassen
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {sortedRecords.map((record) => {
              const catKey = record.fields.kategorie?.key ?? 'sonstiges';
              const catColor = CATEGORY_COLORS[catKey] ?? '#94a3b8';
              const paymentKey = record.fields.zahlungsart?.key ?? '';
              const paymentIcon = PAYMENT_ICONS[paymentKey] ?? '💰';

              return (
                <div
                  key={record.record_id}
                  className="flex items-center gap-4 px-6 py-4 hover:bg-muted/40 transition-colors"
                >
                  {/* Category color dot */}
                  <div
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: catColor }}
                  />

                  {/* Description + meta */}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground text-sm truncate">
                      {record.fields.beschreibung ?? record.fields.kategorie?.label ?? 'Ausgabe'}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className="text-xs text-muted-foreground">
                        {formatDate(record.fields.datum)}
                      </span>
                      {record.fields.kategorie && (
                        <Badge
                          variant="secondary"
                          className="text-xs px-1.5 py-0"
                          style={{ color: catColor }}
                        >
                          {record.fields.kategorie.label}
                        </Badge>
                      )}
                      {record.fields.zahlungsart && (
                        <span className="text-xs text-muted-foreground">
                          {paymentIcon} {record.fields.zahlungsart.label}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Amount */}
                  <span className="font-semibold text-base text-foreground shrink-0">
                    {formatCurrency(record.fields.betrag)}
                  </span>

                  {/* Actions */}
                  <div className="flex gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => { setEditRecord(record); setDialogOpen(true); }}
                    >
                      <IconPencil size={15} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => setDeleteTarget(record)}
                    >
                      <IconTrash size={15} />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Dialogs */}
      <AusgabenerfassungDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditRecord(null); }}
        onSubmit={editRecord ? handleEdit : handleCreate}
        defaultValues={editRecord?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Ausgabenerfassung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Ausgabenerfassung']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Ausgabe löschen"
        description={`"${deleteTarget?.fields.beschreibung ?? deleteTarget?.fields.kategorie?.label ?? 'Diese Ausgabe'}" wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Skeleton className="lg:col-span-2 h-64 rounded-[27px]" />
        <Skeleton className="h-64 rounded-[27px]" />
      </div>
      <Skeleton className="h-80 rounded-[27px]" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">{error.message}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>Erneut versuchen</Button>
    </div>
  );
}
