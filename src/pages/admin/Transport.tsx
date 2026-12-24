import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle, Bus, CheckCircle2, Clock, Filter, MapPin, Phone, Plus, RefreshCw, Search, Settings2, Trash2,
  UserPlus, Users, Wrench, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  assignStudentToRoute, createRoute, deleteRoute, listRoutes, listTransportAllocations, unassignTransportAllocation,
  updateRouteStatus, type RouteInput, type TransportAllocationWithMeta,
} from '../../services/transportService';
import { listStudents } from '../../services/studentService';
import type { BusRoute } from '../../types';
import { cn, formatINR, getAcademicYear } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Field, Input, Select } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Table, type Column } from '../../components/ui/Table';
import { Tabs } from '../../components/ui/Tabs';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import { tr } from '../../lib/tr';

interface StopDraft { name: string; time: string; }

interface RouteForm {
  name: string; busNumber: string; driverName: string; driverPhone: string; capacity: string; fee: string; stops: StopDraft[];
}

const EMPTY_ROUTE: RouteForm = {
  name: '', busNumber: '', driverName: '', driverPhone: '', capacity: '40', fee: '18000',
  stops: [{ name: '', time: '07:00' }, { name: '', time: '07:20' }],
};

function validateRoute(f: RouteForm): { errors: Partial<Record<'name' | 'busNumber' | 'driverName' | 'driverPhone' | 'capacity' | 'fee' | 'stops', string>>; } {
  const e: Partial<Record<'name' | 'busNumber' | 'driverName' | 'driverPhone' | 'capacity' | 'fee' | 'stops', string>> = {};
  if (f.name.trim().length < 5) e.name = tr('Route name must be at least 5 characters (e.g. “Route 12 · Kothrud – Campus”).');
  if (f.busNumber.trim().length < 5) e.busNumber = tr('Bus registration number is required (e.g. MH-12-AB-1234).');
  if (f.driverName.trim().length < 3) e.driverName = tr('Driver name is required.');
  if (!/^[6-9]\d{9}$/.test(f.driverPhone.replace(/\D/g, ''))) e.driverPhone = tr('Enter a valid 10-digit driver mobile number.');
  const cap = Number(f.capacity);
  if (!Number.isFinite(cap) || cap < 10 || cap > 60) e.capacity = tr('Capacity must be between 10 and 60 seats.');
  const fee = Number(f.fee);
  if (!Number.isFinite(fee) || fee <= 0) e.fee = tr('Annual route fee must be greater than zero.');
  const validStops = f.stops.filter((s) => s.name.trim() && s.time.trim());
  if (validStops.length < 2) e.stops = tr('Add at least two stops with a name and timing.');
  return { errors: e };
}

