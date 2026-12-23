/**
 * Transport service — routes, fleet and student allocations.
 * Future Supabase replacement: tables `bus_routes`, `route_stops`, `transport_allocations`.
 */
import type { BusRoute, TransportAllocation } from '../types';
import { addActivity, getDb, persistDb } from './mockDb';
import { ServiceError, assert, simulate, uid } from './api';
import { isValidPhone } from '../lib/utils';

export interface RouteInput {
  name: string;
  busNumber: string;
  driverName: string;
  driverPhone: string;
  capacity: number;
  fee: number;
  stops: Array<{ name: string; time: string }>;
}

export interface TransportAllocationWithMeta extends TransportAllocation {
  studentName: string;
  rollNo: string;
  classSection: string;
  studentAvatarColor: string;
  routeName: string;
  busNumber: string;
}

export async function listRoutes(): Promise<BusRoute[]> {
  return simulate(() => getDb().busRoutes);
}

export async function createRoute(input: RouteInput): Promise<BusRoute> {
  return simulate(() => {
    assert(input.name.trim().length >= 5, 'Route name must be at least 5 characters.');
    assert(input.busNumber.trim().length >= 5, 'Bus registration number is required.');
    assert(input.driverName.trim().length >= 3, 'Driver name is required.');
    assert(isValidPhone(input.driverPhone), 'Enter a valid 10-digit driver mobile number.');
    assert(input.capacity >= 10 && input.capacity <= 60, 'Capacity must be between 10 and 60 seats.');
    assert(input.fee > 0, 'Annual route fee must be greater than zero.');
    const stops = input.stops.filter((s) => s.name.trim() && s.time.trim());
    assert(stops.length >= 2, 'Add at least two stops with timings.');
    const db = getDb();
    const route: BusRoute = {
      id: uid('r'), name: input.name.trim(), busNumber: input.busNumber.trim().toUpperCase(),
      driverName: input.driverName.trim(), driverPhone: input.driverPhone.trim(), capacity: input.capacity,
      occupied: 0, fee: input.fee, status: 'active', stops: stops.map((s) => ({ name: s.name.trim(), time: s.time })),
    };
    db.busRoutes.push(route);
    addActivity(db, {
      type: 'course', title: 'Transport route added',
      description: `${route.name} (${route.busNumber}) was added with ${stops.length} stops.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return route;
  });
}

export async function updateRouteStatus(id: string, status: BusRoute['status']): Promise<BusRoute> {
  return simulate(() => {
    const db = getDb();
    const route = db.busRoutes.find((r) => r.id === id);
    if (!route) throw new ServiceError('Route not found.');
    if (status === 'maintenance' && route.occupied > 0) {
      throw new ServiceError('Reassign the students on this route before marking the bus for maintenance.');
    }
    route.status = status;
    addActivity(db, {
      type: 'course', title: 'Transport status updated',
      description: `${route.name} is now ${status === 'active' ? 'operational' : 'under maintenance'}.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return route;
  });
}

export async function deleteRoute(id: string): Promise<{ id: string }> {
  return simulate(() => {
    const db = getDb();
    const route = db.busRoutes.find((r) => r.id === id);
    if (!route) throw new ServiceError('Route not found.');
    assert(route.occupied === 0, 'Unassign all students from this route before deleting it.');
    db.busRoutes = db.busRoutes.filter((r) => r.id !== id);
    persistDb();
    return { id };
  });
}

export async function listTransportAllocations(): Promise<TransportAllocationWithMeta[]> {
  return simulate(() => {
    const db = getDb();
    return db.transportAllocations.map((a) => {
      const student = db.students.find((s) => s.id === a.studentId);
      const route = db.busRoutes.find((r) => r.id === a.routeId);
      return {
        ...a, studentName: student?.name ?? 'Unknown student', rollNo: student?.rollNo ?? '—',
        classSection: student?.classSection ?? '—', studentAvatarColor: student?.avatarColor ?? 'indigo',
        routeName: route?.name ?? 'Route', busNumber: route?.busNumber ?? '—',
      };
    });
  });
}

export async function assignStudentToRoute(routeId: string, studentId: string, stop: string, session: string): Promise<TransportAllocationWithMeta> {
  return simulate(() => {
    const db = getDb();
    const route = db.busRoutes.find((r) => r.id === routeId);
    if (!route) throw new ServiceError('Route not found.');
    assert(route.status === 'active', 'This bus is currently under maintenance.');
    assert(route.occupied < route.capacity, 'This route is full. Please choose another route.');
    const student = db.students.find((s) => s.id === studentId);
    if (!student) throw new ServiceError('Student not found.');
    assert(!db.transportAllocations.some((a) => a.studentId === studentId), 'This student already has a transport allocation.');
    assert(route.stops.some((s) => s.name === stop), 'Please select a valid boarding stop.');
    const allocation: TransportAllocation = { id: uid('ta'), studentId, routeId, stop, session };
    db.transportAllocations.push(allocation);
    route.occupied += 1;
    addActivity(db, {
      type: 'student', title: 'Transport allocated',
      description: `${student.name} assigned to ${route.name} (${stop}).`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return {
      ...allocation, studentName: student.name, rollNo: student.rollNo, classSection: student.classSection,
      studentAvatarColor: student.avatarColor, routeName: route.name, busNumber: route.busNumber,
    };
  });
}

export async function unassignTransportAllocation(id: string): Promise<{ id: string }> {
  return simulate(() => {
    const db = getDb();
    const allocation = db.transportAllocations.find((a) => a.id === id);
    if (!allocation) throw new ServiceError('Allocation not found.');
    const route = db.busRoutes.find((r) => r.id === allocation.routeId);
    if (route) route.occupied = Math.max(0, route.occupied - 1);
    db.transportAllocations = db.transportAllocations.filter((a) => a.id !== id);
    persistDb();
    return { id };
  });
}
