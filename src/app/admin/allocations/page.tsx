'use client';

import * as React from 'react';
import { useQuery, useMutation } from 'convex/react';
import {
  Users,
  BookOpen,
  Check,
  X,
  Loader2,
  Search,
  ChevronDown,
  UserPlus,
  AlertCircle,
  BarChart3,
  Filter,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from 'convex/_generated/api';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/atoms/Input';
import { Badge } from '@/components/atoms/Badge';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

interface Lecturer {
  _id: string;
  name: string;
  nip: string;
}

interface Course {
  _id: string;
  code: string;
  name: string;
  sks: number;
}

interface Allocation {
  _id: string;
  semesterId: string;
  courseId: string;
  lecturerIds: string[];
  course?: Course | null;
  lecturers?: (Lecturer | null)[];
}

interface Semester {
  _id: string;
  academicYear: string;
  type: 'ganjil' | 'genap';
  isActive: boolean;
}

export default function LecturerAllocationPage() {
  const [selectedSemesterId, setSelectedSemesterId] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [lecturerSearch, setLecturerSearch] = React.useState('');
  const [selectedCourseId, setSelectedCourseId] = React.useState<string | null>(null);
  const [selectedLecturerIds, setSelectedLecturerIds] = React.useState<string[]>([]);
  const [isAllocationDialogOpen, setIsAllocationDialogOpen] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

  // Queries
  const semesters = useQuery(api.semesters.getAll);
  const activeSemester = useQuery(api.semesters.getActive);
  const courses = useQuery(api.courses.getAll);
  const lecturers = useQuery(api.lecturers.getAll);
  const allocations = useQuery(
    api.course_allocations.getBySemesterWithDetails,
    selectedSemesterId ? { semesterId: selectedSemesterId as any } : 'skip'
  );
  const stats = useQuery(
    api.course_allocations.getStats,
    selectedSemesterId ? { semesterId: selectedSemesterId as any } : 'skip'
  );

  // Mutations
  const upsertAllocation = useMutation(api.course_allocations.upsert);
  const removeAllocation = useMutation(api.course_allocations.remove);

  // Set active semester as default selection
  React.useEffect(() => {
    if (activeSemester && !selectedSemesterId) {
      setSelectedSemesterId(activeSemester._id);
    }
  }, [activeSemester, selectedSemesterId]);

  // Filter courses by search
  const filteredCourses = React.useMemo(() => {
    if (!courses) return [];
    if (!searchQuery) return courses;

    return courses.filter(
      (course) =>
        course.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        course.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [courses, searchQuery]);

  // Filter lecturers by search
  const filteredLecturers = React.useMemo(() => {
    if (!lecturers) return [];
    if (!lecturerSearch) return lecturers;

    return lecturers.filter(
      (l) =>
        l.name.toLowerCase().includes(lecturerSearch.toLowerCase()) ||
        l.nip.includes(lecturerSearch)
    );
  }, [lecturers, lecturerSearch]);

  // Get allocation for a course
  const getAllocationForCourse = (courseId: string): Allocation | undefined => {
    if (!allocations) return undefined;
    return allocations.find((a) => a.courseId === courseId);
  };

  // Get courses without allocation
  const unallocatedCourses = React.useMemo(() => {
    if (!filteredCourses || !allocations) return [];
    const allocatedIds = new Set(allocations.map((a) => a.courseId));
    return filteredCourses.filter((c) => !allocatedIds.has(c._id));
  }, [filteredCourses, allocations]);

  // Open allocation dialog
  const openAllocationDialog = (course?: Course) => {
    if (course) {
      setSelectedCourseId(course._id);
      const existing = getAllocationForCourse(course._id);
      setSelectedLecturerIds(existing ? existing.lecturerIds : []);
    } else {
      setSelectedCourseId(null);
      setSelectedLecturerIds([]);
    }
    setLecturerSearch('');
    setIsAllocationDialogOpen(true);
  };

  // Toggle lecturer selection
  const toggleLecturer = (lecturerId: string) => {
    setSelectedLecturerIds((prev) =>
      prev.includes(lecturerId)
        ? prev.filter((id) => id !== lecturerId)
        : [...prev, lecturerId]
    );
  };

  // Handle save allocation
  const handleSaveAllocation = async () => {
    if (!selectedSemesterId || !selectedCourseId) {
      toast.error('Pilih semester dan mata kuliah terlebih dahulu');
      return;
    }

    if (selectedLecturerIds.length === 0) {
      toast.error('Pilih minimal satu dosen pengampu');
      return;
    }

    setIsSaving(true);
    try {
      await upsertAllocation({
        semesterId: selectedSemesterId as any,
        courseId: selectedCourseId as any,
        lecturerIds: selectedLecturerIds as any,
      });

      toast.success('Alokasi dosen berhasil disimpan');
      setIsAllocationDialogOpen(false);
      setSelectedCourseId(null);
      setSelectedLecturerIds([]);
    } catch (error: any) {
      toast.error(error.message || 'Gagal menyimpan alokasi');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle delete allocation
  const handleDeleteAllocation = async (allocation: Allocation) => {
    if (!confirm(`Hapus alokasi dosen untuk ${allocation.course?.name}?`)) return;

    try {
      await removeAllocation({ id: allocation._id as any });
      toast.success('Alokasi berhasil dihapus');
    } catch (error: any) {
      toast.error(error.message || 'Gagal menghapus alokasi');
    }
  };

  const isLoading = semesters === undefined || courses === undefined || lecturers === undefined;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Alokasi Dosen Pengampu</h1>
          <p className="text-muted-foreground">
            Atur tim dosen pengampu untuk setiap mata kuliah per semester
          </p>
        </div>
      </div>

      {/* Semester Selector */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <label className="text-sm font-medium text-foreground mb-1.5 block">Semester</label>
          <div className="relative">
            <select
              value={selectedSemesterId || ''}
              onChange={(e) => setSelectedSemesterId(e.target.value || null)}
              className="w-full h-10 rounded-lg border border-input bg-background px-3 py-2 text-sm appearance-none"
            >
              <option value="">Pilih Semester</option>
              {semesters?.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.academicYear} - {s.type === 'ganjil' ? 'Ganjil' : 'Genap'}
                  {s.isActive ? ' (Aktif)' : ''}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          </div>
        </div>

        {/* Search */}
        <div className="flex-1">
          <label className="text-sm font-medium text-foreground mb-1.5 block">Cari Mata Kuliah</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Kode atau nama mata kuliah..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="rounded-lg border p-4 animate-pulse">
              <div className="flex justify-between mb-2">
                <div className="h-5 w-32 bg-muted rounded" />
                <div className="h-6 w-16 bg-muted rounded" />
              </div>
              <div className="h-4 w-48 bg-muted rounded" />
            </div>
          ))}
        </div>
      ) : !selectedSemesterId ? (
        <div className="rounded-lg border p-8 text-center bg-card">
          <Filter className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">
            Pilih semester terlebih dahulu untuk melihat alokasi dosen
          </p>
        </div>
      ) : (
        <>
          {/* Stats Cards */}
          {stats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="rounded-lg border p-4 bg-card">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <BookOpen className="h-4 w-4" />
                  <span className="text-sm">Total MK</span>
                </div>
                <p className="text-2xl font-bold text-foreground">{stats.totalCourses}</p>
              </div>
              <div className="rounded-lg border p-4 bg-emerald-50 dark:bg-emerald-950/20">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 mb-1">
                  <Check className="h-4 w-4" />
                  <span className="text-sm">Terlolasi</span>
                </div>
                <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{stats.allocatedCourses}</p>
              </div>
              <div className="rounded-lg border p-4 bg-amber-50 dark:bg-amber-950/20">
                <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 mb-1">
                  <AlertCircle className="h-4 w-4" />
                  <span className="text-sm">Belum Dialokasi</span>
                </div>
                <p className="text-2xl font-bold text-amber-700 dark:text-amber-400">{stats.unallocatedCourses}</p>
              </div>
              <div className="rounded-lg border p-4 bg-card">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Users className="h-4 w-4" />
                  <span className="text-sm">Dosen Aktif</span>
                </div>
                <p className="text-2xl font-bold text-foreground">{stats.lecturersWithAssignments}/{stats.totalLecturers}</p>
              </div>
            </div>
          )}

          {/* Unallocated Courses Alert */}
          {unallocatedCourses.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-900/50 p-4"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-500 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium text-amber-800 dark:text-amber-300">
                    {unallocatedCourses.length} mata kuliah belum dialokasi
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {unallocatedCourses.slice(0, 5).map((course) => (
                      <Badge
                        key={course._id}
                        variant="outline"
                        className="bg-white dark:bg-background cursor-pointer hover:bg-amber-100 dark:hover:bg-amber-900/30"
                        onClick={() => openAllocationDialog(course)}
                      >
                        {course.code}
                      </Badge>
                    ))}
                    {unallocatedCourses.length > 5 && (
                      <Badge variant="outline" className="bg-white dark:bg-background">
                        +{unallocatedCourses.length - 5} lainnya
                      </Badge>
                    )}
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() => openAllocationDialog(unallocatedCourses[0])}
                  className="bg-amber-600 hover:bg-amber-700"
                >
                  <UserPlus className="h-4 w-4 mr-1" />
                  Alokasi
                </Button>
              </div>
            </motion.div>
          )}

          {/* Course List with Allocations */}
          <div className="space-y-3">
            {filteredCourses.map((course) => {
              const allocation = getAllocationForCourse(course._id);
              const isAllocated = !!allocation;

              return (
                <motion.div
                  key={course._id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className={cn(
                    'rounded-xl border p-4 transition-all hover:shadow-sm',
                    isAllocated
                      ? 'bg-emerald-50/30 dark:bg-emerald-950/10 border-emerald-200 dark:border-emerald-900/50'
                      : 'bg-card'
                  )}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono text-sm text-muted-foreground">
                          {course.code}
                        </span>
                        <Badge
                          variant="outline"
                          className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400"
                        >
                          {course.sks} SKS
                        </Badge>
                        {isAllocated && (
                          <Badge className="bg-emerald-500 text-white text-xs">
                            <Check className="h-3 w-3 mr-1" />
                            Terlolasi
                          </Badge>
                        )}
                      </div>
                      <h3 className="font-semibold text-foreground">{course.name}</h3>

                      {/* Lecturers */}
                      <div className="mt-3">
                        <p className="text-xs text-muted-foreground mb-1.5 flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          Tim Dosen Pengampu:
                        </p>
                        {isAllocated && allocation.lecturers && allocation.lecturers.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {allocation.lecturers.filter((l): l is Lecturer => l !== null).map((lecturer) => (
                              <Badge
                                key={lecturer._id}
                                variant="secondary"
                                className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400"
                              >
                                {lecturer.name}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground italic">
                            Belum ada dosen pengampu
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openAllocationDialog(course)}
                      >
                        <UserPlus className="h-4 w-4 mr-1" />
                        {isAllocated ? 'Edit' : 'Alokasi'}
                      </Button>
                      {isAllocated && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteAllocation(allocation)}
                          className="text-destructive hover:text-destructive"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </>
      )}

      {/* Allocation Dialog */}
      <AnimatePresence>
        {isAllocationDialogOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={() => setIsAllocationDialogOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-foreground">Alokasi Dosen Pengampu</h2>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsAllocationDialogOpen(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="space-y-4">
                {/* Course Selection */}
                <div>
                  <label className="text-sm font-medium text-foreground mb-1.5 block">
                    Mata Kuliah
                  </label>
                  <select
                    value={selectedCourseId || ''}
                    onChange={(e) => {
                      const courseId = e.target.value;
                      setSelectedCourseId(courseId || null);
                      if (courseId && allocations) {
                        const existing = allocations.find((a) => a.courseId === courseId);
                        setSelectedLecturerIds(existing ? existing.lecturerIds : []);
                      } else {
                        setSelectedLecturerIds([]);
                      }
                    }}
                    className="w-full h-10 rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Pilih Mata Kuliah</option>
                    {courses?.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.code} - {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Selected Course Info */}
                {selectedCourseId && (
                  <div className="p-3 rounded-lg bg-muted/50">
                    {(() => {
                      const course = courses?.find((c) => c._id === selectedCourseId);
                      if (!course) return null;
                      return (
                        <>
                          <p className="font-medium text-foreground">{course.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {course.code} • {course.sks} SKS
                          </p>
                        </>
                      );
                    })()}
                  </div>
                )}

                {/* Lecturer Selection */}
                <div>
                  <label className="text-sm font-medium text-foreground mb-1.5 block">
                    Tim Dosen Pengampu
                  </label>
                  <div className="relative mb-2">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Cari dosen..."
                      value={lecturerSearch}
                      onChange={(e) => setLecturerSearch(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <div className="max-h-60 overflow-y-auto border rounded-lg">
                    {filteredLecturers.length === 0 ? (
                      <p className="p-3 text-sm text-muted-foreground text-center">
                        Tidak ada dosen
                      </p>
                    ) : (
                      <div className="divide-y">
                        {filteredLecturers.map((lecturer) => {
                          const isSelected = selectedLecturerIds.includes(lecturer._id);
                          return (
                            <button
                              key={lecturer._id}
                              type="button"
                              onClick={() => toggleLecturer(lecturer._id)}
                              className={cn(
                                'w-full p-3 text-left hover:bg-muted/50 transition-colors flex items-center justify-between',
                                isSelected && 'bg-emerald-50 dark:bg-emerald-950/30'
                              )}
                            >
                              <div>
                                <p className="font-medium text-foreground">{lecturer.name}</p>
                                <p className="text-xs text-muted-foreground">{lecturer.nip}</p>
                              </div>
                              {isSelected && (
                                <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center">
                                  <Check className="h-3 w-3 text-white" />
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  {selectedLecturerIds.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-2">
                      {selectedLecturerIds.length} dosen dipilih
                    </p>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <Button
                  variant="outline"
                  onClick={() => setIsAllocationDialogOpen(false)}
                  disabled={isSaving}
                >
                  Batal
                </Button>
                <Button
                  onClick={handleSaveAllocation}
                  disabled={isSaving || !selectedCourseId || selectedLecturerIds.length === 0}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4 mr-2" />
                      Simpan Alokasi
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
