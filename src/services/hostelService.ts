/**
 * Hostel service — blocks, rooms, allocation and vacation.
 * Future Supabase replacement: tables `hostel_blocks`, `hostel_rooms`, `hostel_allocations`.
 */
import type { HostelAllocation, HostelBlock } from '../types';
import { addActivity, dateOnlyOffset, getDb, persistDb } from './mockDb';
import { ServiceError, assert, simulate, uid } from './api';

export interface HostelAllocationWithMeta extends HostelAllocation {
  studentName: string;
  rollNo: string;
  classSection: string;
  studentAvatarColor: string;
  blockName: string;
  roomType: string;
}

export async function listHostelBlocks(): Promise<HostelBlock[]> {
  return simulate(() => getDb().hostelBlocks);
}

export async function listHostelAllocations(): Promise<HostelAllocationWithMeta[]> {
  return simulate(() => {
    const db = getDb();
    return db.hostelAllocations.map((a) => {
      const student = db.students.find((s) => s.id === a.studentId);
      const block = db.hostelBlocks.find((b) => b.id === a.blockId);
      const room = block?.rooms.find((r) => r.roomNo === a.roomNo);
      return {
        ...a, studentName: student?.name ?? 'Unknown student', rollNo: student?.rollNo ?? '—',
        classSection: student?.classSection ?? '—', studentAvatarColor: student?.avatarColor ?? 'indigo',
        blockName: block?.name ?? 'Hostel', roomType: room?.type ?? '—',
      };
    });
  });
}

export async function allocateRoom(studentId: string, blockId: string, roomId?: string): Promise<HostelAllocationWithMeta> {
  return simulate(() => {
    const db = getDb();
    const student = db.students.find((s) => s.id === studentId);
    if (!student) throw new ServiceError('Student not found.');
    const block = db.hostelBlocks.find((b) => b.id === blockId);
    if (!block) throw new ServiceError('Hostel block not found.');
    assert(!db.hostelAllocations.some((a) => a.studentId === studentId), 'This student already has a hostel room.');
    const room = roomId ? block.rooms.find((r) => r.id === roomId) : block.rooms.find((r) => r.occupied < r.capacity);
    if (!room) throw new ServiceError('The selected room is not available.');
    assert(room.occupied < room.capacity, 'This room is already full. Please choose another room.');
    room.occupied += 1;
    block.occupied += 1;
    const allocation: HostelAllocation = {
      id: uid('ha'), studentId, blockId, roomNo: room.roomNo, allocatedOn: dateOnlyOffset(0),
    };
    db.hostelAllocations.push(allocation);
    addActivity(db, {
      type: 'student', title: 'Hostel room allocated',
      description: `${student.name} was allocated Room ${room.roomNo} in ${block.name}.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return {
      ...allocation, studentName: student.name, rollNo: student.rollNo, classSection: student.classSection,
      studentAvatarColor: student.avatarColor, blockName: block.name, roomType: room.type,
    };
  });
}

export async function vacateAllocation(id: string): Promise<{ id: string }> {
  return simulate(() => {
    const db = getDb();
    const allocation = db.hostelAllocations.find((a) => a.id === id);
    if (!allocation) throw new ServiceError('Allocation not found.');
    const block = db.hostelBlocks.find((b) => b.id === allocation.blockId);
    const room = block?.rooms.find((r) => r.roomNo === allocation.roomNo);
    if (block) block.occupied = Math.max(0, block.occupied - 1);
    if (room) room.occupied = Math.max(0, room.occupied - 1);
    db.hostelAllocations = db.hostelAllocations.filter((a) => a.id !== id);
    const student = db.students.find((s) => s.id === allocation.studentId);
    addActivity(db, {
      type: 'student', title: 'Hostel room vacated',
      description: `${student?.name ?? 'Student'} vacated Room ${allocation.roomNo} in ${block?.name ?? 'the hostel'}.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return { id };
  });
}
