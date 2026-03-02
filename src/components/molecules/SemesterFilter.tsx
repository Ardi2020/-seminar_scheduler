'use client';

import * as React from 'react';
import { useQuery } from 'convex/react';
import { Calendar, ChevronDown, Check } from 'lucide-react';
import { api } from 'convex/_generated/api';
import { cn } from '@/lib/utils';

interface SemesterFilterProps {
  value: string | null;
  onChange: (semesterId: string | null) => void;
  className?: string;
  showAllOption?: boolean;
  allOptionLabel?: string;
}

export function SemesterFilter({
  value,
  onChange,
  className,
  showAllOption = true,
  allOptionLabel = 'Semua Semester',
}: SemesterFilterProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  const semesters = useQuery(api.semesters.getAll);
  const activeSemester = useQuery(api.semesters.getActive);

  // Close dropdown when clicking outside
  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Group semesters by academic year
  const groupedSemesters = React.useMemo(() => {
    if (!semesters) return {};

    const grouped: Record<string, typeof semesters> = {};
    for (const semester of semesters) {
      if (!grouped[semester.academicYear]) {
        grouped[semester.academicYear] = [];
      }
      grouped[semester.academicYear].push(semester);
    }

    // Sort semesters within each year (ganjil first, then genap)
    for (const year of Object.keys(grouped)) {
      grouped[year].sort((a, b) => {
        if (a.type === 'ganjil' && b.type === 'genap') return -1;
        if (a.type === 'genap' && b.type === 'ganjil') return 1;
        return 0;
      });
    }

    return grouped;
  }, [semesters]);

  // Get sorted years
  const sortedYears = React.useMemo(() => {
    return Object.keys(groupedSemesters).sort().reverse();
  }, [groupedSemesters]);

  // Get selected semester label
  const selectedLabel = React.useMemo(() => {
    if (!value || !semesters) return allOptionLabel;

    const semester = semesters.find((s) => s._id === value);
    if (!semester) return allOptionLabel;

    return `${semester.academicYear} - ${semester.type === 'ganjil' ? 'Ganjil' : 'Genap'}`;
  }, [value, semesters, allOptionLabel]);

  if (semesters === undefined) {
    return (
      <div className={cn('relative', className)}>
        <div className="h-10 w-48 rounded-lg border border-input bg-background animate-pulse" />
      </div>
    );
  }

  return (
    <div ref={dropdownRef} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex items-center gap-2 h-10 px-3 rounded-lg border border-input bg-background text-sm',
          'hover:bg-muted/50 transition-colors',
          isOpen && 'ring-2 ring-ring ring-offset-2'
        )}
      >
        <Calendar className="h-4 w-4 text-muted-foreground" />
        <span className="flex-1 text-left truncate">{selectedLabel}</span>
        <ChevronDown
          className={cn(
            'h-4 w-4 text-muted-foreground transition-transform',
            isOpen && 'rotate-180'
          )}
        />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-1 w-64 rounded-lg border bg-popover shadow-lg z-50 py-1 max-h-80 overflow-y-auto">
          {showAllOption && (
            <button
              type="button"
              onClick={() => {
                onChange(null);
                setIsOpen(false);
              }}
              className={cn(
                'w-full px-3 py-2 text-left text-sm hover:bg-muted/50 flex items-center justify-between',
                !value && 'bg-emerald-50 dark:bg-emerald-950/30'
              )}
            >
              <span>{allOptionLabel}</span>
              {!value && <Check className="h-4 w-4 text-emerald-600" />}
            </button>
          )}

          {activeSemester && (
            <div className="border-t border-b py-1 my-1 bg-muted/30">
              <button
                type="button"
                onClick={() => {
                  onChange(activeSemester._id);
                  setIsOpen(false);
                }}
                className={cn(
                  'w-full px-3 py-2 text-left text-sm hover:bg-muted/50 flex items-center justify-between',
                  value === activeSemester._id && 'bg-emerald-50 dark:bg-emerald-950/30'
                )}
              >
                <div>
                  <span className="font-medium">
                    {activeSemester.academicYear} - {activeSemester.type === 'ganjil' ? 'Ganjil' : 'Genap'}
                  </span>
                  <span className="ml-2 text-xs text-emerald-600 font-medium">(Aktif)</span>
                </div>
                {value === activeSemester._id && <Check className="h-4 w-4 text-emerald-600" />}
              </button>
            </div>
          )}

          {sortedYears.map((year) => (
            <div key={year}>
              <p className="px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {year}
              </p>
              {groupedSemesters[year]
                .filter((s) => s._id !== activeSemester?._id)
                .map((semester) => (
                  <button
                    key={semester._id}
                    type="button"
                    onClick={() => {
                      onChange(semester._id);
                      setIsOpen(false);
                    }}
                    className={cn(
                      'w-full px-3 py-2 text-left text-sm hover:bg-muted/50 flex items-center justify-between',
                      value === semester._id && 'bg-emerald-50 dark:bg-emerald-950/30'
                    )}
                  >
                    <span>
                      {semester.type === 'ganjil' ? 'Ganjil' : 'Genap'}
                    </span>
                    {value === semester._id && <Check className="h-4 w-4 text-emerald-600" />}
                  </button>
                ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
