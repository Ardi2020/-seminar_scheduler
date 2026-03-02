import { query, mutation } from './_generated/server';
import { v } from 'convex/values';

// Get all allocations
export const getAll = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query('course_allocations').order('asc').collect();
  },
});

// Get allocations by semester
export const getBySemester = query({
  args: { semesterId: v.id('semesters') },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('course_allocations')
      .withIndex('by_semester', (q) => q.eq('semesterId', args.semesterId))
      .collect();
  },
});

// Get allocations by course
export const getByCourse = query({
  args: { courseId: v.id('courses') },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('course_allocations')
      .withIndex('by_course', (q) => q.eq('courseId', args.courseId))
      .collect();
  },
});

// Get allocation by semester and course
export const getBySemesterAndCourse = query({
  args: {
    semesterId: v.id('semesters'),
    courseId: v.id('courses'),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('course_allocations')
      .withIndex('by_semester_course', (q) =>
        q.eq('semesterId', args.semesterId).eq('courseId', args.courseId)
      )
      .first();
  },
});

// Get all allocations with course and lecturer details
export const getAllWithDetails = query({
  args: {},
  handler: async (ctx) => {
    const allocations = await ctx.db.query('course_allocations').order('asc').collect();

    const allocationsWithDetails = await Promise.all(
      allocations.map(async (allocation) => {
        const course = await ctx.db.get(allocation.courseId);
        const semester = await ctx.db.get(allocation.semesterId);
        const lecturers = await Promise.all(
          allocation.lecturerIds.map((id) => ctx.db.get(id))
        );

        return {
          ...allocation,
          course,
          semester,
          lecturers: lecturers.filter(Boolean),
        };
      })
    );

    return allocationsWithDetails;
  },
});

// Get allocations by semester with course and lecturer details
export const getBySemesterWithDetails = query({
  args: { semesterId: v.id('semesters') },
  handler: async (ctx, args) => {
    const allocations = await ctx.db
      .query('course_allocations')
      .withIndex('by_semester', (q) => q.eq('semesterId', args.semesterId))
      .collect();

    const allocationsWithDetails = await Promise.all(
      allocations.map(async (allocation) => {
        const course = await ctx.db.get(allocation.courseId);
        const lecturers = await Promise.all(
          allocation.lecturerIds.map((id) => ctx.db.get(id))
        );

        return {
          ...allocation,
          course,
          lecturers: lecturers.filter(Boolean),
        };
      })
    );

    return allocationsWithDetails;
  },
});

// Create or update allocation (upsert)
export const upsert = mutation({
  args: {
    semesterId: v.id('semesters'),
    courseId: v.id('courses'),
    lecturerIds: v.array(v.id('lecturers')),
  },
  handler: async (ctx, args) => {
    // Verify semester exists
    const semester = await ctx.db.get(args.semesterId);
    if (!semester) {
      throw new Error('Semester tidak ditemukan');
    }

    // Verify course exists
    const course = await ctx.db.get(args.courseId);
    if (!course) {
      throw new Error('Mata kuliah tidak ditemukan');
    }

    // Verify all lecturers exist
    for (const lecturerId of args.lecturerIds) {
      const lecturer = await ctx.db.get(lecturerId);
      if (!lecturer) {
        throw new Error(`Dosen dengan ID ${lecturerId} tidak ditemukan`);
      }
    }

    // Check if allocation already exists
    const existing = await ctx.db
      .query('course_allocations')
      .withIndex('by_semester_course', (q) =>
        q.eq('semesterId', args.semesterId).eq('courseId', args.courseId)
      )
      .first();

    const now = Date.now();

    if (existing) {
      // Update existing allocation
      await ctx.db.patch(existing._id, {
        lecturerIds: args.lecturerIds,
        updatedAt: now,
      });
      return existing._id;
    } else {
      // Create new allocation
      const allocationId = await ctx.db.insert('course_allocations', {
        semesterId: args.semesterId,
        courseId: args.courseId,
        lecturerIds: args.lecturerIds,
        createdAt: now,
      });
      return allocationId;
    }
  },
});

