import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle, BedDouble, Building2, CheckCircle2, DoorOpen, Filter, IndianRupee, Phone, Search, UserPlus,
  Users, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  allocateRoom, listHostelAllocations, listHostelBlocks, vacateAllocation,
  type HostelAllocationWithMeta,
} from '../../services/hostelService';
import { listStudents } from '../../services/studentService';
import type { HostelBlock, HostelRoom } from '../../types';
import { cn, formatDate, formatINR } from '../../lib/utils';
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

function roomTone(room: HostelRoom): { pill: string; label: string } {
  const free = room.capacity - room.occupied;
  if (free <= 0) return { pill: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300', label: 'Full' };
  if (free === 1) return { pill: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300', label: '1 bed left' };
  return { pill: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300', label: `${free} beds free` };
}

/** Admin → Hostel: blocks, rooms and student room allocations. */
export default function AdminHostel() {
  useDocumentTitle('Hostel');
  const { toast, t } = useApp();
  const [tab, setTab] = useState<'blocks' | 'allocations'>('blocks');

  const blocksApi = useApi(() => listHostelBlocks(), []);
  const allocationsApi = useApi(() => listHostelAllocations(), []);
  const studentsApi = useApi(() => listStudents({ pageSize: 500, sortBy: 'name', sortDir: 'asc' }), []);

  const blocks = useMemo(() => blocksApi.data ?? [], [blocksApi.data]);
  const allocations = allocationsApi.data ?? [];
  const students = studentsApi.data?.data ?? [];

  const refresh = async () => { await Promise.all([blocksApi.refetch(), allocationsApi.refetch()]); };

  // Allocate modal
  const [allocOpen, setAllocOpen] = useState(false);
  const [studentId, setStudentId] = useState('');
  const [blockId, setBlockId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [allocError, setAllocError] = useState('');
  const [allocating, setAllocating] = useState(false);

  const allocatedStudentIds = useMemo(() => new Set(allocations.map((a) => a.studentId)), [allocations]);
  const eligibleStudents = useMemo(() => students.filter((s) => s.status === 'active' && !allocatedStudentIds.has(s.id)), [students, allocatedStudentIds]);
  const openBlocks = useMemo(() => blocks.filter((b) => b.occupied < b.capacity), [blocks]);

  const selectedStudent = students.find((s) => s.id === studentId) ?? null;
  const selectedBlock = blocks.find((b) => b.id === blockId) ?? null;
  const compatibleBlocks = useMemo(() => {
    if (!selectedStudent) return openBlocks;
    const gender = selectedStudent.gender === 'Male' ? 'Boys' : selectedStudent.gender === 'Female' ? 'Girls' : null;
    const matches = openBlocks.filter((b) => !gender || b.gender === gender);
    return matches.length > 0 ? matches : openBlocks;
  }, [selectedStudent, openBlocks]);
  const freeRooms = useMemo(() => (selectedBlock?.rooms ?? []).filter((r) => r.occupied < r.capacity), [selectedBlock]);

  const openAllocate = (presetBlockId?: string) => {
    const block = presetBlockId ? blocks.find((b) => b.id === presetBlockId) : openBlocks[0];
    setStudentId('');
    setBlockId(block?.id ?? '');
    setRoomId('');
    setAllocError('');
    setAllocOpen(true);
  };

  const handleAllocate = async () => {
    setAllocError('');
    if (!studentId) { setAllocError('Please select a student to allocate a room to.'); return; }
    if (!blockId) { setAllocError('Please choose a hostel block.'); return; }
    setAllocating(true);
    try {
      const record = await allocateRoom(studentId, blockId, roomId || undefined);
      await refresh();
      toast('Room allocated 🛏️', { description: `${record.studentName} was allocated Room ${record.roomNo} in ${record.blockName}.`, variant: 'success' });
      setAllocOpen(false);
    } catch (err) {
      setAllocError(err instanceof Error ? err.message : 'The room could not be allocated. Please try again.');
    } finally {
      setAllocating(false);
    }
  };

  // Vacate
  const [vacateTarget, setVacateTarget] = useState<HostelAllocationWithMeta | null>(null);
  const [vacating, setVacating] = useState(false);
  const handleVacate = async () => {
    if (!vacateTarget) return;
    setVacating(true);
    try {
      await vacateAllocation(vacateTarget.id);
      toast('Room vacated', { description: `${vacateTarget.studentName} vacated Room ${vacateTarget.roomNo} in ${vacateTarget.blockName}.`, variant: 'success' });
      setVacateTarget(null);
      await refresh();
    } catch (err) {
      toast('Could not vacate room', { description: err instanceof Error ? err.message : 'Please try again.', variant: 'error' });
    } finally {
      setVacating(false);
    }
  };

  // Allocation filters
  const [allocSearch, setAllocSearch] = useState('');
  const [allocBlock, setAllocBlock] = useState('');
  const filteredAllocations = useMemo(() => {
    const q = allocSearch.trim().toLowerCase();
    return allocations.filter((a) => (!allocBlock || a.blockId === allocBlock)
      && (!q || a.studentName.toLowerCase().includes(q) || a.rollNo.toLowerCase().includes(q) || a.roomNo.toLowerCase().includes(q)));
  }, [allocations, allocSearch, allocBlock]);

  const totalCapacity = blocks.reduce((s, b) => s + b.capacity, 0);
  const totalOccupied = blocks.reduce((s, b) => s + b.occupied, 0);

  const allocationColumns: Array<Column<HostelAllocationWithMeta>> = [
    {
      key: 'student', header: 'Student',
      render: (a) => (
        <div className="flex items-center gap-3">
          <Avatar name={a.studentName} color={a.studentAvatarColor} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">{a.studentName}</p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">{a.rollNo} · {a.classSection}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'block', header: 'Block',
      render: (a) => {
        const block = blocks.find((b) => b.id === a.blockId);
        return (
          <div>
            <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">{a.blockName}</p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">{block?.gender ?? '—'} hostel</p>
          </div>
        );
      },
    },
    {
      key: 'room', header: 'Room',
      render: (a) => (
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><DoorOpen className="h-4 w-4" aria-hidden="true" /></span>
          <div>
            <p className="text-[13px] font-bold text-slate-900 dark:text-white">Room {a.roomNo}</p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">{a.roomType}</p>
          </div>
        </div>
      ),
    },
    { key: 'allocatedOn', header: 'Allocated on', render: (a) => <span className="text-xs text-slate-600 dark:text-slate-300">{formatDate(a.allocatedOn)}</span> },
    {
      key: 'actions', header: '', align: 'right',
      render: (a) => <Button size="xs" variant="outline" icon={X} onClick={() => setVacateTarget(a)}>Vacate</Button>,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Hostel"
        description="View hostel blocks and rooms, check bed availability and manage student room allocations."
        actions={<Button size="sm" icon={UserPlus} onClick={() => openAllocate()} disabled={openBlocks.length === 0 || eligibleStudents.length === 0}>Allocate room</Button>}
      />

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Hostel blocks', value: blocks.length, sub: `${blocks.reduce((s, b) => s + b.rooms.length, 0)} rooms in total`, icon: Building2, tile: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
          { label: 'Beds occupied', value: totalOccupied, sub: `of ${totalCapacity} total capacity`, icon: BedDouble, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
          { label: 'Beds available', value: Math.max(0, totalCapacity - totalOccupied), sub: totalCapacity > 0 ? `${Math.round((totalOccupied / totalCapacity) * 100)}% occupancy` : 'No blocks configured', icon: DoorOpen, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
          { label: 'Residents', value: allocations.length, sub: 'students living on campus', icon: Users, tile: 'bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300' },
        ].map((s) => (
          <Card key={s.label} className="flex items-center gap-4 p-4">
            <span className={cn('icon-tile', s.tile)}><s.icon className="h-5 w-5" aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{s.label}</p>
              <p className="mt-0.5 font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{s.value}</p>
              <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">{s.sub}</p>
            </div>
          </Card>
        ))}
      </div>

      <Tabs
        className="mt-5" ariaLabel="Hostel sections" active={tab} onChange={(v) => setTab(v as 'blocks' | 'allocations')} variant="pill"
        tabs={[
          { id: 'blocks', label: 'Blocks & rooms', icon: Building2, count: blocks.length },
          { id: 'allocations', label: 'Room allocations', icon: BedDouble, count: allocations.length },
        ]}
      />

      {/* --------------------------------- Blocks -------------------------------- */}
      {tab === 'blocks' && (
        <div role="tabpanel" id="panel-blocks" aria-labelledby="tab-blocks" className="mt-4">
          {blocksApi.error ? (
            <Card className="p-6"><ErrorState title="Couldn’t load hostel blocks" message={blocksApi.error} onRetry={blocksApi.refetch} /></Card>
          ) : blocksApi.loading && !blocksApi.data ? (
            <PageSkeleton cards={0} />
          ) : blocks.length === 0 ? (
            <Card className="p-6"><EmptyState icon={Building2} title="No hostel blocks yet" description="Hostel blocks and rooms will appear here once configured." /></Card>
          ) : (
            <div className="space-y-5">
              {blocks.map((block, i) => (
                <BlockCard key={block.id} block={block} index={i} onAllocate={() => openAllocate(block.id)} canAllocate={block.occupied < block.capacity && eligibleStudents.length > 0} />
              ))}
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
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input type="search" value={allocSearch} onChange={(e) => setAllocSearch(e.target.value)} placeholder="Search by student, roll number or room…" aria-label="Search allocations" className="input-base pl-10" />
              </div>
              <div className="flex items-center gap-2">
                <Select aria-label="Filter by block" value={allocBlock} onChange={(e) => setAllocBlock(e.target.value)} className="flex-1 sm:w-[210px]">
                  <option value="">All blocks</option>
                  {blocks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </Select>
                {(allocSearch || allocBlock) && <Button variant="ghost" size="sm" icon={X} onClick={() => { setAllocSearch(''); setAllocBlock(''); }}>Clear</Button>}
              </div>
            </div>
            {allocationsApi.data && (
              <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <Filter className="h-3.5 w-3.5" aria-hidden="true" /> Showing <strong className="text-slate-800 dark:text-slate-200">{filteredAllocations.length}</strong> of {allocations.length} resident{allocations.length === 1 ? '' : 's'}
              </p>
            )}
          </Card>

          <Card className="mt-5 overflow-hidden">
            {allocationsApi.error ? (
              <ErrorState title="Couldn’t load allocations" message={allocationsApi.error} onRetry={allocationsApi.refetch} />
            ) : (
              <Table
                columns={allocationColumns} data={filteredAllocations} rowKey={(a) => a.id} loading={allocationsApi.loading && !allocationsApi.data}
                caption="Hostel room allocations"
                empty={<EmptyState icon={BedDouble} title={allocations.length === 0 ? 'No residents yet' : 'No allocations match your filters'} description={allocations.length === 0 ? 'Allocate a room to a student to get started.' : 'Try a different search term or block filter.'} action={allocations.length === 0 ? <Button size="sm" icon={UserPlus} onClick={() => openAllocate()} disabled={openBlocks.length === 0 || eligibleStudents.length === 0}>Allocate room</Button> : <Button size="sm" variant="outline" onClick={() => { setAllocSearch(''); setAllocBlock(''); }}>Clear filters</Button>} />}
              />
            )}
          </Card>
        </div>
      )}

      {/* ----------------------------- Allocate modal ----------------------------- */}
      <Modal
        open={allocOpen} onClose={() => { if (!allocating) setAllocOpen(false); }}
        title="Allocate a hostel room" description="Choose a student and a block. Leave the room on auto-assign to give the first available bed."
        size="lg" closeOnBackdrop={!allocating}
        footer={
          <>
            <Button variant="outline" onClick={() => setAllocOpen(false)} disabled={allocating}>Cancel</Button>
            <Button icon={BedDouble} loading={allocating} disabled={!studentId || !blockId} onClick={() => void handleAllocate()}>{allocating ? 'Allocating…' : 'Allocate room'}</Button>
          </>
        }
      >
        <div className="space-y-4">
          {allocError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {allocError}
            </div>
          )}
          {eligibleStudents.length === 0 ? (
            <p className="rounded-xl bg-amber-50 px-3.5 py-3 text-xs font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">Every active student already has a hostel room allocated.</p>
          ) : (
            <>
              <Field label={`Student (${eligibleStudents.length} eligible)`} htmlFor="ha-student" hint="Only active students without a room allocation are listed." required>
                <Select
                  id="ha-student" value={studentId} disabled={allocating}
                  onChange={(e) => {
                    const next = e.target.value;
                    setStudentId(next);
                    if (allocError) setAllocError('');
                    const st = students.find((s) => s.id === next);
                    const gender = st?.gender === 'Male' ? 'Boys' : st?.gender === 'Female' ? 'Girls' : null;
                    const current = blocks.find((b) => b.id === blockId);
                    if (!current || (gender && current.gender !== gender && current.occupied < current.capacity)) {
                      const match = openBlocks.find((b) => (!gender || b.gender === gender));
                      if (match) { setBlockId(match.id); setRoomId(''); }
                    }
                  }}
                >
                  <option value="">Select a student…</option>
                  {eligibleStudents.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.rollNo} · {s.classSection} · {s.gender}</option>)}
                </Select>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Hostel block" htmlFor="ha-block" required>
                  <Select id="ha-block" value={blockId} disabled={allocating} onChange={(e) => { setBlockId(e.target.value); setRoomId(''); if (allocError) setAllocError(''); }}>
                    <option value="">Select a block…</option>
                    {compatibleBlocks.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.gender} · {b.capacity - b.occupied} beds free</option>)}
                  </Select>
                </Field>
                <Field label="Room" htmlFor="ha-room" hint="Leave on auto-assign for the first available bed">
                  <Select id="ha-room" value={roomId} disabled={allocating || !selectedBlock} onChange={(e) => { setRoomId(e.target.value); if (allocError) setAllocError(''); }}>
                    <option value="">Auto-assign first available room</option>
                    {freeRooms.map((r) => <option key={r.id} value={r.id}>Room {r.roomNo} · Floor {r.floor} · {r.type} · {r.capacity - r.occupied} free</option>)}
                  </Select>
                </Field>
              </div>
              {selectedStudent && selectedBlock && (
                <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="flex flex-wrap items-center gap-2">
                    <Avatar name={selectedStudent.name} color={selectedStudent.avatarColor} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">{selectedStudent.name}</p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">{selectedStudent.rollNo} · {selectedStudent.classSection} · {selectedStudent.gender}</p>
                    </div>
                    <Badge variant={selectedBlock.gender === 'Boys' ? 'sky' : 'rose'} className="ml-auto">{selectedBlock.gender} hostel</Badge>
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-white px-2 py-2 dark:bg-slate-900">
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Block</dt>
                      <dd className="mt-0.5 truncate text-xs font-extrabold text-slate-900 dark:text-white">{selectedBlock.name}</dd>
                    </div>
                    <div className="rounded-xl bg-white px-2 py-2 dark:bg-slate-900">
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Warden</dt>
                      <dd className="mt-0.5 truncate text-xs font-extrabold text-slate-900 dark:text-white">{selectedBlock.warden}</dd>
                    </div>
                    <div className="rounded-xl bg-white px-2 py-2 dark:bg-slate-900">
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Annual fee</dt>
                      <dd className="mt-0.5 truncate text-xs font-extrabold text-brand-700 dark:text-brand-300">{formatINR(selectedBlock.feePerYear)}</dd>
                    </div>
                  </dl>
                  <p className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {selectedStudent.gender === 'Other' ? 'Gender-neutral / staff discretion applies for this student — please confirm with the warden.' : `Students are normally allocated to the ${selectedStudent.gender === 'Male' ? 'Boys' : 'Girls'} hostel based on their recorded gender.`}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(vacateTarget)}
        onClose={() => { if (!vacating) setVacateTarget(null); }}
        onConfirm={handleVacate}
        title="Vacate this room?"
        message={vacateTarget ? `${vacateTarget.studentName} (${vacateTarget.rollNo}) will be checked out of Room ${vacateTarget.roomNo} in ${vacateTarget.blockName}. The bed will become available for allocation.` : ''}
        confirmLabel={vacating ? 'Vacating…' : 'Vacate room'}
        cancelLabel="Keep resident"
        variant="danger"
        icon={DoorOpen}
        loading={vacating}
      />
    </div>
  );
}

/* ------------------------------ Block card ------------------------------ */

function BlockCard({ block, index, onAllocate, canAllocate }: { block: HostelBlock; index: number; onAllocate: () => void; canAllocate: boolean }) {
  const pct = block.capacity > 0 ? Math.round((block.occupied / block.capacity) * 100) : 0;
  const isBoys = block.gender === 'Boys';
  return (
    <motion.article initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: index * 0.06 }}>
      <Card className="overflow-hidden">
        <div className={cn('relative flex flex-col gap-4 px-5 py-5 text-white sm:flex-row sm:items-center sm:justify-between sm:px-6', isBoys ? 'bg-gradient-to-r from-sky-900 via-sky-700 to-brand-600' : 'bg-gradient-to-r from-rose-900 via-rose-700 to-saffron-500')}>
          <div className="pointer-events-none absolute inset-0 bg-dots opacity-25" aria-hidden="true" />
          <div className="relative flex items-center gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur"><Building2 className="h-6 w-6" aria-hidden="true" /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-extrabold tracking-tight">{block.name}</h2>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider backdrop-blur">{block.gender} hostel</span>
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-white/85">
                <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" aria-hidden="true" /> Warden: {block.warden}</span>
                <a href={`tel:+91${block.wardenPhone}`} className="focus-ring inline-flex items-center gap-1 rounded hover:underline"><Phone className="h-3.5 w-3.5" aria-hidden="true" /> +91 {block.wardenPhone}</a>
                <span className="inline-flex items-center gap-1"><IndianRupee className="h-3.5 w-3.5" aria-hidden="true" /> {formatINR(block.feePerYear)} / year</span>
              </p>
            </div>
          </div>
          <div className="relative flex items-center gap-4 sm:flex-col sm:items-end sm:gap-2">
            <div className="text-left sm:text-right">
              <p className="font-display text-3xl font-extrabold leading-none">{block.occupied}<span className="text-base font-bold text-white/70"> / {block.capacity}</span></p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-white/75">beds occupied · {pct}%</p>
            </div>
            <Button size="sm" variant="secondary" icon={UserPlus} disabled={!canAllocate} onClick={onAllocate} className="border-0 bg-white/95 text-slate-900 hover:bg-white">
              {block.occupied >= block.capacity ? 'Block full' : 'Allocate here'}
            </Button>
          </div>
        </div>
        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800">
          <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.7 }} className={cn('h-full', isBoys ? 'bg-sky-500' : 'bg-rose-500')} />
        </div>

        <div className="p-5 sm:p-6">
          <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            <DoorOpen className="h-3.5 w-3.5" aria-hidden="true" /> Rooms ({block.rooms.length})
          </h3>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {block.rooms.map((room) => {
              const tone = roomTone(room);
              const roomPct = room.capacity > 0 ? Math.round((room.occupied / room.capacity) * 100) : 0;
              return (
                <li key={room.id} className={cn('rounded-2xl border px-3.5 py-3', tone.pill)}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-extrabold">Room {room.roomNo}</p>
                    <Badge variant={room.type === 'AC' ? 'sky' : 'slate'}>{room.type}</Badge>
                  </div>
                  <p className="mt-1 text-[11px] font-semibold">Floor {room.floor} · {room.occupied}/{room.capacity} beds · {tone.label}</p>
                  <div className="mt-2 flex gap-1" aria-hidden="true">
                    {Array.from({ length: room.capacity }).map((_, bi) => (
                      <span key={bi} className={cn('h-2 flex-1 rounded-full', bi < room.occupied ? 'bg-current opacity-70' : 'bg-white/70 dark:bg-white/10')} />
                    ))}
                  </div>
                  <p className="mt-1.5 text-[10px] font-bold uppercase tracking-wider">{roomPct}% occupied</p>
                </li>
              );
            })}
          </ul>
        </div>
      </Card>
    </motion.article>
  );
}
