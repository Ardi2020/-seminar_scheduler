'use client';

import * as React from 'react';
import { useQuery, useMutation } from 'convex/react';
import {
  Plus,
  Edit,
  Trash2,
  Search,
  Loader2,
  BookOpen,
  Users,
  RefreshCw,
  X,
  Check,
  Upload,
  Download,
  FileText,
  AlertCircle,
  Info,
} from 'lucide-react';
import { toast } from 'sonner';
import Papa from 'papaparse';
import { api } from 'convex/_generated/api';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/atoms/Input';
import { Label } from '@/components/atoms/Label';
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
  lecturerIds: string[];
  semester?: number;
  description?: string;
  lecturers?: Lecturer[];
}

// CSV Import types
interface ParsedCourseRow {
  _rowNumber: number;
  kode: string;
  nama: string;
  sks: number;
  semester: number | null;
  _isValid: boolean;
  _errors: string[];
}

interface ImportResult {
  inserted: number;
  updated: number;
  skipped: number;
  errors: string[];
  total: number;
  message: string;
}

export default function MasterCoursesPage() {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = React.useState(false);
  const [editingCourse, setEditingCourse] = React.useState<Course | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isSeeding, setIsSeeding] = React.useState(false);

  // CSV Import state
  const [isImportDialogOpen, setIsImportDialogOpen] = React.useState(false);
  const [parsedCourses, setParsedCourses] = React.useState<ParsedCourseRow[]>([]);
  const [isImporting, setIsImporting] = React.useState(false);
  const [importResult, setImportResult] = React.useState<ImportResult | null>(null);

  // Form state
  const [formData, setFormData] = React.useState({
    code: '',
    name: '',
    sks: 3,
    lecturerIds: [] as string[],
    semester: 1,
    description: '',
  });

  // Lecturer search state
  const [lecturerSearch, setLecturerSearch] = React.useState('');

  // Queries
  const courses = useQuery(api.courses.getAllWithLecturers);
  const lecturers = useQuery(api.lecturers.getAll);

  // Mutations
  const createCourse = useMutation(api.courses.create);
  const updateCourse = useMutation(api.courses.update);
  const deleteCourse = useMutation(api.courses.remove);
  const seedCourses = useMutation(api.courses.seed);
  const bulkImportCourses = useMutation(api.courses.bulkImport);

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

  // Toggle lecturer selection
  const toggleLecturer = (lecturerId: string) => {
    setFormData((prev) => ({
      ...prev,
      lecturerIds: prev.lecturerIds.includes(lecturerId)
        ? prev.lecturerIds.filter((id) => id !== lecturerId)
        : [...prev.lecturerIds, lecturerId],
    }));
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      code: '',
      name: '',
      sks: 3,
      lecturerIds: [],
      semester: 1,
      description: '',
    });
    setLecturerSearch('');
  };

  // Handle add course
  const handleAddCourse = async () => {
    if (!formData.code || !formData.name) {
      toast.error('Kode dan Nama mata kuliah wajib diisi');
      return;
    }

    setIsSaving(true);
    try {
      await createCourse({
        code: formData.code,
        name: formData.name,
        sks: formData.sks,
        lecturerIds: formData.lecturerIds as any,
        semester: formData.semester || undefined,
        description: formData.description || undefined,
      });

      toast.success('Mata kuliah berhasil ditambahkan');
      resetForm();
      setIsAddDialogOpen(false);
    } catch (error: any) {
      toast.error(error.message || 'Gagal menambahkan mata kuliah');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle edit course
  const handleEditCourse = async () => {
    if (!editingCourse) return;

    setIsSaving(true);
    try {
      await updateCourse({
        id: editingCourse._id as any,
        code: formData.code || undefined,
        name: formData.name || undefined,
        sks: formData.sks || undefined,
        lecturerIds: formData.lecturerIds as any,
        semester: formData.semester || undefined,
        description: formData.description || undefined,
      });

      toast.success('Mata kuliah berhasil diperbarui');
      setEditingCourse(null);
      resetForm();
      setIsEditDialogOpen(false);
    } catch (error: any) {
      toast.error(error.message || 'Gagal memperbarui mata kuliah');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle delete course
  const handleDeleteCourse = async (course: Course) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus "${course.name}"?`)) return;

    try {
      await deleteCourse({ id: course._id as any });
      toast.success('Mata kuliah berhasil dihapus');
    } catch (error: any) {
      toast.error(error.message || 'Gagal menghapus mata kuliah');
    }
  };

  // Open edit dialog
  const openEditDialog = (course: Course) => {
    setEditingCourse(course);
    setFormData({
      code: course.code,
      name: course.name,
      sks: course.sks,
      lecturerIds: course.lecturerIds || [],
      semester: course.semester || 1,
      description: course.description || '',
    });
    setIsEditDialogOpen(true);
  };

  // Handle seed courses
  const handleSeedCourses = async () => {
    setIsSeeding(true);
    try {
      const result = await seedCourses({});
      toast.success(result.message);
    } catch (error: any) {
      toast.error(error.message || 'Gagal menambahkan mata kuliah');
    } finally {
      setIsSeeding(false);
    }
  };

  // Generate CSV template for courses
  const generateCSVTemplate = () => {
    const headers = ['Kode', 'Nama', 'SKS', 'Semester'];
    const sampleData = [
      ['TI101', 'Metode Statistik', '3', '1'],
      ['TI102', 'Pengantar Teknik Industri', '2', '1'],
      ['TI201', 'Perencanaan dan Pengendalian Produksi', '3', '3'],
      ['TI202', 'Ergonomi', '3', '3'],
      ['TI301', 'Manajemen Mutu', '3', '5'],
      ['TI401', 'Desain Sistem Kerja', '3', '7'],
    ];
    const csvContent = [
      headers.join(','),
      ...sampleData.map((row) => row.map((cell) => `"${cell}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'template_mata_kuliah.csv';
    link.click();
  };

  // Handle CSV file upload
  const handleCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportResult(null);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header) => {
        const h = header.toLowerCase().trim();
        if (h.includes('kode') || h.includes('code') || h.includes('kodemk')) return 'kode';
        if (h.includes('nama') || h.includes('name') || h.includes('matkul')) return 'nama';
        if (h.includes('sks') || h.includes('credit')) return 'sks';
        if (h.includes('semester') || h.includes('sem')) return 'semester';
        return h;
      },
      complete: (results) => {
        const data = results.data as Record<string, string>[];
        const validated: ParsedCourseRow[] = [];

        data.forEach((row, index) => {
          const errors: string[] = [];
          const rowNumber = index + 2;

          // Validate Kode
          if (!row.kode?.trim()) {
            errors.push('Kode wajib diisi');
          }

          // Validate Nama
          if (!row.nama?.trim()) {
            errors.push('Nama wajib diisi');
          }

          // Validate SKS
          const sks = parseInt(row.sks);
          if (!row.sks || isNaN(sks)) {
            errors.push('SKS harus diisi dengan angka (2 atau 3)');
          } else if (sks !== 2 && sks !== 3) {
            errors.push('SKS harus 2 atau 3');
          }

          // Validate Semester (optional)
          let semester: number | null = null;
          if (row.semester?.trim()) {
            semester = parseInt(row.semester);
            if (isNaN(semester) || semester < 1 || semester > 8) {
              errors.push('Semester harus antara 1-8');
              semester = null;
            }
          }

          validated.push({
            _rowNumber: rowNumber,
            kode: row.kode?.trim() || '',
            nama: row.nama?.trim() || '',
            sks: sks || 0,
            semester,
            _isValid: errors.length === 0,
            _errors: errors,
          });
        });

        setParsedCourses(validated);
      },
      error: (error) => {
        toast.error(`Gagal membaca file CSV: ${error.message}`);
      },
    });

    // Reset input
    e.target.value = '';
  };

  // Handle bulk import
  const handleBulkImport = async () => {
    const validCourses = parsedCourses.filter((c) => c._isValid);

    if (validCourses.length === 0) {
      toast.error('Tidak ada data valid untuk diimpor');
      return;
    }

    setIsImporting(true);
    try {
      const coursesToImport = validCourses.map((c) => ({
        code: c.kode,
        name: c.nama,
        sks: c.sks,
        semester: c.semester || undefined,
      }));

      const result = await bulkImportCourses({ courses: coursesToImport });

      setImportResult({
        inserted: result.inserted,
        updated: result.updated,
        skipped: result.skipped,
        errors: result.errors,
        total: result.total,
        message: result.message,
      });

      if (result.inserted > 0) {
        toast.success(`${result.inserted} mata kuliah berhasil diimpor`);
      }

      if (result.skipped > 0) {
        toast.warning(`${result.skipped} data dilewati`);
      }

      setParsedCourses([]);
    } catch (error: any) {
      toast.error(error.message || 'Gagal mengimpor mata kuliah');
    } finally {
      setIsImporting(false);
    }
  };

  const validCourses = parsedCourses.filter((c) => c._isValid);
  const invalidCourses = parsedCourses.filter((c) => !c._isValid);

  const isLoading = courses === undefined || lecturers === undefined;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Master Mata Kuliah</h1>
          <p className="text-muted-foreground">
            Kelola daftar mata kuliah dan tim dosen pengampu
          </p>
        </div>
        <div className="flex gap-2">
          {courses && courses.length === 0 && (
            <Button onClick={handleSeedCourses} variant="outline" disabled={isSeeding}>
              {isSeeding ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-2" />
              )}
              Tambah Default
            </Button>
          )}
          <Button onClick={() => setIsImportDialogOpen(true)} variant="outline">
            <Upload className="h-4 w-4 mr-2" />
            Import CSV
          </Button>
          <Button onClick={() => setIsAddDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Tambah MK
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Cari kode atau nama mata kuliah..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Course List */}
      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="rounded-lg border p-4 animate-pulse">
              <div className="flex justify-between mb-2">
                <div className="h-5 w-32 bg-muted rounded" />
                <div className="h-6 w-16 bg-muted rounded" />
              </div>
              <div className="h-4 w-48 bg-muted rounded mb-3" />
              <div className="flex gap-1">
                <div className="h-5 w-20 bg-muted rounded" />
                <div className="h-5 w-24 bg-muted rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="rounded-lg border p-8 text-center bg-card">
          <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground mb-4">
            {searchQuery
              ? 'Tidak ada mata kuliah yang sesuai'
              : 'Belum ada mata kuliah. Tambahkan mata kuliah pertama.'}
          </p>
          {!searchQuery && (
            <Button onClick={() => setIsAddDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Tambah Mata Kuliah
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredCourses.map((course) => (
            <div
              key={course._id}
              className="rounded-lg border p-4 hover:shadow-sm transition-shadow"
            >
              <div className="flex justify-between items-start mb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm text-muted-foreground">
                      {course.code}
                    </span>
                    <Badge
                      variant="outline"
                      className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400"
                    >
                      {course.sks} SKS
                    </Badge>
                    {course.semester && (
                      <Badge variant="secondary" className="text-xs">
                        Sem {course.semester}
                      </Badge>
                    )}
                  </div>
                  <h3 className="font-semibold text-foreground mt-1">{course.name}</h3>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openEditDialog(course as Course)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDeleteCourse(course as Course)}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Team Dosen Pengampu */}
              <div className="mt-3">
                <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                  <Users className="h-3 w-3" />
                  Tim Dosen Pengampu:
                </p>
                <div className="flex flex-wrap gap-1">
                  {course.lecturers && course.lecturers.length > 0 ? (
                    course.lecturers.filter((l) => l !== null).map((lecturer) => (
                      <Badge
                        key={lecturer._id}
                        variant="secondary"
                        className="text-xs bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400"
                      >
                        {lecturer.name}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground italic">
                      Belum ada dosen pengampu
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Dialog */}
      {(isAddDialogOpen || isEditDialogOpen) && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card rounded-lg p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-foreground">
                {isEditDialogOpen ? 'Edit Mata Kuliah' : 'Tambah Mata Kuliah Baru'}
              </h2>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setIsAddDialogOpen(false);
                  setIsEditDialogOpen(false);
                  resetForm();
                  setEditingCourse(null);
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="code">Kode MK</Label>
                  <Input
                    id="code"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    placeholder="e.g., TI101"
                  />
                </div>
                <div>
                  <Label htmlFor="sks">SKS</Label>
                  <select
                    id="sks"
                    value={formData.sks}
                    onChange={(e) => setFormData({ ...formData, sks: Number(e.target.value) })}
                    className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value={2}>2 SKS</option>
                    <option value={3}>3 SKS</option>
                  </select>
                </div>
              </div>

              <div>
                <Label htmlFor="name">Nama Mata Kuliah</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Metode Statistik"
                />
              </div>

              <div>
                <Label htmlFor="semester">Semester (Opsional)</Label>
                <select
                  id="semester"
                  value={formData.semester}
                  onChange={(e) => setFormData({ ...formData, semester: Number(e.target.value) })}
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value={0}>Pilih Semester</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </select>
              </div>

              {/* Multi-select Dosen Pengampu */}
              <div>
                <Label>Tim Dosen Pengampu</Label>
                <Input
                  placeholder="Cari dosen..."
                  value={lecturerSearch}
                  onChange={(e) => setLecturerSearch(e.target.value)}
                  className="mb-2"
                />
                <div className="max-h-48 overflow-y-auto border rounded-lg">
                  {filteredLecturers.length === 0 ? (
                    <p className="p-3 text-sm text-muted-foreground text-center">
                      Tidak ada dosen
                    </p>
                  ) : (
                    <div className="divide-y">
                      {filteredLecturers.map((lecturer) => {
                        const isSelected = formData.lecturerIds.includes(lecturer._id);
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
                {formData.lecturerIds.length > 0 && (
                  <p className="text-xs text-muted-foreground mt-2">
                    {formData.lecturerIds.length} dosen dipilih
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="description">Deskripsi (Opsional)</Label>
                <Input
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Deskripsi singkat mata kuliah"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <Button
                variant="outline"
                onClick={() => {
                  setIsAddDialogOpen(false);
                  setIsEditDialogOpen(false);
                  resetForm();
                  setEditingCourse(null);
                }}
                disabled={isSaving}
              >
                Batal
              </Button>
              <Button
                onClick={isEditDialogOpen ? handleEditCourse : handleAddCourse}
                disabled={isSaving}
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
                    Simpan
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Dialog */}
      <AnimatePresence>
        {isImportDialogOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={() => {
              setIsImportDialogOpen(false);
              setParsedCourses([]);
              setImportResult(null);
            }}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card rounded-xl p-6 w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-foreground">Import Mata Kuliah dari CSV</h2>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setIsImportDialogOpen(false);
                    setParsedCourses([]);
                    setImportResult(null);
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {/* Instructions */}
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30 p-4 mb-4">
                <div className="flex items-start gap-3">
                  <Info className="h-5 w-5 text-emerald-600 dark:text-emerald-400 mt-0.5 flex-shrink-0" />
                  <div className="space-y-2 text-sm">
                    <p className="font-medium text-emerald-800 dark:text-emerald-300">
                      Format CSV
                    </p>
                    <div className="bg-background rounded p-3 font-mono text-xs overflow-x-auto border">
                      <p className="text-muted-foreground">Kode, Nama, SKS, Semester</p>
                      <p className="text-muted-foreground">"TI101", "Metode Statistik", "3", "1"</p>
                      <p className="text-muted-foreground">"TI201", "Ergonomi", "3", "3"</p>
                    </div>
                    <ul className="text-xs text-emerald-700 dark:text-emerald-400 space-y-1">
                      <li><strong>Kode:</strong> Kode mata kuliah (wajib)</li>
                      <li><strong>Nama:</strong> Nama lengkap mata kuliah (wajib)</li>
                      <li><strong>SKS:</strong> 2 atau 3 (wajib)</li>
                      <li><strong>Semester:</strong> 1-8 (opsional)</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Upload Area */}
              {parsedCourses.length === 0 && !importResult && (
                <div className="border-2 border-dashed rounded-lg p-8 text-center">
                  <Upload className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="font-medium text-foreground mb-2">
                    Seret file CSV ke sini atau klik untuk memilih
                  </p>

                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleCSVUpload}
                    className="hidden"
                    id="course-csv-upload"
                    disabled={isImporting}
                  />

                  <div className="flex items-center justify-center gap-4 mt-4">
                    <Button variant="outline" onClick={generateCSVTemplate}>
                      <Download className="h-4 w-4 mr-2" />
                      Unduh Template CSV
                    </Button>
                    <label htmlFor="course-csv-upload">
                      <Button className="cursor-pointer bg-emerald-600 hover:bg-emerald-700" asChild>
                        <span className="pointer-events-none">
                          <FileText className="h-4 w-4 mr-2" />
                          Pilih File CSV
                        </span>
                      </Button>
                    </label>
                  </div>
                </div>
              )}

              {/* Preview Table */}
              {parsedCourses.length > 0 && !importResult && (
                <div className="space-y-4">
                  <div className="flex items-center gap-4 p-3 rounded-lg bg-muted/50">
                    <div className="flex items-center gap-2">
                      <Check className="h-5 w-5 text-emerald-500" />
                      <span className="font-medium">{validCourses.length} valid</span>
                    </div>
                    {invalidCourses.length > 0 && (
                      <div className="flex items-center gap-2">
                        <AlertCircle className="h-5 w-5 text-amber-500" />
                        <span className="font-medium">{invalidCourses.length} invalid</span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg border overflow-hidden">
                    <div className="overflow-x-auto max-h-64">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50 sticky top-0">
                          <tr>
                            <th className="px-3 py-2 text-left">#</th>
                            <th className="px-3 py-2 text-left">Kode</th>
                            <th className="px-3 py-2 text-left">Nama</th>
                            <th className="px-3 py-2 text-left">SKS</th>
                            <th className="px-3 py-2 text-left">Sem</th>
                            <th className="px-3 py-2 text-left">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {parsedCourses.map((course) => (
                            <tr
                              key={course._rowNumber}
                              className={cn(
                                'border-t',
                                course._isValid ? 'bg-background' : 'bg-red-50 dark:bg-red-900/10'
                              )}
                            >
                              <td className="px-3 py-2 text-muted-foreground">{course._rowNumber}</td>
                              <td className="px-3 py-2 font-mono">{course.kode}</td>
                              <td className="px-3 py-2">{course.nama}</td>
                              <td className="px-3 py-2">{course.sks}</td>
                              <td className="px-3 py-2">{course.semester || '-'}</td>
                              <td className="px-3 py-2">
                                {course._isValid ? (
                                  <Badge className="bg-emerald-100 text-emerald-800">Valid</Badge>
                                ) : (
                                  <Badge variant="destructive" className="text-xs">
                                    {course._errors[0]}
                                  </Badge>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="flex justify-end gap-3">
                    <Button
                      variant="outline"
                      onClick={() => setParsedCourses([])}
                      disabled={isImporting}
                    >
                      Batal
                    </Button>
                    <Button
                      onClick={handleBulkImport}
                      disabled={isImporting || validCourses.length === 0}
                      className="bg-emerald-600 hover:bg-emerald-700"
                    >
                      {isImporting ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Mengimpor...
                        </>
                      ) : (
                        `Import ${validCourses.length} Mata Kuliah`
                      )}
                    </Button>
                  </div>
                </div>
              )}

              {/* Import Result */}
              {importResult && (
                <div className="space-y-4">
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30 p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center">
                        <Check className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-foreground">Import Selesai!</h3>
                        <p className="text-sm text-muted-foreground">{importResult.message}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-background rounded p-3 text-center">
                        <p className="text-2xl font-bold text-emerald-600">{importResult.inserted}</p>
                        <p className="text-xs text-muted-foreground">Ditambahkan</p>
                      </div>
                      <div className="bg-background rounded p-3 text-center">
                        <p className="text-2xl font-bold text-amber-600">{importResult.skipped}</p>
                        <p className="text-xs text-muted-foreground">Dilewati</p>
                      </div>
                      <div className="bg-background rounded p-3 text-center">
                        <p className="text-2xl font-bold text-foreground">{importResult.total}</p>
                        <p className="text-xs text-muted-foreground">Total</p>
                      </div>
                    </div>

                    {importResult.errors && importResult.errors.length > 0 && (
                      <div className="mt-3 p-2 rounded bg-amber-100 dark:bg-amber-900/30 text-xs">
                        <p className="font-medium text-amber-800 dark:text-amber-300 mb-1">Catatan:</p>
                        <ul className="text-amber-700 dark:text-amber-400 space-y-0.5">
                          {importResult.errors.map((err, i) => (
                            <li key={i}>{err}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setImportResult(null);
                        setParsedCourses([]);
                      }}
                    >
                      Import Lagi
                    </Button>
                    <Button
                      onClick={() => {
                        setIsImportDialogOpen(false);
                        setImportResult(null);
                        setParsedCourses([]);
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700"
                    >
                      Selesai
                    </Button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