/** Admin → Transport: bus routes, fleet status and student transport allocations. */
export default function AdminTransport() {
  useDocumentTitle('Transport');
  const { toast, t } = useApp();
  const [tab, setTab] = useState<'routes' | 'allocations'>('routes');

  const routesApi = useApi(() => listRoutes(), []);
  const allocationsApi = useApi(() => listTransportAllocations(), []);
  const studentsApi = useApi(() => listStudents({ pageSize: 500, sortBy: 'name', sortDir: 'asc' }), []);

  const routes = routesApi.data ?? [];
  const allocations = allocationsApi.data ?? [];
  const students = studentsApi.data?.data ?? [];

  const refresh = async () => { await Promise.all([routesApi.refetch(), allocationsApi.refetch()]); };

  // Add route
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<RouteForm>(EMPTY_ROUTE);
  const [errors, setErrors] = useState<Partial<Record<'name' | 'busNumber' | 'driverName' | 'driverPhone' | 'capacity' | 'fee' | 'stops', string>>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const openAdd = () => {
    setForm(EMPTY_ROUTE);
    setErrors({});
    setFormError('');
    setFormOpen(true);
  };

  const setField = <K extends keyof RouteForm>(key: K, value: RouteForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key as keyof typeof errors]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (formError) setFormError('');
  };

  const setStop = (index: number, patch: Partial<StopDraft>) => {
    setForm((prev) => ({ ...prev, stops: prev.stops.map((s, i) => (i === index ? { ...s, ...patch } : s)) }));
    if (errors.stops) setErrors((prev) => ({ ...prev, stops: undefined }));
    if (formError) setFormError('');
  };
  const addStop = () => setForm((prev) => ({ ...prev, stops: [...prev.stops, { name: '', time: '07:40' }] }));
  const removeStop = (index: number) => setForm((prev) => ({ ...prev, stops: prev.stops.filter((_, i) => i !== index) }));

  const handleSave = async () => {
    const { errors: errs } = validateRoute(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) { setFormError(tr('Please fix the highlighted fields before saving.')); return; }
    setSaving(true);
    setFormError('');
    const payload: RouteInput = {
      name: form.name.trim(), busNumber: form.busNumber.trim(), driverName: form.driverName.trim(), driverPhone: form.driverPhone.trim(),
      capacity: Number(form.capacity), fee: Number(form.fee), stops: form.stops.filter((s) => s.name.trim() && s.time.trim()).map((s) => ({ name: s.name.trim(), time: s.time })),
    };
    try {
      const created = await createRoute(payload);
      await refresh();
      toast(tr('Route added'), { description: tr('{0} ({1}) is now active with {2} stops.', created.name, created.busNumber, created.stops.length), variant: 'success' });
      setFormOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The route could not be saved. Please try again.';
      setFormError(message);
      toast(tr('Could not add route'), { description: message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // Status toggle / delete
  const [busyRouteId, setBusyRouteId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BusRoute | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleToggleStatus = async (route: BusRoute) => {
    const next = route.status === 'active' ? 'maintenance' : 'active';
    setBusyRouteId(route.id);
    try {
      const updated = await updateRouteStatus(route.id, next);
      await routesApi.refetch();
      toast(updated.status === 'maintenance' ? tr('Bus marked for maintenance') : tr('Bus is back on the road'), {
        description: updated.status === 'maintenance' ? tr('{0} ({1}) is now unavailable for new allocations.', updated.name, updated.busNumber) : tr('{0} ({1}) is operational again.', updated.name, updated.busNumber),
        variant: 'success',
      });
    } catch (err) {
      toast(tr('Could not update route status'), { description: err instanceof Error ? err.message : tr('Please try again.'), variant: 'error' });
    } finally {
      setBusyRouteId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteRoute(deleteTarget.id);
      toast(tr('Route removed'), { description: tr('{0} ({1}) was removed from the fleet.', deleteTarget.name, deleteTarget.busNumber), variant: 'success' });
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      toast(tr('Could not delete route'), { description: err instanceof Error ? err.message : tr('Please try again.'), variant: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  // Assign modal
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignRouteId, setAssignRouteId] = useState('');
  const [assignStudentId, setAssignStudentId] = useState('');
  const [assignStop, setAssignStop] = useState('');
  const [assignSession, setAssignSession] = useState(getAcademicYear());
  const [assignError, setAssignError] = useState('');
  const [assigning, setAssigning] = useState(false);

  const allocatedStudentIds = useMemo(() => new Set(allocations.map((a) => a.studentId)), [allocations]);
  const availableStudents = useMemo(() => students.filter((s) => !allocatedStudentIds.has(s.id) && s.status === 'active'), [students, allocatedStudentIds]);
  const selectableRoutes = useMemo(() => routes.filter((r) => r.status === 'active' && r.occupied < r.capacity), [routes]);
  const selectedRoute = routes.find((r) => r.id === assignRouteId) ?? null;

  const openAssign = (routeId?: string) => {
    const preset = routeId ? routes.find((r) => r.id === routeId) : undefined;
    const firstRoute = preset ?? selectableRoutes[0];
    setAssignRouteId(firstRoute?.id ?? '');
    setAssignStop(firstRoute?.stops[0]?.name ?? '');
    setAssignStudentId('');
    setAssignSession(getAcademicYear());
    setAssignError('');
    setAssignOpen(true);
  };

  const handleAssign = async () => {
    setAssignError('');
    if (!assignRouteId) { setAssignError(tr('Please choose a route.')); return; }
    if (!assignStudentId) { setAssignError(tr('Please select a student.')); return; }
    if (!assignStop) { setAssignError(tr('Please choose the boarding stop.')); return; }
    if (!assignSession.trim()) { setAssignError(tr('Session is required.')); return; }
    setAssigning(true);
    try {
      const record = await assignStudentToRoute(assignRouteId, assignStudentId, assignStop, assignSession.trim());
      await refresh();
      toast(tr('Transport allocated'), { description: tr('{0} will board at {1} on {2} ({3}).', record.studentName, record.stop, record.routeName, record.busNumber), variant: 'success' });
      setAssignOpen(false);
    } catch (err) {
      setAssignError(err instanceof Error ? err.message : tr('The student could not be assigned. Please try again.'));
    } finally {
      setAssigning(false);
    }
  };

  // Unassign
  const [unassignTarget, setUnassignTarget] = useState<TransportAllocationWithMeta | null>(null);
  const [unassigning, setUnassigning] = useState(false);
  const handleUnassign = async () => {
    if (!unassignTarget) return;
    setUnassigning(true);
    try {
      await unassignTransportAllocation(unassignTarget.id);
      toast(tr('Allocation removed'), { description: tr('{0} was unassigned from {1}.', unassignTarget.studentName, unassignTarget.routeName), variant: 'success' });
      setUnassignTarget(null);
      await refresh();
    } catch (err) {
      toast(tr('Could not unassign student'), { description: err instanceof Error ? err.message : tr('Please try again.'), variant: 'error' });
    } finally {
      setUnassigning(false);
    }
  };

  // Allocations filter
  const [allocSearch, setAllocSearch] = useState('');
  const [allocRoute, setAllocRoute] = useState('');
  const filteredAllocations = useMemo(() => {
    const q = allocSearch.trim().toLowerCase();
    return allocations.filter((a) => (!allocRoute || a.routeId === allocRoute)
      && (!q || a.studentName.toLowerCase().includes(q) || a.rollNo.toLowerCase().includes(q) || a.routeName.toLowerCase().includes(q)));
  }, [allocations, allocSearch, allocRoute]);

  const totalCapacity = routes.reduce((s, r) => s + r.capacity, 0);
  const totalOccupied = routes.reduce((s, r) => s + r.occupied, 0);
  const activeRoutes = routes.filter((r) => r.status === 'active').length;
  const maintenanceRoutes = routes.filter((r) => r.status === 'maintenance').length;

  const allocationColumns: Array<Column<TransportAllocationWithMeta>> = [
    {
      key: 'student', header: tr('Student'),
      render: (a) => (
        <div className="flex items-center gap-3">
          <Avatar name={a.studentName} color={a.studentAvatarColor} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{a.studentName}</p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{a.rollNo} · {a.classSection}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'route', header: tr('Route & bus'),
      render: (a) => (
        <div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{a.routeName}</p>
          <p className="font-mono text-xs text-slate-500 dark:text-slate-300">{a.busNumber}</p>
        </div>
      ),
    },
    { key: 'stop', header: tr('Boarding stop'), render: (a) => <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"><MapPin className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" /> {a.stop}</span> },
    { key: 'session', header: tr('Session'), render: (a) => <Badge variant="slate">{tr(a.session)}</Badge> },
    {
      key: 'actions', header: '', align: 'right',
      render: (a) => (
        <Button size="xs" variant="outline" icon={X} onClick={() => setUnassignTarget(a)}>{tr('Unassign')}</Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={tr('Transport')}
        description={tr('Manage school bus routes, driver details, stops and student transport allocations.')}
        actions={
          <>
            <Button variant="outline" size="sm" icon={UserPlus} onClick={() => openAssign()} disabled={selectableRoutes.length === 0 || availableStudents.length === 0}>{tr('Assign student')}</Button>
            <Button size="sm" icon={Plus} onClick={openAdd}>{tr('Add route')}</Button>
          </>
        }
      />

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: tr('Active routes'), value: activeRoutes, sub: tr('{0} total in fleet', routes.length), icon: Bus, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Students using transport'), value: allocations.length, sub: tr('{0} not allocated', availableStudents.length), icon: Users, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Seats occupied'), value: `${totalOccupied}/${totalCapacity}`, sub: totalCapacity > 0 ? tr('{0}% utilisation', Math.round((totalOccupied / totalCapacity) * 100)) : tr('No routes yet'), icon: CheckCircle2, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Under maintenance'), value: maintenanceRoutes, sub: maintenanceRoutes > 0 ? tr('Temporarily unavailable') : tr('Whole fleet operational'), icon: Wrench, tile: maintenanceRoutes > 0 ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300' },
        ].map((s) => (
          <Card key={s.label} className="flex items-center gap-4 p-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr(s.label)}</p>
              <p className="mt-0.5 font-display text-2xl font-semibold leading-none text-slate-900 dark:text-white">{s.value}</p>
              <p className="mt-1 break-words text-xs text-slate-500 dark:text-slate-300">{tr(s.sub)}</p>
            </div>
          </Card>
        ))}
      </div>

      <Tabs
        className="mt-5" ariaLabel={tr('Transport sections')} active={tab} onChange={(v) => setTab(v as 'routes' | 'allocations')} variant="pill"
        tabs={[
          { id: 'routes', label: tr('Routes & fleet'), icon: Bus, count: routes.length },
          { id: 'allocations', label: tr('Student allocations'), icon: Users, count: allocations.length },
        ]}
      />

      {/* --------------------------------- Routes -------------------------------- */}
      {tab === 'routes' && (
        <div role="tabpanel" id="panel-routes" aria-labelledby="tab-routes" className="mt-4">
          {routesApi.error ? (
            <Card className="p-6"><ErrorState title={tr('Couldn’t load routes')} message={routesApi.error} onRetry={routesApi.refetch} /></Card>
          ) : routesApi.loading && !routesApi.data ? (
            <PageSkeleton cards={0} />
          ) : routes.length === 0 ? (
            <Card className="p-6">
              <EmptyState icon={Bus} title={tr('No bus routes yet')} description={tr('Add your first route with stops and timings so students can be allocated to school transport.')} action={<Button size="sm" icon={Plus} onClick={openAdd}>{tr('Add route')}</Button>} />
            </Card>
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {routes.map((route, i) => {
                const isMaintenance = route.status === 'maintenance';
                const full = route.occupied >= route.capacity;
                const pct = route.capacity > 0 ? Math.round((route.occupied / route.capacity) * 100) : 0;
                const busy = busyRouteId === route.id;
                return (
                  <motion.article key={route.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: i * 0.05 }}>
                    <Card className={cn('flex h-full flex-col overflow-hidden', isMaintenance && 'opacity-95')}>
                      <div className={cn('relative flex items-start justify-between gap-3 px-5 py-4 text-slate-800 dark:text-white', isMaintenance ? 'paper paper-slate' : 'paper')}>
                        <div className="relative flex min-w-0 items-center gap-3">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/75 dark:bg-white/10"><Bus className="h-5 w-5" aria-hidden="true" /></span>
                          <div className="min-w-0">
                            <h2 className="break-words font-display text-base font-semibold tracking-tight">{route.name}</h2>
                            <p className="font-mono text-xs font-medium text-slate-600 dark:text-slate-300">{route.busNumber}</p>
                          </div>
                        </div>
                        <Badge variant={isMaintenance ? 'amber' : 'emerald'} dot className="relative shrink-0">{isMaintenance ? tr('Maintenance') : tr('Active')}</Badge>
                      </div>

                      <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                        {/* Driver + fee */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/40 sm:px-4">
                            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Driver')}</p>
                            <p className="mt-0.5 truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{route.driverName}</p>
                            <a href={`tel:+91${route.driverPhone}`} className="focus-ring mt-0.5 inline-flex items-center gap-1 rounded text-xs font-medium text-brand-600 [overflow-wrap:anywhere] hover:underline dark:text-brand-300"><Phone className="h-3 w-3" aria-hidden="true" /> +91 {route.driverPhone}</a>
                          </div>
                          <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/40 sm:px-4">
                            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Annual fee')}</p>
                            <p className="mt-0.5 font-display text-lg font-semibold leading-tight text-slate-900 dark:text-white">{formatINR(route.fee)}</p>
                            <p className="text-xs text-slate-600 dark:text-slate-300">{tr('per student / year')}</p>
                          </div>
                        </div>

                        {/* Occupancy */}
                        <div>
                          <div className="mb-1.5 flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-700 dark:text-slate-200">{tr('Seat occupancy')}</span>
                            <span className={cn('font-semibold tabular-nums', full ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300')}>{tr('{0} / {1} seats · {2}%', route.occupied, route.capacity, pct)}</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6 }} className={cn('h-full rounded-full', full ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500')} />
                          </div>
                        </div>

                        {/* Stops */}
                        <div>
                          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Route stops ({0})', route.stops.length)}</p>
                          {route.stops.length === 0 ? (
                            <p className="mt-2 text-xs text-slate-500 dark:text-slate-300">{tr('No stops configured.')}</p>
                          ) : (
                            <ol className="mt-2 space-y-1.5">
                              {route.stops.map((stop, si) => (
                                <li key={`${stop.name}-${si}`} className="flex items-center gap-2 text-xs">
                                  <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold', si === 0 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300' : si === route.stops.length - 1 ? 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>{si + 1}</span>
                                  <span className="min-w-0 flex-1 truncate font-medium text-slate-700 dark:text-slate-200">{stop.name}</span>
                                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300"><Clock className="h-3 w-3" aria-hidden="true" /> {stop.time}</span>
                                </li>
                              ))}
                            </ol>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                          <Button size="sm" icon={UserPlus} disabled={isMaintenance || full || availableStudents.length === 0} onClick={() => openAssign(route.id)} className="flex-1">
                            {full ? tr('Route full') : isMaintenance ? tr('Unavailable') : tr('Assign student')}
                          </Button>
                          <Button size="sm" variant="outline" icon={isMaintenance ? CheckCircle2 : Wrench} loading={busy} onClick={() => void handleToggleStatus(route)}>
                            {isMaintenance ? tr('Activate') : tr('Maintenance')}
                          </Button>
                          <button type="button" aria-label={tr('Delete {0}', route.name)} title={route.occupied > 0 ? tr('Unassign all students first') : tr('Delete route')} onClick={() => setDeleteTarget(route)} className="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-300">
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </Card>
                  </motion.article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------- Allocations ------------------------------ */}
      {tab === 'allocations' && (
        <div role="tabpanel" id="panel-allocations" aria-labelledby="tab-allocations" className="mt-4">
          <Card className="p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <input type="search" value={allocSearch} onChange={(e) => setAllocSearch(e.target.value)} placeholder={tr('Search by student, roll number or route…')} aria-label={tr('Search allocations')} className="input-base pl-10" />
              </div>
              <div className="flex items-center gap-2">
                <Select aria-label={tr('Filter by route')} value={allocRoute} onChange={(e) => setAllocRoute(e.target.value)} className="flex-1 sm:w-[220px]">
                  <option value="">{tr('All routes')}</option>
                  {routes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </Select>
                {(allocSearch || allocRoute) && <Button variant="ghost" size="sm" icon={X} onClick={() => { setAllocSearch(''); setAllocRoute(''); }}>{tr('Clear')}</Button>}
              </div>
            </div>
            {allocationsApi.data && (
              <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-300">
                <Filter className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Showing')}{' '}<strong className="text-slate-800 dark:text-slate-200">{filteredAllocations.length}</strong>{' '}{tr('of {0} allocation{1}', allocations.length, allocations.length === 1 ? '' : 's')}{allocationsApi.loading && <RefreshCw className="h-3 w-3 animate-spin text-brand-500" aria-hidden="true" />}
              </p>
            )}
          </Card>

          <Card className="mt-5 overflow-hidden">
            {allocationsApi.error ? (
              <ErrorState title={tr('Couldn’t load allocations')} message={allocationsApi.error} onRetry={allocationsApi.refetch} />
            ) : (
              <Table
                columns={allocationColumns} data={filteredAllocations} rowKey={(a) => a.id} loading={allocationsApi.loading && !allocationsApi.data}
                caption={tr('Transport allocations')}
                empty={<EmptyState icon={Bus} title={allocations.length === 0 ? tr('No students allocated yet') : tr('No allocations match your filters')} description={allocations.length === 0 ? tr('Assign a student to a bus route so they can board at their nearest stop.') : tr('Try a different search term, route filter or clear the filters.')} action={allocations.length === 0 ? <Button size="sm" icon={UserPlus} onClick={() => openAssign()} disabled={selectableRoutes.length === 0 || availableStudents.length === 0}>{tr('Assign student')}</Button> : <Button size="sm" variant="outline" onClick={() => { setAllocSearch(''); setAllocRoute(''); }}>{tr('Clear filters')}</Button>} />}
              />
            )}
          </Card>
        </div>
      )}

      {/* ------------------------------- Add route modal -------------------------- */}
      <Modal
        open={formOpen} onClose={() => { if (!saving) setFormOpen(false); }}
        title={tr('Add a bus route')} description={tr('Register a new route with its bus, driver and stop schedule. It becomes available for allocations immediately.')}
        size="xl" closeOnBackdrop={!saving}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>{tr('Cancel')}</Button>
            <Button icon={Plus} loading={saving} onClick={() => void handleSave()}>{saving ? tr('Saving…') : tr('Add route')}</Button>
          </>
        }
      >
        <div className="space-y-5">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {tr(formError)}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={tr('Route name')} htmlFor="rt-name" error={errors.name} required className="sm:col-span-2">
              <Input id="rt-name" value={form.name} error={Boolean(errors.name)} onChange={(e) => setField('name', e.target.value)} placeholder={tr('e.g. Route 12 · Kothrud – Campus')} autoComplete="off" />
            </Field>
            <Field label={tr('Bus registration number')} htmlFor="rt-bus" error={errors.busNumber} required>
              <Input id="rt-bus" value={form.busNumber} error={Boolean(errors.busNumber)} onChange={(e) => setField('busNumber', e.target.value.toUpperCase())} placeholder={tr('MH-12-AB-1234')} autoComplete="off" className="font-mono" />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={tr('Capacity (seats)')} htmlFor="rt-cap" error={errors.capacity} required>
                <Input id="rt-cap" type="number" min={10} max={60} value={form.capacity} error={Boolean(errors.capacity)} onChange={(e) => setField('capacity', e.target.value)} />
              </Field>
              <Field label={tr('Annual fee (₹)')} htmlFor="rt-fee" error={errors.fee} required>
                <Input id="rt-fee" type="number" min={1} step="500" value={form.fee} error={Boolean(errors.fee)} onChange={(e) => setField('fee', e.target.value)} />
              </Field>
            </div>
            <Field label={tr('Driver name')} htmlFor="rt-driver" error={errors.driverName} required>
              <Input id="rt-driver" value={form.driverName} error={Boolean(errors.driverName)} onChange={(e) => setField('driverName', e.target.value)} placeholder={tr('e.g. Ramesh Patil')} autoComplete="off" />
            </Field>
            <Field label={tr('Driver mobile number')} htmlFor="rt-phone" error={errors.driverPhone} required>
              <Input id="rt-phone" inputMode="numeric" value={form.driverPhone} error={Boolean(errors.driverPhone)} onChange={(e) => setField('driverPhone', e.target.value)} placeholder={tr('10-digit mobile number')} autoComplete="off" />
            </Field>
          </div>

          {/* Stops */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-300">{tr('Stops & timings')}</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{tr('Add stops in the order the bus visits them (at least 2).')}</p>
              </div>
              <Button type="button" size="xs" variant="outline" icon={Plus} onClick={addStop}>{tr('Add stop')}</Button>
            </div>
            <div className="space-y-2">
              {form.stops.map((stop, index) => (
                <div key={index} className="flex items-center gap-2">
                  <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold', index === 0 ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300')}>{index + 1}</span>
                  <Input aria-label={tr('Stop {0} name', index + 1)} value={stop.name} onChange={(e) => setStop(index, { name: e.target.value })} placeholder={tr('Stop name, e.g. Shivaji Nagar')} className="flex-1" />
                  <Input aria-label={tr('Stop {0} time', index + 1)} type="time" value={stop.time} onChange={(e) => setStop(index, { time: e.target.value })} className="w-[112px] shrink-0" />
                  <button type="button" aria-label={tr('Remove stop {0}', index + 1)} disabled={form.stops.length <= 2} onClick={() => removeStop(index)} className="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300">
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
            {errors.stops && <p role="alert" className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">{tr(errors.stops)}</p>}
          </div>
        </div>
      </Modal>

      {/* ------------------------------ Assign modal ------------------------------ */}
      <Modal
        open={assignOpen} onClose={() => { if (!assigning) setAssignOpen(false); }}
        title={tr('Assign student to a bus route')} description={tr('Allocate a seat on an active route. Each student can hold one transport allocation.')}
        size="lg" closeOnBackdrop={!assigning}
        footer={
          <>
            <Button variant="outline" onClick={() => setAssignOpen(false)} disabled={assigning}>{tr('Cancel')}</Button>
            <Button icon={UserPlus} loading={assigning} disabled={!assignRouteId || !assignStudentId || !assignStop} onClick={() => void handleAssign()}>{assigning ? tr('Allocating…') : tr('Assign student')}</Button>
          </>
        }
      >
        <div className="space-y-4">
          {assignError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {tr(assignError)}
            </div>
          )}
          {selectableRoutes.length === 0 ? (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">{tr('No active route has free seats right now. Activate a route or add capacity first.')}</p>
          ) : (
            <>
              <Field label={tr('Route & bus')} htmlFor="as-route" required>
                <Select
                  id="as-route" value={assignRouteId} disabled={assigning}
                  onChange={(e) => {
                    setAssignRouteId(e.target.value);
                    const r = routes.find((x) => x.id === e.target.value);
                    setAssignStop(r?.stops[0]?.name ?? '');
                    if (assignError) setAssignError('');
                  }}
                >
                  {selectableRoutes.map((r) => <option key={r.id} value={r.id}>{tr('{0} ({1}) · {2} seats free', r.name, r.busNumber, r.capacity - r.occupied)}</option>)}
                </Select>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={tr('Boarding stop')} htmlFor="as-stop" required>
                  <Select id="as-stop" value={assignStop} disabled={assigning} onChange={(e) => { setAssignStop(e.target.value); if (assignError) setAssignError(''); }}>
                    <option value="">{tr('Select stop…')}</option>
                    {(selectedRoute?.stops ?? []).map((s) => <option key={`${s.name}-${s.time}`} value={s.name}>{s.name} · {s.time}</option>)}
                  </Select>
                </Field>
                <Field label={tr('Session')} htmlFor="as-session" required>
                  <Input id="as-session" value={assignSession} disabled={assigning} onChange={(e) => { setAssignSession(e.target.value); if (assignError) setAssignError(''); }} placeholder="e.g. 2026-27" />
                </Field>
              </div>
              <Field label={tr('Student ({0} eligible)', availableStudents.length)} htmlFor="as-student" required hint={tr('Only active students without an existing transport allocation are listed.')}>
                <Select id="as-student" value={assignStudentId} disabled={assigning} onChange={(e) => { setAssignStudentId(e.target.value); if (assignError) setAssignError(''); }}>
                  <option value="">{tr('Select a student…')}</option>
                  {availableStudents.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.rollNo} · {s.classSection}</option>)}
                </Select>
              </Field>
              {selectedRoute && (
                <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{selectedRoute.name}</p>
                    <Badge variant="indigo">{selectedRoute.busNumber}</Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {selectedRoute.stops.map((s, i) => (
                      <span key={`${s.name}-${i}`} className={cn('inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold', s.name === assignStop ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/30 dark:text-brand-50' : 'bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700')}>
                        <Clock className="h-3 w-3" aria-hidden="true" /> {s.name} · {s.time}
                      </span>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-slate-500 dark:text-slate-300">{tr('Annual transport fee:')}{' '}<strong className="font-semibold text-slate-700 dark:text-slate-200">{formatINR(selectedRoute.fee)}</strong>{' '}{tr('· Driver {0} (+91 {1})', selectedRoute.driverName, selectedRoute.driverPhone)}</p>
                </div>
              )}
            </>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => { if (!deleting) setDeleteTarget(null); }}
        onConfirm={handleDelete}
        title={tr('Delete this bus route?')}
        message={deleteTarget ? tr('{0} ({1}) will be permanently removed from the fleet{2}.', deleteTarget.name, deleteTarget.busNumber, deleteTarget.occupied > 0 ? tr('. {0} student{1} still allocated, unassign them first.', deleteTarget.occupied, deleteTarget.occupied === 1 ? ' is' : 's are') : '') : ''}
        confirmLabel={deleting ? tr('Deleting…') : tr('Delete route')}
        cancelLabel={tr('Keep route')}
        variant="danger"
        icon={Trash2}
        loading={deleting}
      />

      <ConfirmDialog
        open={Boolean(unassignTarget)}
        onClose={() => { if (!unassigning) setUnassignTarget(null); }}
        onConfirm={handleUnassign}
        title={tr('Unassign this student?')}
        message={unassignTarget ? tr('{0} ({1}) will be removed from {2} and the seat will become available for another student.', unassignTarget.studentName, unassignTarget.rollNo, unassignTarget.routeName) : ''}
        confirmLabel={unassigning ? tr('Unassigning…') : tr('Unassign student')}
        cancelLabel={tr('Keep allocation')}
        variant="danger"
        icon={X}
        loading={unassigning}
      />
    </div>
  );
}