// Remove allocation
export const remove = mutation({
  args: { id: v.id('course_allocations') },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (!existing) {
      throw new Error('Alokasi tidak ditemukan');
    }

    // Check if there are teaching schedules using this allocation
    const schedules = await ctx.db
      .query('teaching_schedules')
      .withIndex('by_semester', (q) => q.eq('semesterId', existing.semesterId))
      .collect();

    const relatedSchedules = schedules.filter((s) => s.courseId === existing.courseId);

    if (relatedSchedules.length > 0) {
      throw new Error(
        'Tidak dapat menghapus alokasi yang memiliki jadwal mengajar terkait'
      );
    }

    await ctx.db.delete(args.id);
    return args.id;
  },
});

// Bulk upsert allocations for a semester
export const bulkUpsert = mutation({
  args: {
    semesterId: v.id('semesters'),
    allocations: v.array(
      v.object({
        courseId: v.id('courses'),
        lecturerIds: v.array(v.id('lecturers')),
      })
    ),
  },
  handler: async (ctx, args) => {
    // Verify semester exists
    const semester = await ctx.db.get(args.semesterId);
    if (!semester) {
      throw new Error('Semester tidak ditemukan');
    }

    const now = Date.now();
    let created = 0;
    let updated = 0;

    for (const allocation of args.allocations) {
      // Verify course exists
      const course = await ctx.db.get(allocation.courseId);
      if (!course) continue;

      // Check if allocation already exists
      const existing = await ctx.db
        .query('course_allocations')
        .withIndex('by_semester_course', (q) =>
          q.eq('semesterId', args.semesterId).eq('courseId', allocation.courseId)
        )
        .first();

      if (existing) {
        await ctx.db.patch(existing._id, {
          lecturerIds: allocation.lecturerIds,
          updatedAt: now,
        });
        updated++;
      } else {
        await ctx.db.insert('course_allocations', {
          semesterId: args.semesterId,
          courseId: allocation.courseId,
          lecturerIds: allocation.lecturerIds,
          createdAt: now,
        });
        created++;
      }
    }

    return { created, updated, total: created + updated };
  },
});

// Remove all allocations for a semester
export const removeAllBySemester = mutation({
  args: { semesterId: v.id('semesters') },
  handler: async (ctx, args) => {
    const allocations = await ctx.db
      .query('course_allocations')
      .withIndex('by_semester', (q) => q.eq('semesterId', args.semesterId))
      .collect();

    for (const allocation of allocations) {
      await ctx.db.delete(allocation._id);
    }

    return allocations.length;
  },
});

// Get allocation statistics for a semester
export const getStats = query({
  args: { semesterId: v.id('semesters') },
  handler: async (ctx, args) => {
    const allocations = await ctx.db
      .query('course_allocations')
      .withIndex('by_semester', (q) => q.eq('semesterId', args.semesterId))
      .collect();

    const allCourses = await ctx.db.query('courses').collect();
    const allLecturers = await ctx.db.query('lecturers').collect();

    // Count courses with and without allocations
    const allocatedCourseIds = new Set(allocations.map((a) => a.courseId));
    const coursesWithAllocation = allCourses.filter((c) => allocatedCourseIds.has(c._id));
    const coursesWithoutAllocation = allCourses.filter((c) => !allocatedCourseIds.has(c._id));

    // Count lecturer assignments
    const lecturerAssignmentCount: Record<string, number> = {};
    for (const allocation of allocations) {
      for (const lecturerId of allocation.lecturerIds) {
        const id = lecturerId as any as string;
        lecturerAssignmentCount[id] = (lecturerAssignmentCount[id] || 0) + 1;
      }
    }

    // Find lecturers without assignments
    const lecturersWithAssignments = new Set(Object.keys(lecturerAssignmentCount));
    const lecturersWithoutAssignments = allLecturers.filter(
      (l) => !lecturersWithAssignments.has(l._id)
    );

    return {
      totalCourses: allCourses.length,
      allocatedCourses: coursesWithAllocation.length,
      unallocatedCourses: coursesWithoutAllocation.length,
      totalLecturers: allLecturers.length,
      lecturersWithAssignments: lecturersWithAssignments.size,
      lecturersWithoutAssignments: lecturersWithoutAssignments.length,
      lecturerAssignmentCount,
    };
  },
});
