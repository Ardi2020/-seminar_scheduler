'use client';

import * as React from 'react';
import { useQuery, useMutation } from 'convex/react';
import {
  Plus,
  Edit,
  Trash2,
  Calendar,
  Check,
  X,
  Loader2,
  Settings,
  Clock,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from 'convex/_generated/api';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/atoms/Input';
import { Label } from '@/components/atoms/Label';
import { Badge } from '@/components/atoms/Badge';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

interface Semester {
  _id: string;
  academicYear: string;
  type: 'ganjil' | 'genap';
  startDate: string;
  endDate: string;
  isActive: boolean;
  createdAt: number;
  updatedAt?: number;
}

export default function SemesterManagementPage() {
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = React.useState(false);
  const [editingSemester, setEditingSemester] = React.useState<Semester | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  // Form state
  const [formData, setFormData] = React.useState({
    academicYear: '',
    type: 'ganjil' as 'ganjil' | 'genap',
    startDate: '',
    endDate: '',
  });

  // Queries
  const semesters = useQuery(api.semesters.getAll);
  const activeSemester = useQuery(api.semesters.getActive);

  // Mutations
  const createSemester = useMutation(api.semesters.create);
  const updateDates = useMutation(api.semesters.updateDates);
  const setActiveSemester = useMutation(api.semesters.setActive);
  const deleteSemester = useMutation(api.semesters.remove);
  const seedSemesters = useMutation(api.semesters.seed);

  // Generate academic year options (current year +/- 2 years)
  const currentYear = new Date().getFullYear();
  const academicYearOptions = [];
  for (let i = -1; i <= 2; i++) {
    const year = currentYear + i;
    academicYearOptions.push(`${year}/${year + 1}`);
  }

  // Calculate dates based on type
  const calculateDates = (academicYear: string, type: 'ganjil' | 'genap') => {
    const [startYear] = academicYear.split('/');
    if (type === 'ganjil') {
      return {
        startDate: `${startYear}-08-15`,
        endDate: `${startYear}-12-31`,
      };
    } else {
      const endYear = parseInt(startYear) + 1;
      return {
        startDate: `${endYear}-02-15`,
        endDate: `${endYear}-06-30`,
      };
    }
  };

  // Handle form type change
  const handleTypeChange = (type: 'ganjil' | 'genap') => {
    if (formData.academicYear) {
      const dates = calculateDates(formData.academicYear, type);
      setFormData({ ...formData, type, ...dates });
    } else {
      setFormData({ ...formData, type });
    }
  };

  // Handle academic year change
  const handleYearChange = (year: string) => {
    const dates = calculateDates(year, formData.type);
    setFormData({ ...formData, academicYear: year, ...dates });
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      academicYear: '',
      type: 'ganjil',
      startDate: '',
      endDate: '',
    });
  };

  // Handle add semester
  const handleAddSemester = async () => {
    if (!formData.academicYear) {
      toast.error('Tahun akademik wajib dipilih');
      return;
    }

    setIsSaving(true);
    try {
      await createSemester({
        academicYear: formData.academicYear,
        type: formData.type,
      });

      toast.success('Semester berhasil ditambahkan');
      resetForm();
      setIsAddDialogOpen(false);
    } catch (error: any) {
      toast.error(error.message || 'Gagal menambahkan semester');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle edit semester dates
  const handleEditSemester = async () => {
    if (!editingSemester) return;

    setIsSaving(true);
    try {
      await updateDates({
        id: editingSemester._id as any,
        startDate: formData.startDate || undefined,
        endDate: formData.endDate || undefined,
      });

      toast.success('Tanggal semester berhasil diperbarui');
      setEditingSemester(null);
      resetForm();
      setIsEditDialogOpen(false);
    } catch (error: any) {
      toast.error(error.message || 'Gagal memperbarui semester');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle set active semester
  const handleSetActive = async (semester: Semester) => {
    try {
      await setActiveSemester({ id: semester._id as any });
      toast.success(`${semester.academicYear} ${semester.type} diatur sebagai semester aktif`);
    } catch (error: any) {
      toast.error(error.message || 'Gagal mengatur semester aktif');
    }
  };

  // Handle delete semester
  const handleDeleteSemester = async (semester: Semester) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus semester ${semester.academicYear} ${semester.type}?`)) return;

    try {
      await deleteSemester({ id: semester._id as any });
      toast.success('Semester berhasil dihapus');
    } catch (error: any) {
      toast.error(error.message || 'Gagal menghapus semester');
    }
  };

  // Open edit dialog
  const openEditDialog = (semester: Semester) => {
    setEditingSemester(semester);
    setFormData({
      academicYear: semester.academicYear,
      type: semester.type,
      startDate: semester.startDate,
      endDate: semester.endDate,
    });
    setIsEditDialogOpen(true);
  };

  // Handle seed semesters
  const handleSeedSemesters = async () => {
    setIsSaving(true);
    try {
      const result = await seedSemesters({});
      toast.success(result.message);
    } catch (error: any) {
      toast.error(error.message || 'Gagal membuat semester');
    } finally {
      setIsSaving(false);
    }
  };

  // Format date for display
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  const isLoading = semesters === undefined;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Pengaturan Semester</h1>
          <p className="text-muted-foreground">
            Kelola semester dan tahun akademik
          </p>
        </div>
        <div className="flex gap-2">
          {semesters && semesters.length === 0 && (
            <Button onClick={handleSeedSemesters} variant="outline" disabled={isSaving}>
              {isSaving ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 mr-2" />
              )}
              Buat Default
            </Button>
          )}
          <Button onClick={() => setIsAddDialogOpen(true)} className="bg-emerald-600 hover:bg-emerald-700">
            <Plus className="h-4 w-4 mr-2" />
            Tambah Semester
          </Button>
        </div>
      </div>

      {/* Active Semester Banner */}
      {activeSemester && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 p-4 text-white shadow-lg"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <Check className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-emerald-100">Semester Aktif</p>
              <p className="text-lg font-semibold">
                {activeSemester.academicYear} - {activeSemester.type === 'ganjil' ? 'Ganjil' : 'Genap'}
              </p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-xs text-emerald-100">Periode</p>
              <p className="text-sm font-medium">
                {formatDate(activeSemester.startDate)} - {formatDate(activeSemester.endDate)}
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Semester Rules Info */}
      <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-900/50 p-4">
        <div className="flex gap-3">
          <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-amber-800 dark:text-amber-300">Rentang Waktu Semester</p>
            <ul className="mt-1 text-sm text-amber-700 dark:text-amber-400 space-y-1">
              <li><strong>Ganjil:</strong> 15 Agustus - 31 Desember</li>
              <li><strong>Genap:</strong> 15 Februari - 30 Juni</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Semester List */}
      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="rounded-lg border p-4 animate-pulse">
              <div className="flex justify-between mb-2">
                <div className="h-5 w-32 bg-muted rounded" />
                <div className="h-6 w-20 bg-muted rounded" />
              </div>
              <div className="h-4 w-48 bg-muted rounded" />
            </div>
          ))}
        </div>
      ) : semesters && semesters.length > 0 ? (
        <div className="grid gap-4">
          {/* Group by academic year */}
          {Array.from(new Set(semesters.map((s) => s.academicYear)))
            .sort()
            .reverse()
            .map((year) => (
              <div key={year} className="space-y-3">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                  Tahun Akademik {year}
                </h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  {semesters
                    .filter((s) => s.academicYear === year)
                    .sort((a, b) => (a.type === 'ganjil' ? -1 : 1))
                    .map((semester) => (
                      <motion.div
                        key={semester._id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className={cn(
                          'rounded-xl border p-4 transition-all',
                          semester.isActive
                            ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/20'
                            : 'hover:shadow-md'
                        )}
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <Badge
                              variant={semester.type === 'ganjil' ? 'default' : 'secondary'}
                              className={cn(
                                semester.type === 'ganjil'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400'
                                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400'
                              )}
                            >
                              {semester.type === 'ganjil' ? 'Ganjil' : 'Genap'}
                            </Badge>
                            {semester.isActive && (
                              <Badge className="bg-emerald-500 text-white">Aktif</Badge>
                            )}
                          </div>
                          <div className="flex gap-1">
                            {!semester.isActive && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleSetActive(semester)}
                                className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                                title="Jadikan aktif"
                              >
                                <Check className="h-4 w-4" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditDialog(semester)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            {!semester.isActive && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteSemester(semester)}
                                className="text-destructive hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Clock className="h-4 w-4" />
                          <span>
                            {formatDate(semester.startDate)} - {formatDate(semester.endDate)}
                          </span>
                        </div>
                      </motion.div>
                    ))}
                </div>
              </div>
            ))}
        </div>
      ) : (
        <div className="rounded-lg border p-8 text-center bg-card">
          <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground mb-4">
            Belum ada semester. Tambahkan semester pertama.
          </p>
          <Button onClick={() => setIsAddDialogOpen(true)} className="bg-emerald-600 hover:bg-emerald-700">
            <Plus className="h-4 w-4 mr-2" />
            Tambah Semester
          </Button>
        </div>
      )}

      {/* Add Dialog */}
      <AnimatePresence>
        {isAddDialogOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={() => {
              setIsAddDialogOpen(false);
              resetForm();
            }}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card rounded-xl p-6 w-full max-w-md shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-foreground">Tambah Semester Baru</h2>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setIsAddDialogOpen(false);
                    resetForm();
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="space-y-4">
                <div>
                  <Label htmlFor="academicYear">Tahun Akademik</Label>
                  <select
                    id="academicYear"
                    value={formData.academicYear}
                    onChange={(e) => handleYearChange(e.target.value)}
                    className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Pilih Tahun Akademik</option>
                    {academicYearOptions.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label>Jenis Semester</Label>
                  <div className="grid grid-cols-2 gap-2 mt-1.5">
                    <button
                      type="button"
                      onClick={() => handleTypeChange('ganjil')}
                      className={cn(
                        'p-3 rounded-lg border text-center transition-all',
                        formData.type === 'ganjil'
                          ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400'
                          : 'border-input hover:bg-muted/50'
                      )}
                    >
                      <span className="block font-medium">Ganjil</span>
                      <span className="text-xs text-muted-foreground">Agt - Des</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTypeChange('genap')}
                      className={cn(
                        'p-3 rounded-lg border text-center transition-all',
                        formData.type === 'genap'
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                          : 'border-input hover:bg-muted/50'
                      )}
                    >
                      <span className="block font-medium">Genap</span>
                      <span className="text-xs text-muted-foreground">Feb - Jun</span>
                    </button>
                  </div>
                </div>

                {formData.startDate && formData.endDate && (
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-sm text-muted-foreground">Rentang Waktu:</p>
                    <p className="font-medium text-foreground">
                      {formatDate(formData.startDate)} - {formatDate(formData.endDate)}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsAddDialogOpen(false);
                    resetForm();
                  }}
                  disabled={isSaving}
                >
                  Batal
                </Button>
                <Button
                  onClick={handleAddSemester}
                  disabled={isSaving || !formData.academicYear}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4 mr-2" />
                      Tambah
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Dialog */}
      <AnimatePresence>
        {isEditDialogOpen && editingSemester && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={() => {
              setIsEditDialogOpen(false);
              setEditingSemester(null);
              resetForm();
            }}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card rounded-xl p-6 w-full max-w-md shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-foreground">Edit Tanggal Semester</h2>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setIsEditDialogOpen(false);
                    setEditingSemester(null);
                    resetForm();
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="mb-4 p-3 rounded-lg bg-muted/50">
                <p className="font-medium text-foreground">
                  {editingSemester.academicYear} - {editingSemester.type === 'ganjil' ? 'Ganjil' : 'Genap'}
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <Label htmlFor="startDate">Tanggal Mulai</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  />
                </div>

                <div>
                  <Label htmlFor="endDate">Tanggal Selesai</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsEditDialogOpen(false);
                    setEditingSemester(null);
                    resetForm();
                  }}
                  disabled={isSaving}
                >
                  Batal
                </Button>
                <Button
                  onClick={handleEditSemester}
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
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
