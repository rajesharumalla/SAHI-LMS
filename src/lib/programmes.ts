export const CLASS_OPTIONS = [
  ...Array.from({ length: 10 }, (_, index) => `Class ${index + 1}`),
  'Class 11 - Science', 'Class 11 - Commerce', 'Class 12 - Science', 'Class 12 - Commerce',
  'B.Com', 'B.Sc Computer Science', 'BCA', 'B.Tech',
];

export function streamForClass(classSection: string): string {
  if (classSection.endsWith('Science') && !classSection.startsWith('B.')) return 'Science';
  if (classSection.endsWith('Commerce') || classSection === 'B.Com') return 'Commerce';
  if (classSection === 'B.Sc Computer Science') return 'Computer Science';
  if (classSection === 'BCA') return 'Information Technology';
  if (classSection === 'B.Tech') return 'Engineering';
  return 'General';
}

export function institutionForClass(classSection: string): string {
  if (classSection === 'B.Com' || classSection === 'B.Sc Computer Science') return 'Sahi College of Arts and Science';
  if (classSection === 'BCA' || classSection === 'B.Tech') return 'Sahi Institute of Technology';
  return 'Sahi Higher Secondary School';
}
