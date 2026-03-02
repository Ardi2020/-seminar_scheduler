/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as courses from "../courses.js";
import type * as course_allocations from "../course_allocations.js";
import type * as expertise_categories from "../expertise_categories.js";
import type * as lecturers from "../lecturers.js";
import type * as notifications from "../notifications.js";
import type * as scheduling from "../scheduling.js";
import type * as seminar_requests from "../seminar_requests.js";
import type * as semesters from "../semesters.js";
import type * as staff from "../staff.js";
import type * as teaching_schedules from "../teaching_schedules.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  courses: typeof courses;
  course_allocations: typeof course_allocations;
  expertise_categories: typeof expertise_categories;
  lecturers: typeof lecturers;
  notifications: typeof notifications;
  scheduling: typeof scheduling;
  seminar_requests: typeof seminar_requests;
  semesters: typeof semesters;
  staff: typeof staff;
  teaching_schedules: typeof teaching_schedules;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
