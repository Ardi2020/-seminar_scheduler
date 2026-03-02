import { query, mutation } from './_generated/server';
import { v } from 'convex/values';

// Helper function to calculate semester dates
function calculateSemesterDates(academicYear: string, type: 'ganjil' | 'genap'): { startDate: string; endDate: string } {
  // Academic year format: "2024/2025"
  const [startYear] = academicYear.split('/');

  if (type === 'ganjil') {
    // Ganjil (Odd): August 15 - December 31
    return {
      startDate: `${startYear}-08-15`,
      endDate: `${startYear}-12-31`,
    };
  } else {
    // Genap (Even): February 15 - June 30 (next year)
    const endYear = parseInt(startYear) + 1;
    return {
      startDate: `${endYear}-02-15`,
      endDate: `${endYear}-06-30`,
    };
  }
}

// Get all semesters
export const getAll = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query('semesters').order('desc').collect();
  },
});

// Get active semester
export const getActive = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query('semesters')
      .withIndex('by_active', (q) => q.eq('isActive', true))
      .first();
  },
});

// Get semester by ID
export const get = query({
  args: { id: v.id('semesters') },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

// Get semesters by academic year
export const getByAcademicYear = query({
  args: { academicYear: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('semesters')
      .withIndex('by_academic_year', (q) => q.eq('academicYear', args.academicYear))
      .collect();
  },
});

// Get all unique academic years
export const getAcademicYears = query({
  args: {},
  handler: async (ctx) => {
    const semesters = await ctx.db.query('semesters').collect();
    const years = new Set(semesters.map((s) => s.academicYear));
    return Array.from(years).sort().reverse();
  },
});

// Create a new semester
export const create = mutation({
  args: {
    academicYear: v.string(),
    type: v.union(v.literal('ganjil'), v.literal('genap')),
  },
  handler: async (ctx, args) => {
    // Validate academic year format
    const yearPattern = /^\d{4}\/\d{4}$/;
    if (!yearPattern.test(args.academicYear)) {
      throw new Error('Format tahun akademik harus "YYYY/YYYY" (contoh: 2024/2025)');
    }

    // Check if semester already exists
    const existing = await ctx.db
      .query('semesters')
      .withIndex('by_type_year', (q) =>
        q.eq('type', args.type).eq('academicYear', args.academicYear)
      )
      .first();

    if (existing) {
      throw new Error(`Semester ${args.type} untuk tahun akademik ${args.academicYear} sudah ada`);
    }

    const { startDate, endDate } = calculateSemesterDates(args.academicYear, args.type);
    const now = Date.now();

    const semesterId = await ctx.db.insert('semesters', {
      academicYear: args.academicYear,
      type: args.type,
      startDate,
      endDate,
      isActive: false,
      createdAt: now,
    });

    return semesterId;
  },
});

// Set active semester (deactivates all others)
export const setActive = mutation({
  args: { id: v.id('semesters') },
  handler: async (ctx, args) => {
    const semester = await ctx.db.get(args.id);
    if (!semester) {
      throw new Error('Semester tidak ditemukan');
    }

    // Deactivate all semesters
    const allSemesters = await ctx.db.query('semesters').collect();
    for (const s of allSemesters) {
      if (s.isActive) {
        await ctx.db.patch(s._id, { isActive: false, updatedAt: Date.now() });
      }
    }

    // Activate the selected semester
    await ctx.db.patch(args.id, { isActive: true, updatedAt: Date.now() });

    return args.id;
  },
});

// Update semester dates (custom dates if needed)
export const updateDates = mutation({
  args: {
    id: v.id('semesters'),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;
    const semester = await ctx.db.get(id);
    if (!semester) {
      throw new Error('Semester tidak ditemukan');
    }

    const updateData: Record<string, unknown> = {
      ...updates,
      updatedAt: Date.now(),
    };

    // Remove undefined values
    Object.keys(updateData).forEach(
      (key) => updateData[key] === undefined && delete updateData[key]
    );

    await ctx.db.patch(id, updateData);
    return id;
  },
});

// Delete semester (only if not active and no related data)
export const remove = mutation({
  args: { id: v.id('semesters') },
  handler: async (ctx, args) => {
    const semester = await ctx.db.get(args.id);
    if (!semester) {
      throw new Error('Semester tidak ditemukan');
    }

    if (semester.isActive) {
      throw new Error('Tidak dapat menghapus semester yang sedang aktif');
    }

    // Check for related course allocations
    const allocations = await ctx.db
      .query('course_allocations')
      .withIndex('by_semester', (q) => q.eq('semesterId', args.id))
      .collect();

    if (allocations.length > 0) {
      throw new Error('Tidak dapat menghapus semester yang memiliki alokasi mata kuliah');
    }

    // Check for related teaching schedules
    const schedules = await ctx.db
      .query('teaching_schedules')
      .withIndex('by_semester', (q) => q.eq('semesterId', args.id))
      .collect();

    if (schedules.length > 0) {
      throw new Error('Tidak dapat menghapus semester yang memiliki jadwal mengajar');
    }

    await ctx.db.delete(args.id);
    return args.id;
  },
});

// Validate if a date is within a semester's range
export const validateDateInRange = query({
  args: {
    semesterId: v.id('semesters'),
    date: v.string(), // ISO date string
  },
  handler: async (ctx, args) => {
    const semester = await ctx.db.get(args.semesterId);
    if (!semester) {
      return { valid: false, message: 'Semester tidak ditemukan' };
    }

    const checkDate = new Date(args.date);
    const startDate = new Date(semester.startDate);
    const endDate = new Date(semester.endDate);

    if (checkDate >= startDate && checkDate <= endDate) {
      return { valid: true, message: 'Tanggal valid' };
    }

    return {
      valid: false,
      message: `Tanggal harus dalam rentang ${semester.startDate} sampai ${semester.endDate}`,
    };
  },
});

// Get current semester based on today's date
export const getCurrentSemester = query({
  args: {},
  handler: async (ctx) => {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    const allSemesters = await ctx.db.query('semesters').collect();

    for (const semester of allSemesters) {
      if (todayStr >= semester.startDate && todayStr <= semester.endDate) {
        return semester;
      }
    }

    return null;
  },
});

// Seed initial semesters for current and next academic year
export const seed = mutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query('semesters').collect();
    if (existing.length > 0) {
      return { message: 'Semester sudah ada', count: existing.length };
    }

    const now = new Date();
    const currentYear = now.getFullYear();
    const month = now.getMonth() + 1; // 1-12

    let academicYears: string[] = [];

    // Determine which academic years to create
    if (month >= 8) {
      // August onwards: create current year's ganjil and next year's genap
      academicYears = [`${currentYear}/${currentYear + 1}`];
    } else if (month >= 2 && month <= 6) {
      // Feb-June: we're in genap semester
      academicYears = [`${currentYear - 1}/${currentYear}`];
    } else {
      // July-Jan (before Feb): create both
      academicYears = [`${currentYear - 1}/${currentYear}`, `${currentYear}/${currentYear + 1}`];
    }

    const now_ts = Date.now();
    let insertedCount = 0;

    for (const year of academicYears) {
      // Create Ganjil
      const ganjilDates = calculateSemesterDates(year, 'ganjil');
      await ctx.db.insert('semesters', {
        academicYear: year,
        type: 'ganjil',
        startDate: ganjilDates.startDate,
        endDate: ganjilDates.endDate,
        isActive: false,
        createdAt: now_ts,
      });
      insertedCount++;

      // Create Genap
      const genapDates = calculateSemesterDates(year, 'genap');
      await ctx.db.insert('semesters', {
        academicYear: year,
        type: 'genap',
        startDate: genapDates.startDate,
        endDate: genapDates.endDate,
        isActive: false,
        createdAt: now_ts,
      });
      insertedCount++;
    }

    return { message: 'Semester berhasil dibuat', count: insertedCount };
  },
});
