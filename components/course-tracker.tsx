"use client"

import React from "react"

import { useState, useEffect, useMemo, useRef, useCallback } from "react"
import { createPortal } from "react-dom"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card"
import {
  CheckCircle,
  Clock,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Search,
  X,
  Moon,
  Sun,
  ArrowLeft,
  ArrowUp,
  ArrowRight,
  Calendar,
  ChartColumnIncreasing,
  Download,
  Upload,
  Save,
  Eye,
  PanelsTopLeft,
  TableProperties,
  GraduationCap,
  MoreHorizontal,
  RefreshCw,
  Plus,
  Compass,
  Shield,
  Sparkles,
  Crown,
  Menu,
  History,
  Undo,
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Progress } from "@/components/ui/progress"
import { CircularProgress } from "@/components/ui/circular-progress"
import { cn } from "@/lib/utils"
import { Switch } from "@/components/ui/switch"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"
import { useTheme } from "@/components/theme-provider"
import Link from "next/link"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  saveCourseStatuses,
  loadCourseStatuses,
  saveTrackerPreferences,
  loadTrackerPreferences,
  TRACKER_PREFERENCES_KEY,
} from "@/lib/course-storage"
import {
  initialCourses,
  registerExternalCourses,
  registerCourseCodeAliases,
  getAliasesForCanonical,
  resolveCanonicalCourseCode,
} from "@/lib/course-data"
import { parseCurriculumHtml } from "@/lib/curriculum-import"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandGroup, CommandItem, CommandList } from "@/components/ui/command"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import NonCpeNotice, { OPEN_CURRICULUM_IMPORT_EVENT } from "@/components/non-cpe-notice"
import FeedbackDialog from "@/components/feedback-dialog"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { COMPARENG_EXTENSION_IDS } from "@/lib/extension-ids"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { orderedPatchNotes } from "@/lib/patch-notes"
import { trackAnalyticsEvent } from "@/lib/analytics-client"

const APP_VERSION = orderedPatchNotes[0]?.version ?? "Dev"
const GAMIFICATION_STORAGE_KEY = "courseTracker.gamification.v1"
const PROFILE_STORAGE_KEY = "courseTracker.profile.v1"
const STATUS_NOTE_DISMISSED_STORAGE_KEY = "courseTracker.statusNoteDismissed"
const GRADE_IMPORT_HISTORY_STORAGE_KEY = "courseTracker.gradeImportHistory.v1"
const ONBOARDING_GRADE_IMPORT_HANDOFF_KEY = "compareng.onboarding.gradeImportHandoff.v1"
const TERM_BADGE_XP_BY_YEAR: Record<number, number> = {
  1: 600,
  2: 900,
  3: 1200,
  4: 1700,
}

const YEAR_BADGE_XP_BY_YEAR: Record<number, number> = {
  1: 1800,
  2: 2000,
  3: 2300,
  4: 3200,
}
const LEVEL_THRESHOLDS = [0, 1000, 2500, 5000, 8000, 11000]
const LEVEL_STEP = 2500
const DEFAULT_PROFILE_CARD_COLOR = "linear-gradient(135deg, #0f172a 0%, #312e81 50%, #7c3aed 100%)"

interface RankTier {
  name: string
  range: [number, number]
  gradient: string
  accent: string
  text: string
}

const RANK_TIERS: RankTier[] = [
  {
    name: "Pathfinder",
    range: [1, 2],
    gradient: "linear-gradient(135deg, #0f172a 0%, #0ea5e9 50%, #22c55e 100%)",
    accent: "#22c55e",
    text: "#e0f2fe",
  },
  {
    name: "Vanguard",
    range: [3, 4],
    gradient: "linear-gradient(135deg, #1e1b4b 0%, #6366f1 45%, #c084fc 100%)",
    accent: "#a78bfa",
    text: "#ede9fe",
  },
  {
    name: "Luminary",
    range: [5, 6],
    gradient: "linear-gradient(135deg, #451a03 0%, #f59e0b 40%, #f97316 100%)",
    accent: "#fbbf24",
    text: "#fff7ed",
  },
  {
    name: "Legend",
    range: [7, Number.POSITIVE_INFINITY],
    gradient: "linear-gradient(135deg, #2d1b69 0%, #fb7185 40%, #facc15 100%)",
    accent: "#fcd34d",
    text: "#fff7ed",
  },
]

const getRankTier = (level: number): RankTier => {
  const match = RANK_TIERS.find((tier) => level >= tier.range[0] && level <= tier.range[1])
  return match ?? RANK_TIERS[RANK_TIERS.length - 1]
}

const renderRankIcon = (tier: RankTier | null, className = "h-7 w-7") => {
  const color = "#f6d47a"
  switch (tier?.name) {
    case "Pathfinder":
      return <Compass className={className} stroke={color} />
    case "Vanguard":
      return <Shield className={className} stroke={color} />
    case "Luminary":
      return <Sparkles className={className} stroke={color} />
    case "Legend":
      return <Crown className={className} stroke={color} />
    default:
      return <Sparkles className={className} stroke={color} />
  }
}

const fireConfetti = async (preset: "term" | "year") => {
  if (typeof window === "undefined") return
  const mod = await import("canvas-confetti")
  const confetti = mod.default

  if (preset === "year") {
    confetti({
      particleCount: 220,
      spread: 80,
      startVelocity: 55,
      decay: 0.92,
      scalar: 1.05,
      disableForReducedMotion: true,
      zIndex: 999999,
      origin: { y: 0.65 },
    })
    confetti({
      particleCount: 140,
      spread: 110,
      startVelocity: 40,
      decay: 0.94,
      scalar: 0.95,
      disableForReducedMotion: true,
      zIndex: 999999,
      origin: { x: 0.18, y: 0.65 },
    })
    confetti({
      particleCount: 140,
      spread: 110,
      startVelocity: 40,
      decay: 0.94,
      scalar: 0.95,
      disableForReducedMotion: true,
      zIndex: 999999,
      origin: { x: 0.82, y: 0.65 },
    })
    return
  }

  confetti({
    particleCount: 110,
    spread: 70,
    startVelocity: 42,
    decay: 0.93,
    scalar: 0.95,
    disableForReducedMotion: true,
    zIndex: 999999,
    origin: { y: 0.7 },
  })
}

const fireConfettiRain = async (durationMs = 5000) => {
  if (typeof window === "undefined") return
  const mod = await import("canvas-confetti")
  const confetti = mod.default

  const intervalMs = 90
  const endAt = Date.now() + durationMs
  const colors = ["#0f6fee", "#22c55e", "#f59e0b", "#ef4444", "#a855f7", "#06b6d4", "#f97316"]

  const intervalId = window.setInterval(() => {
    const timeLeft = endAt - Date.now()
    if (timeLeft <= 0) return

    const completion = Math.max(0, Math.min(1, timeLeft / durationMs))
    const particleCount = Math.max(36, Math.round(70 * completion))

    // Falling "rain" from random points across the top.
    confetti({
      particleCount,
      angle: 90,
      spread: 78,
      startVelocity: 18,
      decay: 0.92,
      gravity: 1.12,
      ticks: 320,
      scalar: 1.05,
      colors,
      shapes: ["square"],
      zIndex: 999999,
      disableForReducedMotion: true,
      origin: { x: Math.random(), y: -0.05 },
    })

    // Extra stream to make it feel "heavier".
    confetti({
      particleCount: Math.max(18, Math.round(particleCount * 0.55)),
      angle: 90,
      spread: 85,
      startVelocity: 16,
      decay: 0.93,
      gravity: 1.08,
      ticks: 300,
      scalar: 0.95,
      colors,
      shapes: ["square"],
      zIndex: 999999,
      disableForReducedMotion: true,
      origin: { x: Math.random(), y: -0.05 },
    })
  }, intervalMs)

  // Resolve only after the interval is stopped so callers can reliably track "active" state.
  await new Promise<void>((resolve) => {
    window.setTimeout(() => {
      window.clearInterval(intervalId)
      resolve()
    }, durationMs + intervalMs)
  })
}

// --- Types and Interfaces ---

// Course status types
type CourseStatus = "passed" | "active" | "pending"

type TermName = "Term 1" | "Term 2" | "Term 3"

interface LastTakenInfo {
  year: number
  term: TermName
}

interface GradeAttempt {
  id: string
  year: number
  term: TermName
  grade: string
  recordedAt: string
  sourceSchoolYear?: string
  sourcePortalTermLabel?: string
  sourceChronologicalIndex?: number
}

// Course interface
interface Course {
  id: string
  code: string
  name: string
  credits: number
  status: CourseStatus
  prerequisites: string[] // Array of course IDs
  description: string | null // Kept in interface, but not displayed in card
  year: number
  term: string // e.g., "Fall", "Spring", "Summer"
  lastTaken?: LastTakenInfo | null
  gradeAttempts?: GradeAttempt[]
}

interface TrackerActionChange {
  courseId: string
  fromStatus: CourseStatus
  toStatus: CourseStatus
}

interface TrackerActionHistoryEntry {
  id: string
  type: "status"
  description: string
  changes: TrackerActionChange[]
  timestamp: Date
}

// Group courses by year and term
interface CoursesByYearAndTerm {
  [year: number]: {
    [term: string]: Course[]
  }
}

// Type for the map storing dependent courses
type DependentCoursesMap = Map<string, Course[]>

// Progress stats interface
interface ProgressStats {
  total: number
  passed: number
  active: number
  pending: number
  percentage: number
}

// Academic year interface
interface AcademicYear {
  year: number
  term1: string
  term2: string
  term3: string
}

type BadgeKind = "term" | "year"

interface BadgeMeta {
  id: string
  kind: BadgeKind
  year: number
  term?: TermName
  label: string
  xp: number
}

interface LevelInfo {
  level: number
  current: number
  currentStart: number
  next: number
  progress: number
}

interface GamificationState {
  xp: number
  unlockedBadges: string[]
}

interface RewardOverlayState {
  open: boolean
  badges: BadgeMeta[]
  xpBefore: number
  xpAfter: number
  levelBefore: LevelInfo
  levelAfter: LevelInfo
  cascade: boolean
}

interface LevelStage {
  fromLevel: number
  toLevel: number
  xpStart: number
  xpEnd: number
  fromBounds: { start: number; end: number }
  toBounds: { start: number; end: number }
}

interface RewardStep {
  badge: BadgeMeta
  xpBefore: number
  xpAfter: number
  levelBefore: LevelInfo
  levelAfter: LevelInfo
}

interface NextCoursesConfirmState {
  passOnlyCourses: Course[]
  passOnlyMessage: string
  coursesWithNextActive: Course[]
  withNextActiveMessage: string
  nextCourses: Array<{ id: string; code: string; name: string }>
}

interface PendingActivationConfirmState {
  eligibleCourses: Array<{ id: string; code: string; name: string }>
  blockedVisibleCount: number
}

interface BulkPrereqConfirmState {
  title: string
  description: string
  applyLabel: string
  updatedCourses: Course[]
  successMessage: string
  passedCourses: Array<{ id: string; code: string; name: string }>
  nextCoursesConfirmState?: NextCoursesConfirmState
}

interface LevelStage {
  fromLevel: number
  toLevel: number
  xpStart: number
  xpEnd: number
  fromBounds: { start: number; end: number }
  toBounds: { start: number; end: number }
}

interface ProfileState {
  name: string
  program: string
  year: number
  expectedGraduation: string | null
  cardColor: string
}

interface ImportedGradeAttempt {
  courseCode: string
  finalGrade: string
  schoolYear: string
  portalTermLabel: string
  term: string
  chronologicalIndex: number
}

interface ImportedGradePayload {
  runId: string
  extractedAt: number
  attempts: ImportedGradeAttempt[]
  summary?: {
    processedTerms?: number
    stoppedAt?: string
    extractedCount?: number
  }
}

interface UnmatchedGradeGroup {
  sourceCode: string
  attempts: ImportedGradeAttempt[]
}

// --- Subcomponent Prop Types ---
interface FilterAndSearchControlsProps {
  searchTerm: string
  setSearchTerm: (v: string) => void
  filterStatus: CourseStatus | "all" | "future"
  setFilterStatus: (s: CourseStatus | "all" | "future") => void
  viewMode: "card" | "table"
  setViewMode: (v: "card" | "table") => void
  courses: Course[]
  onSearchSelect: (term: string, selectedCourseId?: string) => void
  getDisplayCode: (code: string) => string
  pendingEligibleVisibleCount: number
  activeVisibleCount: number
  futureVisibleCount: number
  futureCount: number
  onMarkEligiblePendingAsActive: () => void
  onMarkAllActiveAsPassed: () => void
  onMarkAllFutureAsActive: () => void
  onSaveGradesAsPdf: () => void
  courseYearFilter: number | "all"
  onCourseYearFilterChange: (value: number | "all") => void
  courseTermFilter: TermName | "all"
  onCourseTermFilterChange: (term: TermName | "all") => void
  yearLevelOptions: number[]
}

interface CourseAliasControlsProps {
  courses: Course[]
  onAddAliases: (aliases: Record<string, string>) => void
  courseCodeAliases: Record<string, string | { canonical: string; displayAlias?: boolean }>
  onRemoveAlias: (legacyCode: string) => void
  onToggleAliasDisplay: (legacyCode: string, displayAlias: boolean) => void
}

interface OverallProgressProps {
  overallProgress: ProgressStats
  program: string
  progressByYear: { [key: number]: ProgressStats }
  progressByTerm: { [key: number]: { [term: string]: ProgressStats } }
  courses: Course[]
  isFloating: boolean
}

interface SaveLoadControlsProps {
  saveProgress: () => void
  downloadProgress: () => void
  saveMessage: string | null
  triggerUploadDialog: () => void
  triggerCurriculumDialog: () => void
  setCourses: React.Dispatch<React.SetStateAction<Course[]>>
  setSaveMessage: (m: string | null) => void
  onImportSuccessPrompt: (details: { title: string; description: string }) => void
}

interface AcademicTimelineProps {
  startYear: number
  handleStartYearChange: (v: string | React.ChangeEvent<HTMLInputElement>) => void
  expectedGraduation: string
  currentYearLevel: number
  onCurrentYearLevelChange: (value: number) => void
  currentTerm: TermName
  onCurrentTermChange: (term: TermName) => void
  yearLevelOptions: number[] | null
  activeCourseCount: number
  onMarkActiveCourse: () => void
}

interface YearTermOption {
  year: number
  term: TermName
}

interface GradeModalFormState {
  year: number | null
  term: TermName | null
  grade: string
}

interface TranscriptEntry {
  id: string
  courseId: string
  courseCode: string
  courseName: string
  units: number
  curriculumYear: number
  curriculumTerm: TermName
  year: number
  term: TermName
  grade: string
  recordedAt: string
  sourceSchoolYear?: string
  sourcePortalTermLabel?: string
  sourceChronologicalIndex?: number
}

type TranscriptExportMode = "chronological" | "latestByCurriculum"

const TRANSCRIPT_EXPORT_MODE_LABELS: Record<TranscriptExportMode, string> = {
  chronological: "Current format (all attempts)",
  latestByCurriculum: "Latest grades only, grouped by curriculum",
}

interface PlannerSavedPlanSemester {
  year: number
  term: string
  courseIds: string[]
}

interface PlannerSavedPlanSnapshot {
  version: 1
  startYear: number
  semesters: PlannerSavedPlanSemester[]
  savedAt: number
}

interface PrereqCascadeNode {
  course: Course
  requiredStatus: CourseStatus
  willChange: boolean
  nextStatus: CourseStatus | null
  children: PrereqCascadeNode[]
}

interface PrerequisiteDialogState {
  course: Course
  targetStatus: CourseStatus
  cascadeTree: PrereqCascadeNode[]
  overrides: Record<string, CourseStatus>
  stats: { total: number; toUpdate: number }
  dependentRollbacks: Record<string, CourseStatus>
}

interface DependentRollbackPreview {
  course: Course
  nextStatus: CourseStatus
}

interface DependentRollbackDialogState {
  course: Course
  targetStatus: CourseStatus
  overrides: Record<string, CourseStatus>
  affectedCourses: DependentRollbackPreview[]
}

interface PendingPassDowngrade {
  courseId: string
  targetAttempt: { year: number; term: TermName; grade: string }
  downgradeAttempts: GradeAttempt[]
  futureRemovals: GradeAttempt[]
  updateLastTaken: boolean
  source: "table" | "modal"
}

interface TrackerPreferences {
  startYear: number
  currentYearLevel: number
  currentTerm: TermName
}

const PASSING_GRADE_VALUES: ReadonlyArray<string> = [
  "1.0",
  "1.5",
  "2.0",
  "2.5",
  "3.0",
  "3.5",
  "4.0",
  "8.0",
]

const FAIL_GRADE_VALUES: ReadonlyArray<string> = ["0.0", "0.5", "7.0", "9.0"]
const ACCEPTABLE_GRADE_VALUES: ReadonlyArray<string> = [...FAIL_GRADE_VALUES, ...PASSING_GRADE_VALUES]
const DOWNGRADE_FAIL_GRADE = "0.5"

const PREREQ_TARGET_STATUS: Record<CourseStatus, CourseStatus | null> = {
  passed: "passed",
  active: "passed",
  pending: null,
}

const shouldUpgradeStatus = (current: CourseStatus, required: CourseStatus): boolean => {
  if (required === "passed") {
    return current !== "passed"
  }
  if (required === "active") {
    return current === "pending"
  }
  return false
}

const buildCascadeNodes = (
  sourceCourse: Course,
  requiredStatus: CourseStatus,
  resolver: (id: string) => Course | undefined,
  visited: Set<string>,
): PrereqCascadeNode[] => {
  const prereqIds = Array.isArray(sourceCourse.prerequisites) ? sourceCourse.prerequisites : []
  const nodes: PrereqCascadeNode[] = []

  prereqIds.forEach((prereqId) => {
    if (!prereqId || visited.has(prereqId)) return
    const prereqCourse = resolver(prereqId)
    if (!prereqCourse) return

    visited.add(prereqId)
    const childNodes = buildCascadeNodes(prereqCourse, requiredStatus, resolver, visited)
    visited.delete(prereqId)

    const willChange = shouldUpgradeStatus(prereqCourse.status, requiredStatus)
    const nodeShouldExist = willChange || childNodes.length > 0
    if (!nodeShouldExist) return

    nodes.push({
      course: prereqCourse,
      requiredStatus,
      willChange,
      nextStatus: willChange ? requiredStatus : null,
      children: childNodes,
    })
  })

  return nodes
}

const flattenCascadeOverrides = (nodes: PrereqCascadeNode[]): Record<string, CourseStatus> => {
  const overrides: Record<string, CourseStatus> = {}
  const walk = (node: PrereqCascadeNode) => {
    if (node.willChange && node.nextStatus) {
      overrides[node.course.id] = node.nextStatus
    }
    node.children.forEach(walk)
  }
  nodes.forEach(walk)
  return overrides
}

const summarizeCascadeNodes = (nodes: PrereqCascadeNode[]) => {
  let total = 0
  let toUpdate = 0
  const walk = (node: PrereqCascadeNode) => {
    total += 1
    if (node.willChange && node.nextStatus) {
      toUpdate += 1
    }
    node.children.forEach(walk)
  }
  nodes.forEach(walk)
  return { total, toUpdate }
}

const buildDependentDowngradeOverrides = (
  course: Course,
  newStatus: CourseStatus,
  dependentMap: DependentCoursesMap,
  resolver: (id: string) => Course | undefined,
): Record<string, CourseStatus> => {
  if (newStatus === "passed") return {}
  if (course.status !== "passed") return {}
  if (dependentMap.size === 0) return {}

  const overrides: Record<string, CourseStatus> = {}
  const queue: string[] = [course.id]
  const processed = new Set<string>()
  const affected = new Set<string>([course.id])

  while (queue.length > 0) {
    const currentId = queue.shift()!
    if (processed.has(currentId)) continue
    processed.add(currentId)

    const dependents = dependentMap.get(currentId) ?? []
    dependents.forEach((dependentCourse) => {
      const prereqIds = Array.isArray(dependentCourse.prerequisites) ? dependentCourse.prerequisites : []
      const prerequisitesSatisfied = prereqIds.every((prereqId) => {
        if (affected.has(prereqId)) return false
        const prereqCourse = resolver(prereqId)
        if (!prereqCourse) return false
        return prereqCourse.status === "passed"
      })

      if (!prerequisitesSatisfied) {
        if (dependentCourse.status !== "pending") {
          overrides[dependentCourse.id] = "pending"
        }
        if (!affected.has(dependentCourse.id)) {
          affected.add(dependentCourse.id)
        }
        if (!processed.has(dependentCourse.id)) {
          queue.push(dependentCourse.id)
        }
      }
    })
  }

  return overrides
}

const renderCascadeTree = (nodes: PrereqCascadeNode[], depth = 0): React.ReactNode => {
  if (!nodes.length) return null

  return nodes.map((node) => {
    const { course, children, willChange, nextStatus, requiredStatus } = node
    const key = `${course.id}-${depth}`
    const nextStatusClasses =
      nextStatus === "passed"
        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-100"
        : "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-100"

    return (
      <div key={key} className="space-y-2">
        <div className="rounded-md border border-slate-200/70 bg-white/70 p-3 text-sm shadow-sm dark:border-slate-700/60 dark:bg-slate-900/30">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-medium text-slate-900 dark:text-slate-100">{course.code}</p>
              <p className="text-xs text-muted-foreground">{course.name}</p>
            </div>
            <div className="flex items-center gap-1 text-xs">
              <Badge variant="secondary">{formatStatusLabel(course.status)}</Badge>
              {willChange && nextStatus ? (
                <>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                  <Badge variant="outline" className={nextStatusClasses}>
                    {formatStatusLabel(nextStatus)}
                  </Badge>
                </>
              ) : (
                <Badge variant="outline" className="text-muted-foreground">
                  Already {formatStatusLabel(requiredStatus)}
                </Badge>
              )}
            </div>
          </div>
          {!willChange && (
            <p className="mt-1 text-xs text-muted-foreground">
              No change needed for this course, but its prerequisites below still need updates.
            </p>
          )}
        </div>
        {children.length > 0 && (
          <div className="ml-4 border-l border-dashed border-slate-200 pl-4 dark:border-slate-700">
            {renderCascadeTree(children, depth + 1)}
          </div>
        )}
      </div>
    )
  })
}

const formatStatusLabel = (status: CourseStatus): string => {
  switch (status) {
    case "passed":
      return "Passed"
    case "active":
      return "Active"
    default:
      return "Pending"
  }
}

const GRADE_LABELS: Record<string, string> = {
  "0.0": "Excessive Absence",
  "0.5": "Fail",
  "1.0": "Passed (Barely Passing)",
  "1.5": "Passed (Fair)",
  "2.0": "Passed (Satisfactory)",
  "2.5": "Passed (Good)",
  "3.0": "Passed (Very Good)",
  "3.5": "Passed (Superior)",
  "4.0": "Passed (Excellent)",
  "7.0": "Officially Dropped",
  "8.0": "Credited (Transferee)",
  "9.0": "Incomplete Grade",
}

const ALL_GRADE_OPTIONS = ACCEPTABLE_GRADE_VALUES.map((value) => ({
  value,
  label: `${value} — ${GRADE_LABELS[value] ?? ""}`.trim(),
}))

const TRACKER_ONBOARDING_SLIDES: Array<{
  id: number
  title: string
  description: string
  toneClass: string
  optional?: boolean
}> = [
  {
    id: 1,
    title: "Mark in-progress courses Active",
    description: "Set your current subjects to Active to light up progress and planner views.",
    toneClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-100",
  },
  {
    id: 2,
    title: "Set completed prerequisites as Passed",
    description:
      "Mark no-prerequisite courses like COE0001, MATH0001, CHEM0001, HUM0001, PHYS0001, HIST0001, and PE0 as Passed so future checks stay unlocked.",
    toneClass: "bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-100",
  },
  {
    id: 3,
    title: "Record grades in Table view",
    description: "Add grades and the term you last took each course for accurate transcripts and retake checks.",
    toneClass: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-100",
    optional: true,
  },
  {
    id: 4,
    title: "Export your PDF transcript",
    description: "Export your transcript once grades are in - handy for sharing quick progress updates.",
    toneClass: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-100",
    optional: true,
  },
  {
    id: 5,
    title: "Save and load progress from the tools menu",
    description:
      "Use the hamburger button on the top-right, then open Course Tracker Tools to save, download, upload, or reset your progress.",
    toneClass: "bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-100",
  },
  {
    id: 6,
    title: "Manage course code aliases",
    description:
      "In the same hamburger tools menu, use Course Code Alias to map old subject codes to current codes so imports and searches stay accurate.",
    toneClass: "bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-900/30 dark:text-fuchsia-100",
    optional: true,
  },
]

const FAIL_GRADE_OPTIONS = FAIL_GRADE_VALUES.map((value) => ({
  value,
  label: `${value} — ${GRADE_LABELS[value] ?? ""}`.trim(),
}))

const PLANNER_SAVED_PLAN_KEY = "planner.savedPlan.v1"

const TERM_SEQUENCE: TermName[] = ["Term 1", "Term 2", "Term 3"]

const sanitizeTermName = (term?: string | null): TermName => {
  if (!term) return "Term 1"
  return TERM_SEQUENCE.includes(term as TermName) ? (term as TermName) : "Term 1"
}

const termIndex = (term: TermName) => TERM_SEQUENCE.indexOf(term)

const compareYearTerm = (aYear: number, aTerm: TermName, bYear: number, bTerm: TermName) => {
  if (aYear !== bYear) return aYear - bYear
  return termIndex(aTerm) - termIndex(bTerm)
}

const nextYearTerm = (year: number, term: TermName): YearTermOption => {
  const currentIndex = termIndex(term)
  if (currentIndex === -1) return { year, term: "Term 1" }
  const isLastTerm = currentIndex === TERM_SEQUENCE.length - 1
  return {
    year: isLastTerm ? year + 1 : year,
    term: TERM_SEQUENCE[isLastTerm ? 0 : currentIndex + 1],
  }
}

const normalizePlannerTerm = (term: string): TermName => {
  const trimmed = term?.toString().trim() ?? ""
  if (!trimmed) return "Term 1"

  const collapsed = trimmed.replace(/\s+/g, " ")
  const lower = collapsed.toLowerCase()

  const aliasMap: Record<string, TermName> = {
    "term 1": "Term 1",
    term1: "Term 1",
    "trimester 1": "Term 1",
    "1st term": "Term 1",
    "first term": "Term 1",
    "term i": "Term 1",
    "1": "Term 1",
    "term 2": "Term 2",
    term2: "Term 2",
    "trimester 2": "Term 2",
    "2nd term": "Term 2",
    "second term": "Term 2",
    "term ii": "Term 2",
    "2": "Term 2",
    "term 3": "Term 3",
    term3: "Term 3",
    "trimester 3": "Term 3",
    "3rd term": "Term 3",
    "third term": "Term 3",
    "term iii": "Term 3",
    "3": "Term 3",
  }

  return aliasMap[lower] ?? "Term 1"
}

const plannerTermIndex = (term: string) => TERM_SEQUENCE.indexOf(normalizePlannerTerm(term))

const plannerNextTerm = (year: number, term: string): { year: number; term: TermName } => {
  const normalized = normalizePlannerTerm(term)
  const idx = plannerTermIndex(normalized)
  const isLastTerm = idx === TERM_SEQUENCE.length - 1

  if (idx === -1) return { year, term: "Term 1" }

  return {
    year: isLastTerm ? year + 1 : year,
    term: TERM_SEQUENCE[isLastTerm ? 0 : idx + 1],
  }
}

const formatPlannerAcademicYear = (calendarYear: number, baseStartYear: number): string => {
  const normalizedBase = Number.isFinite(baseStartYear) ? Math.floor(baseStartYear) : new Date().getFullYear()
  const normalizedYear = Number.isFinite(calendarYear) ? Math.floor(calendarYear) : NaN

  if (!Number.isFinite(normalizedYear)) return "N/A"
  if (normalizedYear >= 1900) {
    return `S.Y ${normalizedYear}-${normalizedYear + 1}`
  }

  const start = normalizedBase + Math.max(0, normalizedYear - 1)
  return `S.Y ${start}-${start + 1}`
}

const fallbackGraduationLabel = (baseStartYear: number): string => {
  if (!Number.isFinite(baseStartYear)) return "N/A"
  const normalizedBase = Math.floor(baseStartYear)
  return `S.Y ${normalizedBase + 4}-${normalizedBase + 5}`
}

const getPlannedSemesters = (
  snapshot: PlannerSavedPlanSnapshot | null,
): Array<{ year: number; term: TermName }> => {
  if (!snapshot || !Array.isArray(snapshot.semesters)) return []

  return snapshot.semesters
    .filter((semester) => Boolean(semester && Array.isArray(semester.courseIds) && semester.courseIds.length > 0))
    .map((semester) => {
      const year = Number.parseInt(String(semester.year), 10)
      if (!Number.isFinite(year)) return null
      return { year: Math.floor(year), term: normalizePlannerTerm(semester.term) }
    })
    .filter((semester): semester is { year: number; term: TermName } => semester !== null)
    .sort((a, b) => {
      if (a.year !== b.year) return a.year - b.year
      return plannerTermIndex(a.term) - plannerTermIndex(b.term)
    })
}

const getPlannerTimelineYears = (
  snapshot: PlannerSavedPlanSnapshot | null,
  fallbackStartYear: number,
): number[] => {
  const semesters = getPlannedSemesters(snapshot)
  if (semesters.length === 0) return []

  const baseStartYear =
    snapshot && Number.isFinite(snapshot.startYear) ? Math.floor(snapshot.startYear) : Math.floor(fallbackStartYear)
  const plannedYearLevels = semesters
    .map((semester) => (semester.year >= 1900 ? semester.year - baseStartYear + 1 : semester.year))
    .filter((yearLevel) => Number.isInteger(yearLevel) && yearLevel > 0)

  return Array.from(new Set(plannedYearLevels)).sort((a, b) => a - b)
}

const deriveExpectedGraduationFromSnapshot = (
  snapshot: PlannerSavedPlanSnapshot | null,
  fallbackStartYear: number,
): string => {
  const normalizedSemesters = getPlannedSemesters(snapshot)
  if (normalizedSemesters.length === 0) {
    return fallbackGraduationLabel(fallbackStartYear)
  }

  const lastSemester = normalizedSemesters[normalizedSemesters.length - 1]
  const nextTerm = plannerNextTerm(lastSemester.year, lastSemester.term)
  const baseStartYear = snapshot && Number.isFinite(snapshot.startYear) ? snapshot.startYear : fallbackStartYear
  const formattedYear = formatPlannerAcademicYear(nextTerm.year, baseStartYear)

  if (formattedYear === "N/A") {
    return fallbackGraduationLabel(baseStartYear)
  }

  return `${formattedYear} ${nextTerm.term}`
}

const loadPlannerSnapshot = (): PlannerSavedPlanSnapshot | null => {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(PLANNER_SAVED_PLAN_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PlannerSavedPlanSnapshot
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.semesters)) return null
    return parsed
  } catch (error) {
    console.error("Failed to load saved academic planner snapshot", error)
    return null
  }
}

const isYearTermBeforeOrEqual = (candidate: YearTermOption, limit: YearTermOption) => {
  return compareYearTerm(candidate.year, candidate.term, limit.year, limit.term) <= 0
}

const generateAttemptId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `attempt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

const sanitizeGradeAttempts = (attempts?: GradeAttempt[]): GradeAttempt[] => {
  if (!Array.isArray(attempts)) return []
  return attempts
    .map((attempt) => {
      if (typeof attempt?.year !== "number" || !attempt?.term) return null
      const normalizedGrade = normalizeGradeValue(attempt.grade)
      if (!normalizedGrade) return null
      const sanitized: GradeAttempt = {
        id: attempt?.id || generateAttemptId(),
        year: attempt.year,
        term: sanitizeTermName(attempt.term as string),
        grade: normalizedGrade,
        recordedAt: attempt.recordedAt || new Date().toISOString(),
      }
      if (typeof attempt.sourceSchoolYear === "string") {
        sanitized.sourceSchoolYear = attempt.sourceSchoolYear
      }
      if (typeof attempt.sourcePortalTermLabel === "string") {
        sanitized.sourcePortalTermLabel = attempt.sourcePortalTermLabel
      }
      if (typeof attempt.sourceChronologicalIndex === "number" && Number.isFinite(attempt.sourceChronologicalIndex)) {
        sanitized.sourceChronologicalIndex = attempt.sourceChronologicalIndex
      }
      return sanitized
    })
    .filter((attempt): attempt is GradeAttempt => attempt !== null)
    .sort((a, b) => compareYearTerm(a.year, a.term, b.year, b.term))
}

const hydrateCourses = (rawCourses: Course[]): Course[] => {
  if (!Array.isArray(rawCourses)) return []
  return rawCourses.map((course) => ({
    ...course,
    lastTaken: course.lastTaken
      ? {
          year: course.lastTaken.year,
          term: sanitizeTermName(course.lastTaken.term as string),
        }
      : null,
    gradeAttempts: sanitizeGradeAttempts(course.gradeAttempts),
  }))
}

const buildYearTermOptions = (
  course: Course,
  currentYearLevel: number,
  currentTerm: TermName,
  allCourses?: Course[],
): YearTermOption[] => {
  const prerequisites = Array.isArray(course.prerequisites) ? course.prerequisites : []
  const hasPrerequisites = prerequisites.length > 0
  let startYear = hasPrerequisites ? course.year : 1
  let startTerm: TermName = hasPrerequisites ? sanitizeTermName(course.term as string) : "Term 1"

  if (hasPrerequisites && allCourses && allCourses.length > 0) {
    const prerequisiteCourses = prerequisites
      .map((prereqId) => allCourses.find((candidate) => candidate.id === prereqId))
      .filter((course): course is Course => Boolean(course))

    if (prerequisiteCourses.length !== prerequisites.length) {
      return []
    }

    const completedPrereqInfos = prerequisiteCourses
      .map((prereqCourse) => {
        const latestPassingAttempt = getLatestPassingAttempt(prereqCourse)
        if (latestPassingAttempt) {
          return { year: latestPassingAttempt.year, term: latestPassingAttempt.term } as LastTakenInfo
        }

        if (prereqCourse.status === "passed" && prereqCourse.lastTaken) {
          const attemptForLastTaken = findAttemptForYearTerm(
            prereqCourse,
            prereqCourse.lastTaken.year,
            prereqCourse.lastTaken.term,
          )
          if (!attemptForLastTaken || isPassingGrade(attemptForLastTaken.grade)) {
            return prereqCourse.lastTaken
          }
        }

        return null
      })
      .filter((info): info is LastTakenInfo => Boolean(info))

    if (completedPrereqInfos.length === prerequisites.length) {
      const latestPrereqCompletion = completedPrereqInfos.sort((a, b) =>
        compareYearTerm(b.year, b.term, a.year, a.term),
      )[0]
      if (latestPrereqCompletion) {
        const unlockPoint = nextYearTerm(latestPrereqCompletion.year, latestPrereqCompletion.term)
        startYear = unlockPoint.year
        startTerm = unlockPoint.term
      }
    } else {
      return []
    }
  }

  if (currentYearLevel < startYear) return []

  const limitOption: YearTermOption = { year: currentYearLevel, term: currentTerm }
  const options: YearTermOption[] = []
  for (let year = startYear; year <= currentYearLevel; year++) {
    for (const term of TERM_SEQUENCE) {
      if (year === startYear && compareYearTerm(year, term, startYear, startTerm) < 0) continue
      const candidate = { year, term }
      if (!isYearTermBeforeOrEqual(candidate, limitOption)) continue
      options.push(candidate)
    }
  }
  return options
}

const getGradeAttempts = (course: Course): GradeAttempt[] => course.gradeAttempts ?? []

const findAttemptForYearTerm = (course: Course, year: number, term: TermName) => {
  return getGradeAttempts(course).find((attempt) => attempt.year === year && attempt.term === term)
}

const isPassingGrade = (grade?: string | null) => (grade ? PASSING_GRADE_VALUES.includes(grade) : false)
const isAcceptableGrade = (grade?: string | null) => (grade ? ACCEPTABLE_GRADE_VALUES.includes(grade) : false)

const normalizeGradeValue = (grade: unknown): string | null => {
  if (grade === null || grade === undefined) return null
  let candidate: string
  if (typeof grade === "number") {
    candidate = grade === 9 ? "9.0" : grade.toFixed(1)
  } else if (typeof grade === "string") {
    const trimmed = grade.trim()
    if (!trimmed) return null
    const parsed = Number.parseFloat(trimmed)
    if (Number.isFinite(parsed)) {
      candidate = parsed === 9 ? "9.0" : parsed.toFixed(1)
    } else {
      candidate = trimmed
    }
  } else {
    return null
  }

  return isAcceptableGrade(candidate) ? candidate : null
}

const getLatestPassingAttempt = (course: Course): GradeAttempt | null => {
  return (
    getGradeAttempts(course)
      .filter((attempt) => isPassingGrade(attempt.grade))
      .sort((a, b) => compareYearTerm(b.year, b.term, a.year, a.term))[0] || null
  )
}

const getPassingAttemptsBeforeYearTerm = (course: Course, year: number, term: TermName): GradeAttempt[] => {
  return getGradeAttempts(course)
    .filter((attempt) => isPassingGrade(attempt.grade) && compareYearTerm(attempt.year, attempt.term, year, term) < 0)
    .sort((a, b) => compareYearTerm(a.year, a.term, b.year, b.term))
}

const getAttemptsAfterYearTerm = (course: Course, year: number, term: TermName): GradeAttempt[] => {
  return getGradeAttempts(course)
    .filter((attempt) => compareYearTerm(attempt.year, attempt.term, year, term) > 0)
    .sort((a, b) => compareYearTerm(a.year, a.term, b.year, b.term))
}

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")

// Desktop-only quick navigation shortcuts between tools
const QuickNavigation = ({ showBackToTop = false }: { showBackToTop?: boolean }) => {
  const handleScrollTop = () => {
    if (typeof window === "undefined") return
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  return (
    <div className="hidden md:flex flex-col sm:flex-row gap-3 justify-center">
      <Link href="/">
        <Button variant="outline" className="w-full sm:w-auto flex items-center gap-2 bg-transparent">
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Button>
      </Link>
      <Link href="/schedule-maker">
        <Button className="w-full sm:w-auto bg-purple-700 dark:bg-purple-900 bg-gradient-to-r from-purple-600 to-purple-800 hover:bg-purple-800 dark:hover:bg-purple-950 hover:from-purple-700 hover:to-purple-900 text-white flex items-center gap-2">
          <Calendar className="h-4 w-4" />
          Schedule Maker
        </Button>
      </Link>
      <Link href="/academic-planner">
        <Button className="w-full sm:w-auto bg-green-700 dark:bg-green-900 bg-gradient-to-r from-green-600 to-green-800 hover:bg-green-800 dark:hover:bg-green-950 hover:from-green-700 hover:to-green-900 text-white flex items-center gap-2">
          <GraduationCap className="h-4 w-4" />
          Academic Planner
        </Button>
      </Link>
      {showBackToTop && (
        <Button
          type="button"
          variant="outline"
          className="w-full sm:w-auto flex items-center gap-2"
          onClick={handleScrollTop}
        >
          <ArrowUp className="h-4 w-4" />
          Back to Top
        </Button>
      )}
    </div>
  )
}

// Gamification helpers
const makeBadgeId = (kind: BadgeKind, year: number, term?: TermName) =>
  kind === "year" ? `year-${year}` : `term-${year}-${term}`

const getBadgeFromId = (id: string): BadgeMeta | null => {
  if (id.startsWith("year-")) {
    const year = Number.parseInt(id.replace("year-", ""), 10)
    if (!Number.isFinite(year)) return null
    return { id, kind: "year", year, label: `Year ${year} Complete`, xp: getBadgeXp("year", year) }
  }

  if (id.startsWith("term-")) {
    const [, yearStr, ...rest] = id.split("-")
    const term = rest.join("-") as TermName
    const year = Number.parseInt(yearStr, 10)
    if (!Number.isFinite(year) || !term) return null
    return { id, kind: "term", year, term, label: `${term} Complete`, xp: getBadgeXp("term", year) }
  }

  return null
}

const calculateLevelInfo = (xp: number): LevelInfo => {
  const safeXp = Math.max(0, xp)
  let level = 1
  let currentStart = LEVEL_THRESHOLDS[0]
  let next = LEVEL_THRESHOLDS[1] ?? LEVEL_STEP

  for (let i = 0; i < LEVEL_THRESHOLDS.length; i += 1) {
    const start = LEVEL_THRESHOLDS[i]
    const end = LEVEL_THRESHOLDS[i + 1]
    if (safeXp < (end ?? Number.POSITIVE_INFINITY)) {
      level = i + 1
      currentStart = start
      next = end ?? start + LEVEL_STEP
      break
    }
    // Beyond last explicit threshold
    if (i === LEVEL_THRESHOLDS.length - 1) {
      const offset = safeXp - start
      const extraLevels = Math.floor(offset / LEVEL_STEP)
      level = LEVEL_THRESHOLDS.length + extraLevels
      currentStart = start + extraLevels * LEVEL_STEP
      next = currentStart + LEVEL_STEP
    }
  }

  const current = safeXp - currentStart
  const span = Math.max(1, next - currentStart)

  return {
    level,
    current,
    currentStart,
    next,
    progress: Math.min(1, Math.max(0, current / span)),
  }
}

const getBadgeXp = (kind: BadgeKind, year?: number) => {
  if (!year || !Number.isFinite(year)) return 0
  if (kind === "term") {
    return TERM_BADGE_XP_BY_YEAR[year] ?? TERM_BADGE_XP_BY_YEAR[4]
  }
  return YEAR_BADGE_XP_BY_YEAR[year] ?? YEAR_BADGE_XP_BY_YEAR[4]
}

const getLevelBounds = (level: number) => {
  const idx = Math.max(0, level - 1)
  const start =
    idx < LEVEL_THRESHOLDS.length
      ? LEVEL_THRESHOLDS[idx]
      : (LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1] ?? 0) + LEVEL_STEP * (idx - (LEVEL_THRESHOLDS.length - 1))
  const end = idx + 1 < LEVEL_THRESHOLDS.length ? LEVEL_THRESHOLDS[idx + 1] : start + LEVEL_STEP
  return { start, end }
}

const buildLevelStages = (xpStart: number, xpEnd: number): LevelStage[] => {
  const stages: LevelStage[] = []
  const startInfo = calculateLevelInfo(xpStart)
  const endInfo = calculateLevelInfo(xpEnd)

  if (endInfo.level <= startInfo.level) return stages

  let currentXp = xpStart
  for (let lvl = startInfo.level; lvl < endInfo.level; lvl += 1) {
    const fromBounds = getLevelBounds(lvl)
    const toBounds = getLevelBounds(lvl + 1)
    const isFinalStage = lvl + 1 === endInfo.level
    const stageEndXp = isFinalStage ? xpEnd : fromBounds.end

    stages.push({
      fromLevel: lvl,
      toLevel: lvl + 1,
      xpStart: currentXp,
      xpEnd: stageEndXp,
      fromBounds,
      toBounds,
    })

    currentXp = fromBounds.end
  }

  return stages
}

// --- Helper Functions ---

/**
 * Calculates a map where keys are course IDs and values are arrays
 * of courses that list the key course as a prerequisite.
 * @param courses - The list of all courses.
 * @returns A Map<string, Course[]>
 */
const calculateDependentCoursesMap = (courses: Course[]): DependentCoursesMap => {
  const dependentMap: DependentCoursesMap = new Map()
  courses.forEach((course) => {
    const prerequisiteIds = Array.isArray(course.prerequisites) ? course.prerequisites : []
    prerequisiteIds.forEach((prereqId) => {
      if (!dependentMap.has(prereqId)) {
        dependentMap.set(prereqId, [])
      }
      // Ensure we don't add duplicates if a course somehow lists the same prereq twice
      if (!dependentMap.get(prereqId)?.find((dep) => dep.id === course.id)) {
        dependentMap.get(prereqId)?.push(course)
      }
    })
  })
  return dependentMap
}

const hasPassedPrerequisites = (course: Course, coursesById: Map<string, Course>): boolean => {
  if (!Array.isArray(course.prerequisites)) return false
  return course.prerequisites.every(
    (prerequisiteId) => coursesById.get(prerequisiteId)?.status === "passed",
  )
}

const buildNextCoursesConfirmation = (
  coursesAfterPass: Course[],
  passedTargetIds: Set<string>,
  passOnlyMessage: string,
): NextCoursesConfirmState | null => {
  const coursesById = new Map(coursesAfterPass.map((course) => [course.id, course]))
  const nextCourses = coursesAfterPass
    .filter((course) => {
      if (course.status !== "pending") return false

      const prerequisiteIds = Array.isArray(course.prerequisites) ? course.prerequisites : []
      const isRequiredForPassedTarget = prerequisiteIds.some((prerequisiteId) => passedTargetIds.has(prerequisiteId))
      if (!isRequiredForPassedTarget) return false

      return hasPassedPrerequisites(course, coursesById)
    })
    .sort((a, b) => a.code.localeCompare(b.code))

  if (nextCourses.length === 0) return null

  const nextCourseIds = new Set(nextCourses.map((course) => course.id))
  const coursesWithNextActive = coursesAfterPass.map((course) =>
    nextCourseIds.has(course.id) && course.status === "pending"
      ? { ...course, status: "active" as CourseStatus }
      : course,
  )
  const nextCourseLabel = nextCourses.length === 1 ? "next course" : "next courses"

  return {
    passOnlyCourses: coursesAfterPass,
    passOnlyMessage,
    coursesWithNextActive,
    withNextActiveMessage: `${passOnlyMessage} and marked ${nextCourses.length} ${nextCourseLabel} as active`,
    nextCourses: nextCourses.map(({ id, code, name }) => ({ id, code, name })),
  }
}

/**
 * Groups courses by year and then by term.
 * @param courses - The list of courses to group.
 * @returns an object structured by year and term.
 */
const groupCourses = (courses: Course[]): CoursesByYearAndTerm => {
  const grouped: CoursesByYearAndTerm = {}
  courses.forEach((course) => {
    if (!grouped[course.year]) {
      grouped[course.year] = {}
    }
    if (!grouped[course.year][course.term]) {
      grouped[course.year][course.term] = []
    }
    grouped[course.year][course.term].push(course)
    // Sort courses within the term by code
    grouped[course.year][course.term].sort((a, b) => a.code.localeCompare(b.code))
  })
  // Sort terms within the year
  Object.keys(grouped).forEach((year) => {
    const yearNum = Number.parseInt(year, 10)
    const terms = Object.keys(grouped[yearNum])
    const termOrder = ["Term 1", "Term 2", "Term 3"] // Define desired order
    terms.sort((a, b) => termOrder.indexOf(a) - termOrder.indexOf(b))
    const sortedTerms: { [term: string]: Course[] } = {}
    terms.forEach((term) => {
      sortedTerms[term] = grouped[yearNum][term]
    })
    grouped[yearNum] = sortedTerms
  })

  return grouped
}

/**
 * Gets the appropriate icon based on course status.
 * Used for prerequisite badges and inside the status select trigger/items.
 * @param status - The status of the course.
 * @returns A Lucide icon component.
 */
const getStatusIcon = (status: CourseStatus) => {
  switch (status) {
    case "passed":
      return <CheckCircle className="h-3 w-3 ml-1 text-green-700 dark:text-green-400" />
    case "active":
      return <Clock className="h-3 w-3 ml-1 text-blue-700 dark:text-blue-400" />
    case "pending":
      return <AlertCircle className="h-3 w-3 ml-1 text-yellow-700 dark:text-yellow-400" />
    default:
      return null
  }
}

/**
 * Calculate progress statistics for a set of courses
 * @param courses - Array of courses to calculate stats for
 * @returns ProgressStats object with counts and percentage
 */
const calculateProgress = (courses: Course[]): ProgressStats => {
  const total = courses.length
  const passed = courses.filter((c) => c.status === "passed").length
  const active = courses.filter((c) => c.status === "active").length
  const pending = courses.filter((c) => c.status === "pending").length
  const percentage = total > 0 ? Math.round((passed / total) * 100) : 0

  return { total, passed, active, pending, percentage }
}

/**
 * Calculate academic years based on starting year
 * @param startYear - The starting year of the student
 * @returns Array of academic years
 */
const calculateAcademicYears = (startYear: number): AcademicYear[] => {
  const academicYears: AcademicYear[] = []

  for (let i = 0; i < 4; i++) {
    const year = i + 1
    const academicYearStart = startYear + i
    const academicYearEnd = startYear + i + 1
    const academicYearStr = `${academicYearStart}${academicYearEnd}`

    academicYears.push({
      year,
      term1: academicYearStr,
      term2: academicYearStr,
      term3: academicYearStr,
    })
  }

  return academicYears
}

// --- Theme Toggle Component ---
const ThemeToggle = () => {
  const { theme, setTheme } = useTheme()

  return (
    <Button
      variant="outline"
      size="icon"
      onClick={() => {
        const nextTheme = theme === "dark" ? "light" : "dark"
        trackAnalyticsEvent("theme.toggle", { to: nextTheme, source: "course_tracker" })
        setTheme(nextTheme)
      }}
      aria-label="Toggle theme"
      className="rounded-full border-slate-300 bg-white/80 text-foreground hover:bg-white dark:border-white/40 dark:bg-white/10 dark:hover:bg-white/20"
    >
      <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
    </Button>
  )
}

// Replace the Filter and Search Controls section with this improved version
const FilterAndSearchControls = ({
  searchTerm,
  setSearchTerm,
  filterStatus,
  setFilterStatus,
  viewMode,
  setViewMode,
  courses,
  onSearchSelect,
  getDisplayCode,
  pendingEligibleVisibleCount,
  activeVisibleCount,
  futureVisibleCount,
  futureCount,
  onMarkEligiblePendingAsActive,
  onMarkAllActiveAsPassed,
  onMarkAllFutureAsActive,
  onSaveGradesAsPdf,
  courseYearFilter,
  onCourseYearFilterChange,
  courseTermFilter,
  onCourseTermFilterChange,
  yearLevelOptions,
}: FilterAndSearchControlsProps) => {
  const [open, setOpen] = useState(false)
  const [actionsOpen, setActionsOpen] = useState(false)
  const [bulkActionsOpen, setBulkActionsOpen] = useState(false)
  const [suggestions, setSuggestions] = useState<Course[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  const matchesSearchTerm = useCallback(
    (course: Course, term: string) => {
      if (!term) return true
      const normalized = term.toLowerCase()
      const canonical = resolveCanonicalCourseCode(course.code)
      const aliases = getAliasesForCanonical(canonical)

      const fields = [course.code, canonical, course.name, ...(aliases || [])]
        .filter(Boolean)
        .map((value) => value.toLowerCase())

      return fields.some((value) => value.includes(normalized))
    },
    [],
  )

  // Generate suggestions based on search term
  useEffect(() => {
    if (searchTerm.length >= 3) {
      const filtered = courses
        .filter((course) => matchesSearchTerm(course, searchTerm))
        .sort((a, b) => a.code.localeCompare(b.code))
        .slice(0, 5)
      setSuggestions(filtered)
      setOpen(filtered.length > 0)
    } else {
      setSuggestions([])
      setOpen(false)
    }
  }, [matchesSearchTerm, searchTerm, courses])

  const handleJumpToSelection = (term: string, selectedCourseId?: string) => {
    const trimmed = term.trim()
    if (!trimmed) return
    onSearchSelect(trimmed, selectedCourseId)
  }

  const statusFilters: Array<{
    status: CourseStatus | "all" | "future"
    label: string
    count: number
    selectedClass: string
    idleClass: string
    toneClass?: string
    bulkAction?: {
      label: string
      onClick: () => void
      disabled: boolean
    }
  }> = [
    {
      status: "all",
      label: "All",
      count: courses.length,
      selectedClass: "border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-600 dark:bg-slate-700 dark:text-white",
      idleClass: "bg-transparent text-muted-foreground",
    },
    {
      status: "pending",
      label: "Pending",
      count: courses.filter((course) => course.status === "pending").length,
      selectedClass: "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/40",
      idleClass: "bg-transparent",
      toneClass: "text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/30",
      bulkAction: {
        label: `Mark eligible as Active (${pendingEligibleVisibleCount})`,
        onClick: onMarkEligiblePendingAsActive,
        disabled: pendingEligibleVisibleCount === 0,
      },
    },
    {
      status: "active",
      label: "Active",
      count: courses.filter((course) => course.status === "active").length,
      selectedClass: "border-blue-300 bg-blue-50 dark:border-blue-700 dark:bg-blue-950/40",
      idleClass: "bg-transparent",
      toneClass: "text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950/30",
      bulkAction: {
        label: `Mark all as Passed (${activeVisibleCount})`,
        onClick: onMarkAllActiveAsPassed,
        disabled: activeVisibleCount === 0,
      },
    },
    {
      status: "passed",
      label: "Passed",
      count: courses.filter((course) => course.status === "passed").length,
      selectedClass: "border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/40",
      idleClass: "bg-transparent",
      toneClass: "text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/30",
    },
    {
      status: "future",
      label: "Future",
      count: futureCount,
      selectedClass: "border-purple-300 bg-purple-50 dark:border-purple-700 dark:bg-purple-950/40",
      idleClass: "bg-transparent",
      toneClass: "text-purple-700 hover:bg-purple-50 dark:text-purple-300 dark:hover:bg-purple-950/30",
      bulkAction: {
        label: `Mark all as Active (${futureVisibleCount})`,
        onClick: onMarkAllFutureAsActive,
        disabled: futureVisibleCount === 0,
      },
    },
  ]

  return (
    <div className="@container mb-6 rounded-lg border border-slate-200/80 bg-white p-3 shadow-sm dark:border-slate-700/80 dark:bg-gray-800/95">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div className="relative w-full min-w-0 xl:min-w-[12rem] xl:flex-1">
          <Label htmlFor="search-course" className="sr-only">Search courses</Label>
          <Search className="absolute left-2.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Popover
            open={open && suggestions.length > 0}
            onOpenChange={(next) => {
              setOpen(next)
              if (next) inputRef.current?.focus()
            }}
            modal={false}
          >
            <PopoverTrigger asChild>
              <Input
                id="search-course"
                name="search-course"
                type="text"
                aria-label="Search courses by code or name"
                placeholder="Search courses by code or name..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value)
                  setOpen(e.target.value.length >= 3)
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    handleJumpToSelection(searchTerm)
                    setOpen(false)
                  }
                }}
                onFocus={() => {
                  if (searchTerm.length >= 3 && suggestions.length > 0) setOpen(true)
                }}
                className="h-9 w-full pl-8 pr-9 text-sm"
                autoComplete="off"
                ref={inputRef}
              />
            </PopoverTrigger>
            <PopoverContent
              className="max-h-80 w-[min(420px,calc(100vw-3rem))] overflow-auto p-0"
              align="start"
              side="bottom"
              sideOffset={6}
              onOpenAutoFocus={(event) => event.preventDefault()}
              onCloseAutoFocus={(event) => {
                event.preventDefault()
                inputRef.current?.focus()
              }}
            >
              <Command>
                <CommandList>
                  <CommandGroup heading="Suggestions">
                    {suggestions.map((course) => (
                      <CommandItem
                        key={course.id}
                        onMouseDown={(e) => e.preventDefault()}
                        onSelect={() => {
                          setSearchTerm(course.code)
                          setOpen(false)
                          inputRef.current?.focus()
                          handleJumpToSelection(course.code, course.id)
                        }}
                        className="cursor-pointer"
                      >
                        <span className="font-medium">{getDisplayCode(course.code)}</span>
                        <span className="ml-2 text-sm text-muted-foreground">{course.name}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          {searchTerm && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Clear course search"
              className="absolute right-0.5 top-1/2 z-10 h-8 w-8 -translate-y-1/2"
              onClick={() => {
                setSearchTerm("")
                inputRef.current?.focus()
              }}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        <div className="flex min-w-0 max-w-full shrink-0 items-center gap-1 overflow-x-auto" role="group" aria-label="Filter courses by status">
          {statusFilters.map(({ status, label, count, selectedClass, idleClass, toneClass, bulkAction }) => {
            const selected = filterStatus === status
            const button = (
              <Button
                type="button"
                variant="outline"
                aria-pressed={selected}
                onClick={() => setFilterStatus(status)}
                className={cn(
                  "h-8 shrink-0 border-transparent px-2.5 text-xs",
                  toneClass,
                  selected ? selectedClass : idleClass,
                )}
              >
                {label} <span className="text-[11px] opacity-75">({count})</span>
                {selected && bulkAction && <ChevronDown className="ml-1 h-3.5 w-3.5" />}
              </Button>
            )

            if (!selected || !bulkAction) return <React.Fragment key={status}>{button}</React.Fragment>

            return (
              <Popover key={status} open={bulkActionsOpen} onOpenChange={setBulkActionsOpen}>
                <PopoverTrigger asChild>{button}</PopoverTrigger>
                <PopoverContent align="start" className="w-60 p-1">
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-9 w-full justify-start px-2.5 text-sm"
                    disabled={bulkAction.disabled}
                    onClick={() => {
                      setBulkActionsOpen(false)
                      bulkAction.onClick()
                    }}
                  >
                    {bulkAction.label}
                  </Button>
                </PopoverContent>
              </Popover>
            )
          })}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <Label htmlFor="filter-year" className="text-xs text-muted-foreground">Year</Label>
            <Select value={courseYearFilter === "all" ? "all" : String(courseYearFilter)} onValueChange={(value) => {
              if (value === "all") {
                onCourseYearFilterChange("all")
                return
              }
              const parsed = Number.parseInt(value, 10)
              if (!Number.isNaN(parsed)) onCourseYearFilterChange(parsed)
            }}>
              <SelectTrigger id="filter-year" className="h-8 w-[6.5rem] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[14000]" position="popper">
                <SelectItem value="all">All</SelectItem>
                {yearLevelOptions.map((year) => (
                  <SelectItem key={year} value={String(year)}>Year {year}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-1.5">
            <Label htmlFor="filter-term" className="text-xs text-muted-foreground">Term</Label>
            <Select value={courseTermFilter} onValueChange={(value) => {
              onCourseTermFilterChange(value === "all" ? "all" : value as TermName)
            }}>
              <SelectTrigger id="filter-term" className="h-8 w-[6rem] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[14000]" position="popper">
                <SelectItem value="all">All</SelectItem>
                {["Term 1", "Term 2", "Term 3"].map((term) => (
                  <SelectItem key={term} value={term}>{term}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex overflow-hidden rounded-md border border-slate-200 dark:border-slate-700" role="group" aria-label="Course display mode">
            <Button type="button" variant="ghost" size="sm"
              aria-pressed={viewMode === "card"} onClick={() => setViewMode("card")}
              className={cn(
                "h-8 rounded-none border px-2.5 text-xs",
                viewMode === "card"
                  ? "border-blue-300 bg-blue-50 text-blue-900 shadow-sm hover:bg-blue-50 dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-100 dark:hover:bg-blue-950/60"
                  : "border-transparent text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-700",
              )}>
              <PanelsTopLeft className="mr-1.5 h-3.5 w-3.5" />Card
            </Button>
            <Button type="button" variant="ghost" size="sm"
              aria-pressed={viewMode === "table"} onClick={() => setViewMode("table")}
              className={cn(
                "h-8 rounded-none border px-2.5 text-xs",
                viewMode === "table"
                  ? "border-blue-300 bg-blue-50 text-blue-900 shadow-sm hover:bg-blue-50 dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-100 dark:hover:bg-blue-950/60"
                  : "border-transparent text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-700",
              )}>
              <TableProperties className="mr-1.5 h-3.5 w-3.5" />Table
            </Button>
          </div>

          <Popover open={actionsOpen} onOpenChange={setActionsOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" size="icon" aria-label="More course options"
                className="relative h-8 w-8" title="More options">
                <MoreHorizontal className="h-4 w-4" />
                <span className="pointer-fine:hidden absolute left-1/2 top-1/2 size-[max(100%,3rem)] -translate-x-1/2 -translate-y-1/2" aria-hidden="true" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-52 p-1">
              <Button type="button" variant="ghost" className="h-9 w-full justify-start gap-2 px-2.5 text-sm"
                onClick={() => {
                  setActionsOpen(false)
                  onSaveGradesAsPdf()
                }}>
                <Download className="h-4 w-4" />
                Save grades as PDF
              </Button>
            </PopoverContent>
          </Popover>
        </div>
      </div>

    </div>
  )
}

const CourseAliasControls = ({
  courses,
  onAddAliases,
  courseCodeAliases,
  onRemoveAlias,
  onToggleAliasDisplay,
}: CourseAliasControlsProps) => {
  const [aliasForm, setAliasForm] = useState({ alias: "", canonical: "" })
  const [aliasError, setAliasError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pendingAlias, setPendingAlias] = useState<{ alias: string; canonical: string } | null>(null)
  const [missingAliasDialogOpen, setMissingAliasDialogOpen] = useState(false)
  const [aliasListOpen, setAliasListOpen] = useState(false)
  const aliasEntries = useMemo(() => {
    return Object.entries(courseCodeAliases || {})
      .map(([legacy, value]) => {
        const canonical = typeof value === "string" ? value : value?.canonical
        const displayAlias = typeof value === "object" && value !== null ? value.displayAlias !== false : true
        return { legacy, canonical, displayAlias }
      })
      .filter((entry) => Boolean(entry.canonical))
      .sort((a, b) => a.legacy.localeCompare(b.legacy))
  }, [courseCodeAliases])

  const handleAliasSave = () => {
    const rawAlias = aliasForm.alias.trim().toUpperCase()
    const rawCanonical = aliasForm.canonical.trim().toUpperCase()
    const canonical = resolveCanonicalCourseCode(rawCanonical)

    if (!rawAlias || !canonical) {
      setAliasError("Enter both the old code and the current code.")
      return
    }

    if (rawAlias.length < 7) {
      setAliasError("Legacy code must be at least 7 characters long.")
      return
    }

    if (!/^[A-Z0-9]+$/.test(rawAlias)) {
      setAliasError("Legacy code must use letters and numbers only.")
      return
    }

    if (rawCanonical.length < 7) {
      setAliasError("Current code must be at least 7 characters long.")
      return
    }

    if (!/^[A-Z0-9]+$/.test(rawCanonical)) {
      setAliasError("Current code must use letters and numbers only.")
      return
    }

    if (rawAlias === canonical) {
      setAliasError("Alias and canonical code should differ.")
      return
    }

    const existingMapping = courseCodeAliases[rawAlias]
    const existingCanonical = typeof existingMapping === "string" ? existingMapping : existingMapping?.canonical
    if (existingCanonical) {
      if (existingCanonical === canonical) {
        setAliasError("This legacy code is already mapped to that current code.")
      } else {
        setAliasError("This legacy code is already mapped. Remove or change it first.")
      }
      return
    }

    const canonicalInUse = Object.entries(courseCodeAliases).find(([legacy, mapped]) => {
      const mappedCanonical = typeof mapped === "string" ? mapped : mapped?.canonical
      return mappedCanonical === canonical && legacy !== rawAlias
    })
    if (canonicalInUse) {
      setAliasError(`Current code is already mapped from ${canonicalInUse[0]}. Remove that mapping first.`)
      return
    }

    if (courseCodeAliases[canonical]) {
      setAliasError("Current code is already used as a legacy alias. Clear that mapping first.")
      return
    }

    const canonicalIsCurriculumCode = courses.some((course) => (course.code || "").toUpperCase() === canonical)
    if (canonicalIsCurriculumCode) {
      setAliasError("Current code is already an existing curriculum code. Choose a different target code or update that course directly.")
      return
    }

    const legacyInCurriculum = courses.some((course) => (course.code || "").toUpperCase() === rawAlias)

    if (!legacyInCurriculum) {
      setAliasError(null)
      setMissingAliasDialogOpen(true)
      return
    }

    setPendingAlias({ alias: rawAlias, canonical })
    setAliasError(null)
    setConfirmOpen(true)
  }

  const confirmAliasSave = () => {
    if (!pendingAlias) return
    onAddAliases({ [pendingAlias.alias]: pendingAlias.canonical })
    setAliasForm({ alias: "", canonical: "" })
    setPendingAlias(null)
    setConfirmOpen(false)
  }

  return (
    <>
      <Card className="bg-white dark:bg-gray-800 shadow-md border-0">
        <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold">Update Course Code Alias</CardTitle>
            <CardDescription>Link an old course code to the current one so search, imports, and planning stay in sync.</CardDescription>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <Button variant="outline" size="sm" className="h-9 text-sm sm:min-w-[170px]" onClick={() => setAliasListOpen(true)}>
              View alias updates
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <div>
              <Label htmlFor="alias-input" className="text-sm font-medium mb-1 block">
                Legacy code
              </Label>
              <Input
                id="alias-input"
                placeholder="e.g., CPE0001"
                value={aliasForm.alias}
                onChange={(e) => setAliasForm((prev) => ({ ...prev, alias: e.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor="canonical-input" className="text-sm font-medium mb-1 block">
                Current code
              </Label>
              <Input
                id="canonical-input"
                placeholder="e.g., COE0001"
                value={aliasForm.canonical}
                onChange={(e) => setAliasForm((prev) => ({ ...prev, canonical: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    handleAliasSave()
                  }
                }}
              />
            </div>
            <div className="flex items-end">
              <Button type="button" size="sm" className="h-9 text-sm w-full" onClick={handleAliasSave}>
                Review alias change
              </Button>
            </div>
          </div>
          {aliasError && <p className="mt-1 text-xs text-red-500">{aliasError}</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            Saved aliases are remembered across tools so searches and schedule imports recognize old course codes.
          </p>
        </CardContent>
      </Card>

      <Dialog
        open={confirmOpen}
        onOpenChange={(open) => {
          setConfirmOpen(open)
          if (!open) setPendingAlias(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm alias update</DialogTitle>
            <DialogDescription>
              This will treat the legacy code as equivalent to the current code across Course Tracker, Schedule Maker, and Academic Planner.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Legacy code</span>
                <span className="font-semibold">{pendingAlias?.alias ?? "—"}</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Maps to current</span>
                <span className="font-semibold">{pendingAlias?.canonical ?? "—"}</span>
              </div>
            </div>
            <ul className="list-disc pl-5 text-sm text-muted-foreground space-y-1">
              <li>Searches will match both codes.</li>
              <li>Imported schedules and planner suggestions reuse this mapping.</li>
              <li>You can update or add more aliases at any time.</li>
            </ul>
          </div>
          <DialogFooter>
            <Button size="sm" className="h-9 text-sm" variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" className="h-9 text-sm" onClick={confirmAliasSave} disabled={!pendingAlias}>
              Confirm and save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={missingAliasDialogOpen} onOpenChange={setMissingAliasDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>No matching course code found</DialogTitle>
            <DialogDescription>
              The legacy code you entered is not in your current curriculum. Please double-check the code and try again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button size="sm" className="h-9 text-sm" onClick={() => setMissingAliasDialogOpen(false)}>Got it</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={aliasListOpen} onOpenChange={setAliasListOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Saved course code aliases</DialogTitle>
            <DialogDescription>Legacy codes currently mapped to your active curriculum.</DialogDescription>
          </DialogHeader>
          <div className="max-h-80 overflow-y-auto space-y-2">
            {aliasEntries.length === 0 ? (
              <p className="text-sm text-muted-foreground">No aliases saved yet.</p>
            ) : (
              aliasEntries.map(({ legacy, canonical, displayAlias }) => (
                <div
                  key={`${legacy}-${canonical}`}
                  className="flex items-center justify-between rounded border border-border/60 px-3 py-2 text-sm"
                >
                  <div className="flex flex-col">
                    <span className="text-muted-foreground">Legacy</span>
                    <span className="font-semibold">{legacy}</span>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  <div className="flex flex-col text-right">
                    <span className="text-muted-foreground">Current</span>
                    <span className="font-semibold">{canonical}</span>
                  </div>
                  <div className="flex items-center gap-2 ml-3">
                    <div className="flex flex-col text-xs text-muted-foreground">
                      <span>Display new code</span>
                      <span>{displayAlias ? "On" : "Off"}</span>
                    </div>
                    <Switch
                      checked={displayAlias}
                      onCheckedChange={(checked) => onToggleAliasDisplay(legacy, checked)}
                      aria-label={`Toggle display for alias ${legacy}`}
                    />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="ml-2"
                    onClick={() => onRemoveAlias(legacy)}
                    aria-label={`Remove alias ${legacy}`}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))
            )}
          </div>
          <DialogFooter>
            <Button size="sm" className="h-9 text-sm" variant="outline" onClick={() => setAliasListOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

// Update the OverallProgress component to show courses instead of credits
const AnimatedLinearBar = ({
  value,
  gradient,
  className,
}: {
  value: number
  gradient: string
  className?: string
}) => {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0))

  return (
    <motion.div
      className={cn("h-full rounded-full will-change-[width]", className)}
      style={{ background: gradient }}
      initial={{ width: "0%" }}
      animate={{ width: `${clamped}%` }}
      transition={{ duration: 0.7, ease: "easeOut" }}
    />
  )
}

const OverallProgress = ({
  overallProgress,
  program,
  progressByYear,
  progressByTerm,
  courses,
  isFloating,
}: OverallProgressProps) => {
  const [expandedYears, setExpandedYears] = useState<{ [key: number]: boolean }>({})
  const [showStatusNote, setShowStatusNote] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [isProgramHover, setIsProgramHover] = useState(false)

  useEffect(() => {
    try {
      setShowStatusNote(window.localStorage.getItem(STATUS_NOTE_DISMISSED_STORAGE_KEY) !== "true")
    } catch (error) {
      console.error("Failed to load course status note dismissal preference:", error)
      setShowStatusNote(true)
    }
  }, [])

  const dismissStatusNote = () => {
    setShowStatusNote(false)
    try {
      window.localStorage.setItem(STATUS_NOTE_DISMISSED_STORAGE_KEY, "true")
    } catch (error) {
      console.error("Failed to save course status note dismissal preference:", error)
    }
  }

  const totalCredits = courses.reduce((total, course) => total + Number(course.credits || 0), 0)
  const completedCredits = courses.reduce(
    (total, course) => total + (course.status === "passed" ? Number(course.credits || 0) : 0),
    0,
  )
  const activeCredits = courses.reduce(
    (total, course) => total + (course.status === "active" ? Number(course.credits || 0) : 0),
    0,
  )
  const pendingCredits = courses.reduce(
    (total, course) => total + (course.status === "pending" ? Number(course.credits || 0) : 0),
    0,
  )

  const toggleYearExpansion = (year: number) => {
    setExpandedYears((prev) => ({
      ...prev,
      [year]: !prev[year],
    }))
  }

  // Get courses by year and term
  const getCoursesByYearAndTerm = (year: number, term?: string) => {
    return courses.filter((course) => course.year === year && (term ? course.term === term : true))
  }
  const showDetailsAction = isProgramHover || detailsOpen
  const programLabel = program.trim() || "Program not set"

  return (
    <Popover open={detailsOpen} onOpenChange={setDetailsOpen}>
      <div
        className={cn(
          "@container h-full rounded-lg border border-slate-200/80 bg-white p-4 shadow-sm transition-all duration-300 ease-in-out dark:border-slate-700/80 dark:bg-gray-800",
          isFloating &&
            "floating-progress-glass border-white/70 bg-white/75 shadow-xl backdrop-blur-md backdrop-saturate-150 dark:border-white/10 dark:bg-gray-900/75",
        )}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex min-w-0 items-center gap-2 text-base font-semibold leading-none">
            <ChartColumnIncreasing className="h-4.5 w-4.5 shrink-0" />
            <span className="truncate">Overall Program Progress</span>
          </h2>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={`${detailsOpen ? "Hide" : "Show"} detailed progress for ${programLabel}`}
              aria-expanded={detailsOpen}
              onMouseEnter={() => setIsProgramHover(true)}
              onMouseLeave={() => setIsProgramHover(false)}
              onFocus={() => setIsProgramHover(true)}
              onBlur={() => setIsProgramHover(false)}
              className="relative h-8 min-w-[10rem] max-w-[52%] shrink-0 overflow-hidden border-slate-200 bg-slate-50 px-2.5 text-[11px] font-medium text-slate-700 !transition-[transform,translate,border-color,background-color,color,box-shadow] !duration-150 !ease-out hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 hover:shadow-sm focus-visible:-translate-y-0.5 active:translate-y-0 motion-reduce:hover:translate-y-0 motion-reduce:focus-visible:translate-y-0 motion-reduce:!transition-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-700 dark:hover:bg-blue-900/30 dark:hover:text-blue-200"
            >
              <span className={cn(
                "block truncate !transition-[opacity,transform,translate,scale] !duration-150 !ease-out motion-reduce:translate-y-0 motion-reduce:scale-100 motion-reduce:!transition-none",
                showDetailsAction
                  ? "-translate-y-1 scale-[0.98] opacity-0"
                  : "translate-y-0 scale-100 opacity-100",
              )}>
                {programLabel}
              </span>
              <span className={cn(
                "pointer-events-none absolute inset-0 inline-flex items-center justify-center gap-1 px-2 !transition-[opacity,transform,translate,scale] !duration-150 !ease-out motion-reduce:translate-y-0 motion-reduce:scale-100 motion-reduce:!transition-none",
                showDetailsAction
                  ? "translate-y-0 scale-100 opacity-100"
                  : "translate-y-1 scale-[0.98] opacity-0",
              )}>
                <Eye className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {detailsOpen ? "Hide Detailed Progress" : "Show Detailed Progress"}
                </span>
              </span>
            </Button>
          </PopoverTrigger>
        </div>

      <div className="mb-3 flex items-center gap-3">
        <Progress
          value={overallProgress.percentage}
          aria-label="Overall program progress"
          className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
          style={{ backgroundImage: "none" }}
        >
          <AnimatedLinearBar value={overallProgress.percentage} gradient="linear-gradient(90deg, #10b981 0%, #34d399 100%)" />
        </Progress>
        <p className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">{overallProgress.percentage}% Complete</p>
      </div>

      <div className="grid grid-cols-2 gap-2 @lg:grid-cols-4 lg:grid-cols-4">
        <div className="min-w-0 rounded-md border border-emerald-500/25 bg-emerald-500/[0.06] p-2.5 dark:bg-emerald-500/[0.08]">
          <p className="truncate text-[11px] font-medium text-emerald-700 dark:text-emerald-300">Completed</p>
          <p className="mt-1 text-lg font-semibold leading-none tabular-nums text-emerald-800 dark:text-emerald-200">{overallProgress.passed}</p>
          <p className="mt-1 text-[11px] text-emerald-700/80 dark:text-emerald-300/80">{completedCredits} Credits</p>
        </div>
        <div className="min-w-0 rounded-md border border-blue-500/25 bg-blue-500/[0.06] p-2.5 dark:bg-blue-500/[0.08]">
          <p className="truncate text-[11px] font-medium text-blue-700 dark:text-blue-300">Active</p>
          <p className="mt-1 text-lg font-semibold leading-none tabular-nums text-blue-800 dark:text-blue-200">{overallProgress.active}</p>
          <p className="mt-1 text-[11px] text-blue-700/80 dark:text-blue-300/80">{activeCredits} Credits</p>
        </div>
        <div className="min-w-0 rounded-md border border-amber-500/25 bg-amber-500/[0.06] p-2.5 dark:bg-amber-500/[0.08]">
          <p className="truncate text-[11px] font-medium text-amber-700 dark:text-amber-300">Pending</p>
          <p className="mt-1 text-lg font-semibold leading-none tabular-nums text-amber-800 dark:text-amber-200">{overallProgress.pending}</p>
          <p className="mt-1 text-[11px] text-amber-700/80 dark:text-amber-300/80">{pendingCredits} Credits</p>
        </div>
        <div className="min-w-0 rounded-md border border-slate-300/80 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/80">
          <p className="truncate text-[11px] font-medium text-muted-foreground">Total</p>
          <p className="mt-1 truncate text-base font-semibold leading-tight tabular-nums">{overallProgress.total} Courses</p>
          <p className="mt-1 text-[11px] text-muted-foreground">{totalCredits} Credits</p>
        </div>
      </div>

      <PopoverContent
        align="end"
        side="bottom"
        sideOffset={8}
        collisionPadding={8}
        className="z-[20010] w-[min(42rem,calc(100vw-2rem))] overflow-y-auto p-4 sm:p-5"
        style={{ maxHeight: "min(75vh, 42rem, var(--radix-popover-content-available-height, 75vh))" }}
      >
        <div className="space-y-5">
          <div className="border-b border-slate-200 pb-3 dark:border-slate-700">
            <h3 className="text-base font-semibold">Detailed Progress</h3>
            <p className="mt-1 text-xs text-muted-foreground">{programLabel}</p>
          </div>

            {/* Year Progress */}
            <div>
              <h4 className="text-md font-medium mb-3">Progress by Year</h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {Object.entries(progressByYear).map(([year, stats]) => {
                  const yearNum = Number(year)
                  const yearCourses = getCoursesByYearAndTerm(yearNum)
                  const activeCourses = yearCourses.filter((c) => c.status === "active")
                  const pendingCourses = yearCourses.filter((c) => c.status === "pending")

                  return (
                    <div key={year} className="bg-gray-50 dark:bg-gray-800 p-3 rounded-lg text-center">
                      <CircularProgress
                        value={stats.percentage}
                        size={80}
                        strokeWidth={8}
                        color={stats.percentage === 100 ? "#10b981" : "#3b82f6"}
                        className="mb-2"
                      />
                      <p className="font-medium">Year {year}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {stats.passed}/{stats.total} courses
                      </p>
                      <Button variant="ghost" size="sm" onClick={() => toggleYearExpansion(yearNum)} className="mt-2">
                        {expandedYears[yearNum] ? "Hide Terms" : "Show Terms"}
                      </Button>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Term Progress (Animated per-year expand/collapse) */}
            <AnimatePresence initial={false}>
              {Object.entries(progressByYear).map(([year]) => {
                const yearNum = Number(year)
                if (!expandedYears[yearNum]) return null

                return (
                  <motion.div
                    key={`terms-${year}`}
                    initial={{ height: 0, opacity: 0, y: -6 }}
                    animate={{ height: "auto", opacity: 1, y: 0 }}
                    exit={{ height: 0, opacity: 0, y: -6 }}
                    transition={{ duration: 0.25, ease: "easeInOut" }}
                    className="overflow-hidden"
                  >
                    <div className="mb-6 bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                      <h4 className="text-md font-medium mb-3">Progress by Term - Year {year}</h4>
                      <div className="space-y-4">
                        {Object.entries(progressByTerm[yearNum] || {}).map(([term, stats]) => {
                          const termCourses = getCoursesByYearAndTerm(yearNum, term)
                          const activeCourses = termCourses.filter((c) => c.status === "active")
                          const pendingCourses = termCourses.filter((c) => c.status === "pending")

                          return (
                            <div key={`${year}-${term}`} className="bg-white dark:bg-gray-700 p-3 rounded-lg">
                              <div className="flex items-center gap-3">
                                <CircularProgress
                                  value={stats.percentage}
                                  size={60}
                                  strokeWidth={6}
                                  color={stats.percentage === 100 ? "#10b981" : "#3b82f6"}
                                />
                                <div className="flex-grow">
                                  <p className="font-medium">{term}</p>
                                  <p className="text-xs text-gray-500 dark:text-gray-400">
                                    {stats.passed}/{stats.total} courses
                                  </p>

                                  <div className="mt-2 text-xs">
                                    {stats.percentage === 100 ? (
                                      <p className="text-green-600 dark:text-green-400">All courses completed!</p>
                                    ) : (
                                      <div>
                                        {activeCourses.length > 0 && (
                                          <p className="text-blue-600 dark:text-blue-400">
                                            Active: {activeCourses.map((c) => c.code).join(", ")}
                                          </p>
                                        )}
                                        {pendingCourses.length > 0 && (
                                          <p className="text-yellow-600 dark:text-yellow-400">
                                            Pending: {pendingCourses.map((c) => c.code).join(", ")}
                                          </p>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </motion.div>
                )
              })}
            </AnimatePresence>
        </div>
      </PopoverContent>

      {/* Note about course status persistence */}
      <AnimatePresence initial={false}>
        {!isFloating && showStatusNote ? (
          <motion.div
            key="overall-progress-note"
            initial={{ height: 0, opacity: 0, y: -6, marginTop: 0 }}
            animate={{ height: "auto", opacity: 1, y: 0, marginTop: 16 }}
            exit={{ height: 0, opacity: 0, y: -6, marginTop: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="status-note-attention flex items-start gap-2 rounded-md border border-blue-200 bg-blue-50 p-3 pr-2 text-xs leading-relaxed text-blue-800 dark:border-blue-800 dark:bg-blue-900/20 dark:text-blue-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="min-w-0 flex-1">
                  <strong>Note:</strong> Course statuses are saved to your browser's local storage. After marking courses
                  as "Active", use the "Go to Schedule Maker" button to see available sections for your active courses.
              </p>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Dismiss course status note"
                className="relative -mr-1 -mt-1 h-7 w-7 shrink-0 text-blue-800 hover:bg-blue-100 dark:text-blue-200 dark:hover:bg-blue-900/50"
                onClick={dismissStatusNote}
              >
                <X className="h-4 w-4" />
                <span className="pointer-fine:hidden absolute left-1/2 top-1/2 size-[max(100%,3rem)] -translate-x-1/2 -translate-y-1/2" aria-hidden="true" />
              </Button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
      </div>
    </Popover>
  )
}

// --- Save/Load Progress Controls (Simplified) ---
const SaveLoadControls = ({
  saveProgress,
  downloadProgress,
  saveMessage,
  triggerUploadDialog,
  triggerCurriculumDialog,
  setCourses,
  setSaveMessage,
  onImportSuccessPrompt,
}: SaveLoadControlsProps) => {
  const saveFeedbackTimerRef = useRef<number | null>(null)
  const [highlightImport, setHighlightImport] = useState(false)
  const [resetDialogOpen, setResetDialogOpen] = useState(false)
  const [showSavedNow, setShowSavedNow] = useState(false)

  // Highlight Import when navigated with #import hash.
  useEffect(() => {
    try {
      const hash = typeof window !== 'undefined' ? window.location.hash : ""
      if (hash === "#import" || hash === "#import-curriculum") {
        setTimeout(() => {
          const el = document.getElementById("import-curriculum")
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "center" })
          }
          setHighlightImport(true)
          setTimeout(() => setHighlightImport(false), 2200)
        }, 120)
      }
    } catch {}
  }, [])

  const resetAllToPending = () => {
    setCourses((prevCourses: Course[]) => {
      const resetCourses = prevCourses.map((course: Course) => ({
        ...course,
        status: "pending" as CourseStatus,
        lastTaken: null,
        gradeAttempts: [],
      }))
      saveCourseStatuses(resetCourses)
      return resetCourses
    })
    setActionHistory([])
    setSaveMessage("All course progress has been reset")
    setTimeout(() => setSaveMessage(null), 3000)
  }

  const confirmResetAll = () => {
    resetAllToPending()
    setResetDialogOpen(false)
  }

  const handleSaveNow = () => {
    saveProgress()
    setShowSavedNow(true)
    if (saveFeedbackTimerRef.current) {
      window.clearTimeout(saveFeedbackTimerRef.current)
    }
    saveFeedbackTimerRef.current = window.setTimeout(() => {
      setShowSavedNow(false)
      saveFeedbackTimerRef.current = null
    }, 2200)
  }

  useEffect(() => {
    return () => {
      if (saveFeedbackTimerRef.current) {
        window.clearTimeout(saveFeedbackTimerRef.current)
      }
    }
  }, [])

  return (
    <>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md space-y-3">
          <h2 className="text-base font-semibold">Save & Load Progress</h2>

          <div className="space-y-2">
            <div className="flex flex-col gap-3 rounded-md border border-border/60 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium">Save Progress</p>
                <p className="text-xs text-muted-foreground">Store your latest course statuses in this browser.</p>
              </div>
              <Button size="sm" onClick={handleSaveNow} className="h-9 text-sm gap-2 sm:min-w-[170px]">
                <AnimatePresence mode="wait" initial={false}>
                  {showSavedNow ? (
                    <motion.span
                      key="saved"
                      className="inline-flex items-center gap-2"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                    >
                      <CheckCircle className="h-4 w-4" />
                      Saved just now.
                    </motion.span>
                  ) : (
                    <motion.span
                      key="default"
                      className="inline-flex items-center gap-2"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                    >
                      <Save className="h-4 w-4" />
                      Save now
                    </motion.span>
                  )}
                </AnimatePresence>
              </Button>
            </div>

            <div className="flex flex-col gap-3 rounded-md border border-border/60 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium">Download Backup</p>
                <p className="text-xs text-muted-foreground">Export your progress file so you can keep a manual backup.</p>
              </div>
              <Button size="sm" variant="outline" onClick={downloadProgress} className="h-9 text-sm gap-2 sm:min-w-[170px]">
                <Download className="h-4 w-4" />
                Download
              </Button>
            </div>

            <div className="flex flex-col gap-3 rounded-md border border-border/60 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium">Upload Backup</p>
                <p className="text-xs text-muted-foreground">Restore your saved progress from a downloaded backup file.</p>
              </div>
              <Button size="sm" onClick={triggerUploadDialog} className="h-9 text-sm gap-2 sm:min-w-[170px] bg-green-600 hover:bg-green-700">
                <Upload className="h-4 w-4" />
                Upload
              </Button>
            </div>

            <div
              id="import-curriculum"
              className={cn(
                "flex flex-col gap-3 rounded-md border border-border/60 p-3 transition-all sm:flex-row sm:items-center sm:justify-between",
                highlightImport && "ring-2 ring-indigo-300",
              )}
            >
              <div>
                <p className="text-sm font-medium">Import Curriculum (HTML)</p>
                <p className="text-xs text-muted-foreground">Load courses from a curriculum HTML file before tracking statuses.</p>
              </div>
              <Button
                size="sm"
                onClick={triggerCurriculumDialog}
                className={cn("h-9 text-sm gap-2 sm:min-w-[170px] bg-indigo-600 hover:bg-indigo-700", highlightImport && "scale-[1.02]")}
              >
                <Upload className="h-4 w-4" />
                Choose file
              </Button>
            </div>

            <div className="pt-1 border-t border-border/60">
              <div className="mt-2 flex flex-col gap-3 rounded-md border border-red-200/70 p-3 dark:border-red-900/50 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-red-700 dark:text-red-300">Reset All Progress</p>
                  <p className="text-xs text-muted-foreground">Set every course back to pending and clear recorded attempts.</p>
                </div>
                <Button
                  size="sm"
                  onClick={() => setResetDialogOpen(true)}
                  variant="destructive"
                  className="h-9 text-sm gap-2 sm:min-w-[170px]"
                >
                  <RefreshCw className="h-4 w-4" />
                  Reset all
                </Button>
              </div>
            </div>
          </div>

          {saveMessage && (
            <Alert className="mt-3 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Status</AlertTitle>
              <AlertDescription>{saveMessage}</AlertDescription>
            </Alert>
          )}
        </div>

      <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset All Course Progress?</DialogTitle>
          <DialogDescription>
            This will set every course back to <span className="font-semibold">pending</span> and overwrite any saved
            statuses in your browser.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button size="sm" className="h-9 text-sm" variant="outline" onClick={() => setResetDialogOpen(false)}>
            Keep Current Progress
          </Button>
          <Button size="sm" className="h-9 text-sm" variant="destructive" onClick={confirmResetAll}>
            Reset Everything
          </Button>
        </DialogFooter>
      </DialogContent>
      </Dialog>
    </>
  )
}

// --- Academic Timeline (Simplified) ---
const AcademicTimeline = ({
  startYear,
  handleStartYearChange,
  expectedGraduation,
  currentYearLevel,
  onCurrentYearLevelChange,
  currentTerm,
  onCurrentTermChange,
  yearLevelOptions,
  activeCourseCount,
  onMarkActiveCourse,
}: AcademicTimelineProps) => {
  const [inputValue, setInputValue] = useState<string>(String(startYear))
  const [startYearOpen, setStartYearOpen] = useState(false)

  // Keep local input in sync with prop changes
  useEffect(() => {
    setInputValue(String(startYear))
  }, [startYear])

  const cardClassName =
    "h-full rounded-lg border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-700/80 dark:bg-gray-800/95"
  const heading = (
    <div className="mb-5 flex items-center gap-2">
      <h2 className="flex items-center gap-2 text-base font-semibold leading-none">
        <GraduationCap className="h-4.5 w-4.5" />
        Academic Timeline
      </h2>
    </div>
  )

  if (yearLevelOptions === null) {
    return (
      <div className={cn(cardClassName, "flex flex-col")}>
        {heading}
        <div role="status" className="flex flex-1 items-center justify-center gap-3 text-sm text-muted-foreground">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
            <RefreshCw className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          </span>
          <div>
            <p className="font-medium text-foreground">Checking your Academic Planner...</p>
            <p className="mt-0.5 text-xs">Getting your saved timeline ready.</p>
          </div>
        </div>
      </div>
    )
  }

  const hasPlannerTimeline = yearLevelOptions.length > 0
  const timelineYears = hasPlannerTimeline ? yearLevelOptions : [1, 2, 3, 4]
  const expectedYearMatch = hasPlannerTimeline ? expectedGraduation.match(/\b(?:19|20)\d{2}\b/) : null
  const graduationYear = expectedYearMatch ? Number(expectedYearMatch[0]) : startYear + timelineYears.length
  const currentYearIndex = timelineYears.indexOf(currentYearLevel)
  const nodeCount = timelineYears.length + 2
  const trackInset = `${50 / nodeCount}%`
  const progressRatio = currentYearIndex < 0 ? 0 : (currentYearIndex + 1) / (timelineYears.length + 1)
  const canSetUpPlanner = activeCourseCount > 0
  const parsedStartYear = Number(inputValue)
  const isStartYearValid =
    /^\d{4}$/.test(inputValue) && Number.isInteger(parsedStartYear) && parsedStartYear >= 2000 && parsedStartYear <= 2100

  const commitStartYear = () => {
    if (!isStartYearValid) return
    handleStartYearChange(String(parsedStartYear))
    setInputValue(String(parsedStartYear))
    setStartYearOpen(false)
  }

  return (
    <div className={cn(cardClassName, "relative")}>
      {heading}

      <div className={cn("relative", !hasPlannerTimeline && "min-h-[9.5rem]")}>
        <div
          aria-hidden={!hasPlannerTimeline}
          className={cn(
            "relative",
            !hasPlannerTimeline && "pointer-events-none select-none translate-y-8 opacity-60",
            hasPlannerTimeline && "translate-y-4",
          )}
        >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[0.6rem] h-0.5 rounded-full bg-slate-200 dark:bg-slate-700"
          style={{ left: trackInset, right: trackInset }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[0.6rem] h-0.5 origin-left rounded-full bg-emerald-500 transition-transform duration-300 ease-out motion-reduce:transition-none"
          style={{
            left: trackInset,
            right: trackInset,
            transform: `scaleX(${progressRatio})`,
          }}
        />

        <div className="relative z-10 flex items-start" role="group" aria-label="Academic year milestones">
          <div className="flex min-w-0 flex-1 flex-col items-center text-center">
            <Popover
              open={startYearOpen}
              onOpenChange={(open) => {
                setStartYearOpen(open)
                if (!open) setInputValue(String(startYear))
              }}
            >
              <PopoverTrigger asChild>
                <button
                  type="button"
                  disabled={!hasPlannerTimeline}
                  aria-label={`Edit starting year, currently ${startYear}`}
                  className="flex min-w-0 flex-col items-center rounded-md px-1 text-xs leading-tight text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 motion-reduce:transition-none"
                >
                  <span className="mb-2 flex h-5 items-center justify-center">
                    <span className="size-3 rounded-full border-2 border-blue-400 bg-white dark:border-blue-300 dark:bg-slate-900" />
                  </span>
                  <span className="font-semibold text-foreground">{startYear}</span>
                  <span className="mt-0.5 max-w-full break-words">Starting Year</span>
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" side="bottom" className="z-[14000] w-64 space-y-3 p-3">
                <div>
                  <Label htmlFor="timeline-start-year" className="text-sm font-medium">Starting Year</Label>
                  <Input
                    id="timeline-start-year"
                    name="timeline-start-year"
                    type="number"
                    min={2000}
                    max={2100}
                    step={1}
                    value={inputValue}
                    onChange={(event) => setInputValue(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault()
                        commitStartYear()
                      }
                    }}
                    className="mt-1 h-9 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 text-xs"
                    onClick={() => setStartYearOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={commitStartYear}
                    disabled={!isStartYearValid}
                  >
                    Save year
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
          </div>

          {timelineYears.map((year) => {
            const isCurrentYear = year === currentYearLevel

            return (
              <div key={year} className="flex min-w-0 flex-1 flex-col items-center">
                <button
                  type="button"
                  disabled={!hasPlannerTimeline}
                  aria-pressed={isCurrentYear}
                  aria-label={`Set current year to Year ${year}`}
                  onClick={() => onCurrentYearLevelChange(year)}
                  className="flex w-full min-w-0 flex-col items-center rounded-md px-1 text-xs leading-tight outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 motion-reduce:transition-none"
                >
                  <span className="mb-2 flex h-5 items-center justify-center">
                    <span
                      className={cn(
                        "size-3 rounded-full border-2 transition-colors motion-reduce:transition-none",
                        isCurrentYear
                          ? "border-emerald-500 bg-emerald-500 ring-4 ring-emerald-500/20"
                          : "border-slate-400 bg-white dark:border-slate-500 dark:bg-slate-900",
                      )}
                    />
                  </span>
                  <span
                    className={cn(
                      "max-w-full whitespace-nowrap rounded-full px-0.5 py-1 text-xs font-medium sm:px-2",
                      isCurrentYear
                        ? "bg-emerald-600 text-white shadow-sm dark:bg-emerald-500 dark:text-slate-950"
                        : "text-muted-foreground",
                    )}
                  >
                    Year {year}
                  </span>
                </button>
                {isCurrentYear && (
                  <Select
                    value={currentTerm}
                    onValueChange={(value: TermName) => onCurrentTermChange(value)}
                    disabled={!hasPlannerTimeline}
                  >
                    <SelectTrigger
                      id="timeline-term"
                      aria-label="Current term"
                      className="mt-2 flex h-7 w-[5rem] cursor-pointer flex-col items-center justify-center gap-0 rounded-full border-transparent bg-emerald-600 px-2 py-1 text-center text-xs font-medium leading-none text-white hover:bg-emerald-700 focus:ring-emerald-500 [&>svg]:hidden dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                    >
                      <SelectValue placeholder="Term" />
                    </SelectTrigger>
                    <SelectContent className="z-[14000]" position="popper">
                      {TERM_SEQUENCE.map((term) => (
                        <SelectItem key={term} value={term}>
                          {term}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )
          })}

          <div className="flex min-w-0 flex-1 flex-col items-center text-center">
            <Button
              asChild
              variant="ghost"
              className="h-auto min-w-0 flex-1 flex-col gap-0 whitespace-normal rounded-md px-1 py-0 text-center text-xs leading-tight text-muted-foreground hover:bg-transparent hover:text-foreground"
            >
              <Link
                href="/academic-planner"
                aria-label={`Expected graduation ${graduationYear}; open Academic Planner`}
                tabIndex={hasPlannerTimeline ? 0 : -1}
              >
                <span className="mb-2 flex h-5 items-center justify-center">
                  <span className="flex size-6 items-center justify-center rounded-full border border-blue-400 bg-blue-50 text-blue-700 dark:border-blue-300 dark:bg-blue-950 dark:text-blue-200">
                    <GraduationCap className="h-4 w-4 shrink-0" />
                  </span>
                </span>
                <span className="font-semibold text-foreground">{graduationYear}</span>
                <span className="mt-0.5 max-w-full break-words text-center">Expected Graduation</span>
              </Link>
            </Button>
          </div>
        </div>
        </div>
        {!hasPlannerTimeline && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded-md bg-white/25 p-2 backdrop-blur-[2px] dark:bg-gray-900/25">
            <div className="w-full max-w-sm rounded-md border border-slate-200/80 bg-white/65 p-3 text-center shadow-sm dark:border-slate-700/80 dark:bg-gray-800/65">
              <p className="text-sm font-semibold text-foreground">
                Set up your Academic Planner to show your timeline.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {canSetUpPlanner
                  ? `${activeCourseCount} active ${activeCourseCount === 1 ? "course is" : "courses are"} ready for planning.`
                  : "Mark at least one course as Active to unlock planner setup."}
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8"
                  onClick={onMarkActiveCourse}
                >
                  {canSetUpPlanner ? "View courses" : "Mark a course Active"}
                </Button>
                {canSetUpPlanner ? (
                  <Button asChild size="sm" className="h-8">
                    <Link href="/academic-planner">
                      <GraduationCap className="mr-1.5 h-4 w-4" />
                      Set up Academic Planner
                    </Link>
                  </Button>
                ) : (
                  <Button type="button" size="sm" className="h-8" disabled>
                    Set up Academic Planner
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

      </div>

    </div>
  )
}

// --- Main Component ---

export default function CourseTracker() {
  const prefersReducedMotion = useReducedMotion()
  const [courses, setCourses] = useState<Course[]>(() => hydrateCourses(initialCourses as unknown as Course[]))
  const [searchTerm, setSearchTerm] = useState("")
  const [courseYearFilter, setCourseYearFilter] = useState<number | "all">("all")
  const [courseTermFilter, setCourseTermFilter] = useState<TermName | "all">("all")
  const [courseCodeAliases, setCourseCodeAliases] = useState<
    Record<string, string | { canonical: string; displayAlias?: boolean }>
  >({})
  const [filterStatus, setFilterStatus] = useState<CourseStatus | "all" | "future">("all")
  const [openYears, setOpenYears] = useState<{ [key: number]: boolean }>({})
  const [openTerms, setOpenTerms] = useState<Record<string, boolean>>({})
  const [groupOpensInitialized, setGroupOpensInitialized] = useState(false)
  const [expandedCourseId, setExpandedCourseId] = useState<string | null>(null) // Track expanded card
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<"card" | "table">("card")
  const [startYear, setStartYear] = useState<number>(new Date().getFullYear())
  const [expectedGraduationLabel, setExpectedGraduationLabel] = useState<string>("N/A")
  const [plannerTimelineYears, setPlannerTimelineYears] = useState<number[] | null>(null)
  const [gamificationState, setGamificationState] = useState<GamificationState>({ xp: 0, unlockedBadges: [] })
  const [rewardOverlay, setRewardOverlay] = useState<RewardOverlayState | null>(null)
  const [rewardStage, setRewardStage] = useState<"old" | "unlock" | "new">("new")
  const [levelStages, setLevelStages] = useState<LevelStage[]>([])
  const [levelStageIndex, setLevelStageIndex] = useState(0)
  const [rewardQueue, setRewardQueue] = useState<RewardStep[]>([])
  const [rewardStepIndex, setRewardStepIndex] = useState(0)
  const [profileState, setProfileState] = useState<ProfileState>({
    name: "",
    program: "",
    year: 1,
    expectedGraduation: null,
    cardColor: DEFAULT_PROFILE_CARD_COLOR,
  })
  const [profileHydrated, setProfileHydrated] = useState(false)
  const [currentYearLevel, setCurrentYearLevel] = useState(1)
  const [currentTerm, setCurrentTerm] = useState<TermName>("Term 1")
  const [maxYearLevelOption, setMaxYearLevelOption] = useState(4)
  const { theme } = useTheme()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const curriculumFileInputRef = useRef<HTMLInputElement>(null)
  const [feedbackDialogOpen, setFeedbackDialogOpen] = useState(false)
  const [utilityDialogOpen, setUtilityDialogOpen] = useState(false)
  const [gradeImportRunning, setGradeImportRunning] = useState(false)
  const [gradeImportFetchedSuccess, setGradeImportFetchedSuccess] = useState(false)
  const [gradeImportStartedAt, setGradeImportStartedAt] = useState(0)
  const [gradeImportError, setGradeImportError] = useState<string | null>(null)
  const [gradeImportSummaryOpen, setGradeImportSummaryOpen] = useState(false)
  const [gradeImportSummary, setGradeImportSummary] = useState<{
    extracted: number
    matched: number
    unmatched: number
    runId: string
  } | null>(null)
  const [gradeImportSummaryPendingAfterReward, setGradeImportSummaryPendingAfterReward] = useState(false)
  const [gradeImportBaseStartYear, setGradeImportBaseStartYear] = useState<number | null>(null)
  const [gradeImportExtractedAttempts, setGradeImportExtractedAttempts] = useState<ImportedGradeAttempt[]>([])
  const [unmatchedGradeGroups, setUnmatchedGradeGroups] = useState<UnmatchedGradeGroup[]>([])
  const [unmatchedGradeMapping, setUnmatchedGradeMapping] = useState<Record<string, string>>({})
  const [activeUnmatchedMappingPicker, setActiveUnmatchedMappingPicker] = useState<string | null>(null)
  const [unmatchedGradeSearch, setUnmatchedGradeSearch] = useState<Record<string, string>>({})
  const [gradeImportSoundEnabled, setGradeImportSoundEnabled] = useState(true)
  const [unmappedRewardsWarningOpen, setUnmappedRewardsWarningOpen] = useState(false)
  const [pendingUnmappedRewardsWarning, setPendingUnmappedRewardsWarning] = useState(false)
  const [importSuccessPrompt, setImportSuccessPrompt] = useState<{ title: string; description: string } | null>(null)
  const [rewardOverlayDeferred, setRewardOverlayDeferred] = useState(false)
  const [autoImportRewardDeferred, setAutoImportRewardDeferred] = useState(false)
  const progressCardRef = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)
  const [showJumpButton, setShowJumpButton] = useState(false)
  const [isBottomNavVisible, setIsBottomNavVisible] = useState(false)
  const bottomNavigationRef = useRef<HTMLDivElement | null>(null)
  const [isProgressSticky, setIsProgressSticky] = useState(false)
  const isProgressStickyRef = useRef(false)
  const progressReturnAnimatingRef = useRef(false)
  const lastProgressCardTopRef = useRef<number | null>(null)
  const progressReturnTimeoutRef = useRef<number | null>(null)
  const progressCardSourceRectRef = useRef<{
    left: number
    top: number
    width: number
    height: number
  } | null>(null)
  const [progressCardSourceRect, setProgressCardSourceRect] = useState<{
    left: number
    top: number
    width: number
    height: number
  } | null>(null)
  const floatingProgressTransition = {
    left: { type: "spring" as const, stiffness: 260, damping: 32, mass: 0.85 },
    top: { type: "spring" as const, stiffness: 260, damping: 32, mass: 0.85 },
    width: { type: "spring" as const, stiffness: 260, damping: 32, mass: 0.85 },
    height: { duration: 0.32, ease: "easeOut" as const },
    opacity: { duration: 0.18, ease: "easeOut" as const },
  }
  const [gradeModalCourseId, setGradeModalCourseId] = useState<string | null>(null)
  const [gradeModalForm, setGradeModalForm] = useState<GradeModalFormState>({ year: null, term: null, grade: "" })
  const [gradeModalError, setGradeModalError] = useState<string | null>(null)
  const [pendingGradeReplacement, setPendingGradeReplacement] = useState<
    | {
        courseId: string
        year: number
        term: TermName
        grade: string
        previousGrade: string
      }
    | null
  >(null)
  const [pendingPassDowngrade, setPendingPassDowngrade] = useState<PendingPassDowngrade | null>(null)
  const [transcriptModalOpen, setTranscriptModalOpen] = useState(false)
  const [transcriptStep, setTranscriptStep] = useState<"details" | "review">("details")
  const [transcriptExportMode, setTranscriptExportMode] = useState<TranscriptExportMode>("chronological")
  const [transcriptForm, setTranscriptForm] = useState({ studentName: "", studentNumber: "" })
  const [transcriptError, setTranscriptError] = useState<string | null>(null)
  const transcriptNameInputRef = useRef<HTMLInputElement | null>(null)
  const transcriptNumberInputRef = useRef<HTMLInputElement | null>(null)
  const [noGradesDialogOpen, setNoGradesDialogOpen] = useState(false)
  const [trackerSetupDialogOpen, setTrackerSetupDialogOpen] = useState(false)
  const [setupStartYearInput, setSetupStartYearInput] = useState<string>(() => String(new Date().getFullYear()))
  const [setupYearLevel, setSetupYearLevel] = useState<number>(1)
  const [setupTerm, setSetupTerm] = useState<TermName>("Term 1")
  const [setupError, setSetupError] = useState<string | null>(null)
  const [hasSeenSetupDialog, setHasSeenSetupDialog] = useState(false)
  const [hasSeenNextStepsDialog, setHasSeenNextStepsDialog] = useState(false)
  const [nextStepsDialogOpen, setNextStepsDialogOpen] = useState(false)
  const [nextStepsSlideIndex, setNextStepsSlideIndex] = useState(0)
  const [noProgressDismissed, setNoProgressDismissed] = useState(false)
  const [coursesHydrated, setCoursesHydrated] = useState(false)
  const [preferencesHydrated, setPreferencesHydrated] = useState(false)
  const [setupUploadStatus, setSetupUploadStatus] = useState<{ fileName: string; uploadedAt: number } | null>(null)
  const [actionHistory, setActionHistory] = useState<TrackerActionHistoryEntry[]>([])
  const [historyPopupOpen, setHistoryPopupOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  const scrollToCourses = useCallback(() => {
    const yearsToOpen: Record<number, boolean> = {}
    const termsToOpen: Record<string, boolean> = {}
    courses.forEach((course) => {
      yearsToOpen[course.year] = true
      termsToOpen[`${course.year}::${course.term}`] = true
    })
    setOpenYears(yearsToOpen)
    setOpenTerms(termsToOpen)
    setFilterStatus("all")
    setCourseYearFilter("all")
    setCourseTermFilter("all")
    setSearchTerm("")

    const courseList = document.getElementById("course-display")
    if (!courseList) return
    courseList.scrollIntoView({ behavior: "smooth", block: "start" })
    courseList.focus({ preventScroll: true })
  }, [courses])

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768)
    }
    handleResize()
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [])

  const [prereqDialogState, setPrereqDialogState] = useState<PrerequisiteDialogState | null>(null)
  const [dependentRollbackDialogState, setDependentRollbackDialogState] = useState<DependentRollbackDialogState | null>(null)
  const [bulkPrereqConfirmState, setBulkPrereqConfirmState] = useState<BulkPrereqConfirmState | null>(null)
  const [nextCoursesConfirmState, setNextCoursesConfirmState] = useState<NextCoursesConfirmState | null>(null)
  const [pendingActivationConfirmState, setPendingActivationConfirmState] = useState<PendingActivationConfirmState | null>(null)
  const [dependencyNoticeDismissed, setDependencyNoticeDismissed] = useState(false)
  const yearLevelOptions = useMemo(() => Array.from({ length: maxYearLevelOption }, (_, idx) => idx + 1), [maxYearLevelOption])
  const extendYearOptions = useCallback(() => {
    setMaxYearLevelOption((prev) => prev + 5)
  }, [])

  const completionInitRef = useRef(false)
  const gradeImportHistoryHydratedRef = useRef(false)
  const onboardingGradeHandoffCheckedRef = useRef(false)
  const lastHandledGradeRunIdRef = useRef("")
  const gradeAlertToneRef = useRef<number | null>(null)
  const completedYearsRef = useRef<Set<number>>(new Set())
  const completedTermsRef = useRef<Set<string>>(new Set())
  const overallCompletedRef = useRef(false)
  const overallRainActiveRef = useRef(false)

  const showImportSuccessPrompt = useCallback((details: { title: string; description: string }) => {
    setRewardOverlayDeferred(true)
    setImportSuccessPrompt(details)
  }, [])

  const dismissImportSuccessPrompt = useCallback(() => {
    setImportSuccessPrompt(null)
    setRewardOverlayDeferred(false)
  }, [])

  const shouldDeferRewardOverlay = rewardOverlayDeferred || autoImportRewardDeferred

  const importedAttemptsByTermYear = useMemo(() => {
    const parseStart = (schoolYear: string) => {
      const match = String(schoolYear || "").match(/(20\d{2})\s*[-/]\s*(20\d{2})/)
      if (match) return Number.parseInt(match[1], 10)
      const compact = String(schoolYear || "").match(/(20\d{2})(20\d{2})/)
      if (compact) return Number.parseInt(compact[1], 10)
      const single = String(schoolYear || "").match(/^(20\d{2})$/)
      if (single) return Number.parseInt(single[1], 10)
      return NaN
    }

    const normalizeCodeForLookup = (value: string) => {
      const upper = String(value || "").trim().toUpperCase()
      if (!upper) return ""
      const collapsed = upper.replace(/[^A-Z0-9]/g, "")
      return collapsed.replace(/^([A-Z]+)0+(\d+)$/, "$1$2")
    }

    const courseByCode = new Map<string, Course>()
    const courseById = new Map<string, Course>()
    const addCode = (rawCode: string, course: Course) => {
      const key = normalizeCodeForLookup(rawCode)
      if (!key || courseByCode.has(key)) return
      courseByCode.set(key, course)
    }

    courses.forEach((course) => {
      courseById.set(course.id, course)
      addCode(course.code, course)
      const canonical = resolveCanonicalCourseCode(course.code)
      addCode(canonical, course)
      getAliasesForCanonical(canonical).forEach((alias) => addCode(alias, course))
    })

    const grouped = new Map<
      string,
      {
        schoolYear: string
        termLabel: string
        items: ImportedGradeAttempt[]
        sortKey: number
        totalWeightedGrade: number
        totalUnits: number
        gwaIncludedCount: number
        gwaExcludedCount: number
      }
    >()

    gradeImportExtractedAttempts.forEach((attempt) => {
      const schoolYear = String(attempt.schoolYear || "").trim() || "Unknown School Year"
      const termLabel = String(attempt.portalTermLabel || attempt.term || "Unknown Term").trim() || "Unknown Term"
      const key = `${schoolYear}::${termLabel}`
      const yearStart = parseStart(schoolYear)
      const fallbackSort = Number.isFinite(attempt.chronologicalIndex) ? attempt.chronologicalIndex : 0
      const sortKey = Number.isFinite(yearStart) ? yearStart * 10_000 + fallbackSort : 9_999_999 + fallbackSort

      if (!grouped.has(key)) {
        grouped.set(key, {
          schoolYear,
          termLabel,
          items: [],
          sortKey,
          totalWeightedGrade: 0,
          totalUnits: 0,
          gwaIncludedCount: 0,
          gwaExcludedCount: 0,
        })
      }
      const target = grouped.get(key)
      if (!target) return

      const codeKey = normalizeCodeForLookup(attempt.courseCode)
      const sourceRaw = String(attempt.courseCode || "").trim().toUpperCase()
      const manuallyMappedCourseId = unmatchedGradeMapping[sourceRaw] || (codeKey ? unmatchedGradeMapping[codeKey] : "")
      const matchedCourse = manuallyMappedCourseId
        ? courseById.get(manuallyMappedCourseId)
        : codeKey
          ? courseByCode.get(codeKey)
          : undefined
      const units = Number(matchedCourse?.credits || 0)
      const gradeValue = Number.parseFloat(String(attempt.finalGrade || "").trim())

      if (Number.isFinite(gradeValue) && units > 0) {
        target.totalWeightedGrade += gradeValue * units
        target.totalUnits += units
        target.gwaIncludedCount += 1
      } else {
        target.gwaExcludedCount += 1
      }

      target.items.push(attempt)
      target.sortKey = Math.min(target.sortKey, sortKey)
    })

    return Array.from(grouped.values())
      .sort((a, b) => a.sortKey - b.sortKey)
      .map((group) => ({
        ...group,
        gwa: group.totalUnits > 0 ? group.totalWeightedGrade / group.totalUnits : null,
        items: [...group.items].sort((a, b) => (a.chronologicalIndex || 0) - (b.chronologicalIndex || 0)),
      }))
  }, [courses, gradeImportExtractedAttempts, unmatchedGradeMapping])

  const syncProfileFromStorage = useCallback(() => {
    try {
      const storedProfile = window.localStorage.getItem(PROFILE_STORAGE_KEY)
      if (!storedProfile) return
      const parsed = JSON.parse(storedProfile)
      setProfileState((prev) => ({
        ...prev,
        name: typeof parsed?.name === "string" ? parsed.name : prev.name,
        program: typeof parsed?.program === "string" ? parsed.program : prev.program,
        year: Number.isFinite(parsed?.year) ? parsed.year : prev.year,
        expectedGraduation:
          typeof parsed?.expectedGraduation === "string" || parsed?.expectedGraduation === null
            ? parsed.expectedGraduation
            : prev.expectedGraduation,
        cardColor:
          typeof parsed?.cardColor === "string" && parsed.cardColor.trim().length > 0 ? parsed.cardColor : prev.cardColor,
      }))
    } catch (error) {
      console.error("Failed to sync profile state", error)
    }
  }, [])

  // Hydrate gamification + profile data from localStorage
  useEffect(() => {
    setMounted(true)

    if (typeof window === "undefined") return
    try {
      const stored = window.localStorage.getItem(GAMIFICATION_STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (typeof parsed?.xp === "number" && Array.isArray(parsed?.unlockedBadges)) {
          setGamificationState({ xp: Math.max(0, parsed.xp), unlockedBadges: parsed.unlockedBadges })
        }
      }
      syncProfileFromStorage()
      setProfileHydrated(true)
    } catch (error) {
      console.error("Failed to load gamification/profile state", error)
    }
  }, [syncProfileFromStorage])

  // Persist gamification state
  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      window.localStorage.setItem(GAMIFICATION_STORAGE_KEY, JSON.stringify(gamificationState))
    } catch (error) {
      console.error("Failed to save gamification state", error)
    }
  }, [gamificationState])

  // Persist profile state
  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      if (!profileHydrated) return
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profileState))
    } catch (error) {
      console.error("Failed to save profile state", error)
    }
  }, [profileState, profileHydrated])

  useEffect(() => {
    if (typeof window === "undefined") return
    const handleProfileStorage = (event: StorageEvent) => {
      if (event.key && event.key !== PROFILE_STORAGE_KEY) return
      syncProfileFromStorage()
    }
    window.addEventListener("storage", handleProfileStorage)
    return () => window.removeEventListener("storage", handleProfileStorage)
  }, [syncProfileFromStorage])

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const raw = window.localStorage.getItem(GRADE_IMPORT_HISTORY_STORAGE_KEY)
      if (!raw) {
        gradeImportHistoryHydratedRef.current = true
        return
      }

      const parsed = JSON.parse(raw)
      const summary = parsed?.summary
      const extractedAttempts = Array.isArray(parsed?.extractedAttempts) ? parsed.extractedAttempts : []
      const unmatchedGroups = Array.isArray(parsed?.unmatchedGroups) ? parsed.unmatchedGroups : []
      const unmatchedMapping = parsed?.unmatchedMapping && typeof parsed.unmatchedMapping === "object"
        ? parsed.unmatchedMapping
        : {}

      if (
        summary &&
        typeof summary.runId === "string" &&
        Number.isFinite(summary.extracted) &&
        Number.isFinite(summary.matched) &&
        Number.isFinite(summary.unmatched)
      ) {
        setGradeImportSummary({
          runId: summary.runId,
          extracted: Number(summary.extracted),
          matched: Number(summary.matched),
          unmatched: Number(summary.unmatched),
        })
      }

      setGradeImportExtractedAttempts(extractedAttempts)
      setUnmatchedGradeGroups(unmatchedGroups)
      setUnmatchedGradeMapping(unmatchedMapping)
    } catch (error) {
      console.error("Failed to load grade import history", error)
    } finally {
      gradeImportHistoryHydratedRef.current = true
    }
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    if (!gradeImportHistoryHydratedRef.current) return

    try {
      if (!gradeImportSummary) {
        window.localStorage.removeItem(GRADE_IMPORT_HISTORY_STORAGE_KEY)
        return
      }

      const payload = {
        summary: gradeImportSummary,
        extractedAttempts: gradeImportExtractedAttempts,
        unmatchedGroups: unmatchedGradeGroups,
        unmatchedMapping: unmatchedGradeMapping,
        savedAt: Date.now(),
      }

      window.localStorage.setItem(GRADE_IMPORT_HISTORY_STORAGE_KEY, JSON.stringify(payload))
    } catch (error) {
      console.error("Failed to save grade import history", error)
    }
  }, [gradeImportExtractedAttempts, gradeImportSummary, unmatchedGradeGroups, unmatchedGradeMapping])

  useEffect(() => {
    const hasValue = expectedGraduationLabel && expectedGraduationLabel !== "N/A"
    if (!hasValue) return
    setProfileState((prev) => ({ ...prev, expectedGraduation: expectedGraduationLabel }))
  }, [expectedGraduationLabel])

  useEffect(() => {
    setProfileState((prev) => (prev.year === currentYearLevel ? prev : { ...prev, year: currentYearLevel }))
  }, [currentYearLevel])

  useEffect(() => {
    if (!coursesHydrated) return
    if (shouldDeferRewardOverlay) return

    const years = Array.from(new Set(courses.map((course) => course.year).filter((y): y is number => Number.isFinite(y))))
      .sort((a, b) => a - b)

    const isYearComplete = (year: number) => {
      const yearCourses = courses.filter((course) => course.year === year)
      if (!yearCourses.length) return false
      return yearCourses.every((course) => course.status === "passed")
    }

    const isTermComplete = (year: number, term: TermName) => {
      const termCourses = courses.filter((course) => course.year === year && course.term === term)
      if (!termCourses.length) return false
      return termCourses.every((course) => course.status === "passed")
    }

    const currentCompletedYears = new Set<number>()
    const currentCompletedTerms = new Set<string>()
    // Match the UI: overall progress uses Math.round(), so 100% can be reached
    // even before literally every course is marked passed.
    const overallComplete = courses.length > 0 && calculateProgress(courses).percentage >= 100

    years.forEach((year) => {
      if (isYearComplete(year)) {
        currentCompletedYears.add(year)
        TERM_SEQUENCE.forEach((term) => {
          if (courses.some((c) => c.year === year && c.term === term)) {
            currentCompletedTerms.add(`${year}::${term}`)
          }
        })
      } else {
        TERM_SEQUENCE.forEach((term) => {
          if (isTermComplete(year, term) && courses.some((c) => c.year === year && c.term === term)) {
            currentCompletedTerms.add(`${year}::${term}`)
          }
        })
      }
    })

    if (!completionInitRef.current) {
      completionInitRef.current = true
      completedYearsRef.current = currentCompletedYears
      completedTermsRef.current = currentCompletedTerms
      overallCompletedRef.current = overallComplete
      return
    }

    if (overallComplete && !overallCompletedRef.current && !overallRainActiveRef.current) {
      overallRainActiveRef.current = true
      void fireConfettiRain(5000).finally(() => {
        overallRainActiveRef.current = false
      })
    }

    // Badge + XP bookkeeping
    const targetBadgeIds = new Set<string>()

    currentCompletedTerms.forEach((key) => {
      const [yearStr, term] = key.split("::")
      const year = Number.parseInt(yearStr || "", 10)
      if (!Number.isFinite(year) || !term) return
      targetBadgeIds.add(makeBadgeId("term", year, term as TermName))
    })

    currentCompletedYears.forEach((year) => {
      targetBadgeIds.add(makeBadgeId("year", year))
      TERM_SEQUENCE.forEach((term) => {
        if (courses.some((c) => c.year === year && c.term === term)) {
          targetBadgeIds.add(makeBadgeId("term", year, term))
        }
      })
    })

    const unlockedSet = new Set(gamificationState.unlockedBadges)
    const revokedIds = Array.from(unlockedSet).filter((id) => !targetBadgeIds.has(id))
    const newBadgeIds = Array.from(targetBadgeIds).filter((id) => !unlockedSet.has(id))

    let xpAfterRevocation = gamificationState.xp
    revokedIds.forEach((id) => {
      const meta = getBadgeFromId(id)
      if (!meta) return
      xpAfterRevocation = Math.max(0, xpAfterRevocation - meta.xp)
      unlockedSet.delete(id)
    })

    const xpBase = xpAfterRevocation
    const awards: BadgeMeta[] = []
    let xpAfterAwards = xpBase

    newBadgeIds.forEach((id) => {
      const meta = getBadgeFromId(id)
      if (!meta) return
      awards.push(meta)
      xpAfterAwards += meta.xp
      unlockedSet.add(id)
    })

    const didChange = revokedIds.length > 0 || awards.length > 0
    if (didChange) {
      setGamificationState({ xp: xpAfterAwards, unlockedBadges: Array.from(unlockedSet) })
    }

    if (awards.length) {
      const includesYear = awards.some((award) => award.kind === "year")
      const includesTerm = awards.some((award) => award.kind === "term")
      const cascade = includesYear && includesTerm

      const termOrder = (term?: TermName) => (term ? TERM_SEQUENCE.indexOf(term) : 0)
      const sortedAwards = [...awards].sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === "term" ? -1 : 1
        if (a.kind === "term" && b.kind === "term") {
          if (a.year !== b.year) return a.year - b.year
          return termOrder(a.term) - termOrder(b.term)
        }
        return a.year - b.year
      })

      let runningXp = xpBase
      const steps: RewardStep[] = []
      sortedAwards.forEach((badge) => {
        const stepXpAfter = runningXp + badge.xp
        steps.push({
          badge,
          xpBefore: runningXp,
          xpAfter: stepXpAfter,
          levelBefore: calculateLevelInfo(runningXp),
          levelAfter: calculateLevelInfo(stepXpAfter),
        })
        runningXp = stepXpAfter
      })

      setRewardQueue(steps)
      setRewardStepIndex(0)

      if (includesYear) {
        void fireConfetti("year")
      } else if (includesTerm) {
        void fireConfetti("term")
      }

      const firstStep = steps[0]
      if (firstStep) {
        setLevelStages(buildLevelStages(firstStep.xpBefore, firstStep.xpAfter))
        setLevelStageIndex(0)

        setRewardOverlay({
          open: true,
          badges: [firstStep.badge],
          xpBefore: firstStep.xpBefore,
          xpAfter: firstStep.xpAfter,
          levelBefore: firstStep.levelBefore,
          levelAfter: firstStep.levelAfter,
          cascade,
        })
      }
    }

    completedYearsRef.current = currentCompletedYears
    completedTermsRef.current = currentCompletedTerms
    overallCompletedRef.current = overallComplete
  }, [courses, coursesHydrated, shouldDeferRewardOverlay])

  const scrollToPageTop = useCallback(() => {
    if (typeof window === "undefined") return
    window.scrollTo({ top: 0, behavior: "smooth" })
  }, [])

  const defaultCourseSignature = useMemo(() => {
    return (initialCourses as Course[]).map((course) => course.id).sort().join("|")
  }, [])

  const currentCourseSignature = useMemo(() => {
    return courses.map((course) => course.id).sort().join("|")
  }, [courses])

  const isCustomCurriculum = currentCourseSignature !== defaultCourseSignature

  const dependencyDataAvailable = useMemo(() => {
    if (!courses.length) return false
    const idSet = new Set(courses.map((course) => course.id))
    const hasAnyPrereqs = courses.some((course) => Array.isArray(course.prerequisites) && course.prerequisites.length > 0)
    if (!hasAnyPrereqs) return false
    return courses.every((course) =>
      (Array.isArray(course.prerequisites) ? course.prerequisites : []).every((id) => idSet.has(id)),
    )
  }, [courses])

  const shouldShowDependencyNotice = isCustomCurriculum && !dependencyDataAvailable && !dependencyNoticeDismissed

  const ensureYearOption = useCallback((value: number) => {
    if (!Number.isFinite(value)) return
    setMaxYearLevelOption((prev) => {
      if (value <= prev) return prev
      const nextCeil = Math.ceil(value / 5) * 5
      return Math.max(prev, nextCeil)
    })
  }, [])

  const displayAliasMap = useMemo(() => {
    const map = new Map<string, string>()
    Object.entries(courseCodeAliases || {}).forEach(([legacy, value]) => {
      const canonical = typeof value === "string" ? value : value?.canonical
      const displayAlias = typeof value === "object" && value !== null ? value.displayAlias !== false : true
      if (!canonical) return
      const canonicalResolved = resolveCanonicalCourseCode(canonical)
      // When displayAlias is true, show the canonical (new) code; otherwise show the legacy (old) code.
      map.set(canonicalResolved, displayAlias ? canonicalResolved : legacy.toUpperCase())
    })
    return map
  }, [courseCodeAliases])

  const getDisplayCode = useCallback(
    (code: string) => {
      const canonical = resolveCanonicalCourseCode(code)
      const alias = displayAliasMap.get(canonical)
      return alias ?? canonical
    },
    [displayAliasMap],
  )

  const normalizeAliasState = useCallback(
    (raw: Record<string, unknown> | null | undefined): Record<string, { canonical: string; displayAlias?: boolean }> => {
      if (!raw || typeof raw !== "object") return {}
      const next: Record<string, { canonical: string; displayAlias?: boolean }> = {}
      Object.entries(raw).forEach(([legacy, value]) => {
        if (!legacy) return
        if (typeof value === "string") {
          next[legacy.toUpperCase()] = { canonical: value.toUpperCase(), displayAlias: true }
          return
        }
        if (value && typeof value === "object" && typeof (value as any).canonical === "string") {
          const canonical = (value as any).canonical.toUpperCase()
          const displayAlias = (value as any).displayAlias !== false
          next[legacy.toUpperCase()] = { canonical, displayAlias }
        }
      })
      return next
    },
    [],
  )

  const registerAliasMap = useCallback((aliases: Record<string, string | { canonical: string; displayAlias?: boolean }>) => {
    const mappedEntries = Object.entries(aliases || {})
      .map(([legacy, value]) => {
        const canonical = typeof value === "string" ? value : value?.canonical
        return canonical ? [legacy, canonical] : null
      })
      .filter((entry): entry is [string, string] => Array.isArray(entry))

    if (mappedEntries.length > 0) {
      registerCourseCodeAliases(Object.fromEntries(mappedEntries))
    }
  }, [])

  const handleAddAliases = useCallback(
    (aliases: Record<string, string>) => {
      if (!aliases || Object.keys(aliases).length === 0) return
      setCourseCodeAliases((prev) => {
        const next = { ...prev }
        Object.entries(aliases).forEach(([legacy, canonical]) => {
          next[legacy.toUpperCase()] = { canonical: canonical.toUpperCase(), displayAlias: true }
        })
        try {
          window.localStorage.setItem("courseCodeAliases", JSON.stringify(next))
        } catch (err) {
          console.error("Failed to persist course code aliases", err)
        }
        registerAliasMap(next)
        return next
      })
    },
    [registerAliasMap],
  )

  const handleRemoveAlias = useCallback(
    (legacyCode: string) => {
      setCourseCodeAliases((prev) => {
        if (!prev || !prev[legacyCode]) return prev
        const next = { ...prev }
        delete next[legacyCode]
        try {
          window.localStorage.setItem("courseCodeAliases", JSON.stringify(next))
        } catch (err) {
          console.error("Failed to persist course code aliases", err)
        }
        registerAliasMap(next)
        return next
      })
    },
    [registerAliasMap],
  )

  const handleToggleAliasDisplay = useCallback(
    (legacyCode: string, displayAlias: boolean) => {
      setCourseCodeAliases((prev) => {
        const existing = prev?.[legacyCode]
        if (!existing) return prev
        const canonical = typeof existing === "string" ? existing : existing.canonical
        const next = { ...prev, [legacyCode]: { canonical, displayAlias } }
        try {
          window.localStorage.setItem("courseCodeAliases", JSON.stringify(next))
        } catch (err) {
          console.error("Failed to persist course code alias visibility", err)
        }
        registerAliasMap(next)
        return next
      })
    },
    [registerAliasMap],
  )

  const handleCurrentYearLevelChange = useCallback(
    (value: number) => {
      const sanitized = Math.max(1, Math.floor(value))
      ensureYearOption(sanitized)
      setCurrentYearLevel(sanitized)
      saveTrackerPreferences({ startYear, currentYearLevel: sanitized, currentTerm })
    },
    [currentTerm, ensureYearOption, startYear],
  )

  const handleCurrentTermChange = useCallback(
    (term: TermName) => {
      setCurrentTerm(term)
      setSetupTerm(term)
      saveTrackerPreferences({ startYear, currentYearLevel, currentTerm: term })
    },
    [currentYearLevel, startYear],
  )

  const stopGradeImportAlertTone = useCallback(() => {
    if (gradeAlertToneRef.current) {
      window.clearInterval(gradeAlertToneRef.current)
      gradeAlertToneRef.current = null
    }
  }, [])

  const startGradeImportAlertTone = useCallback(() => {
    if (!gradeImportSoundEnabled) return
    if (gradeAlertToneRef.current) return

    gradeAlertToneRef.current = window.setInterval(() => {
      try {
        const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext
        if (!AudioCtx) return
        const ctx = new AudioCtx()
        const oscillator = ctx.createOscillator()
        const gain = ctx.createGain()
        oscillator.connect(gain)
        gain.connect(ctx.destination)
        oscillator.type = "sine"
        oscillator.frequency.value = 880
        gain.gain.value = 0.03
        oscillator.start()
        oscillator.stop(ctx.currentTime + 0.14)
      } catch (error) {
        console.error("Grade import alert tone failed", error)
      }
    }, 1200)
  }, [gradeImportSoundEnabled])

  const closeGradeImportSummary = useCallback((reason: "button" | "other" = "other") => {
    const hasUnmatched = unmatchedGradeGroups.length > 0 || Number(gradeImportSummary?.unmatched || 0) > 0
    setGradeImportSummaryOpen(false)
    stopGradeImportAlertTone()
    if (hasUnmatched) {
      setPendingUnmappedRewardsWarning(true)
    }
    if (!hasUnmatched) {
      setAutoImportRewardDeferred(false)
    }
  }, [gradeImportSummary?.unmatched, stopGradeImportAlertTone, unmatchedGradeGroups.length])

  useEffect(() => {
    if (!pendingUnmappedRewardsWarning) return

    const anyOtherDialogOpen =
      gradeImportSummaryOpen ||
      trackerSetupDialogOpen ||
      nextStepsDialogOpen ||
      feedbackDialogOpen ||
      utilityDialogOpen ||
      Boolean(importSuccessPrompt) ||
      gradeImportRunning ||
      gradeImportFetchedSuccess ||
      Boolean(prereqDialogState) ||
      Boolean(dependentRollbackDialogState) ||
      Boolean(bulkPrereqConfirmState) ||
      Boolean(nextCoursesConfirmState) ||
      Boolean(pendingActivationConfirmState) ||
      Boolean(gradeModalCourseId) ||
      Boolean(pendingGradeReplacement) ||
      Boolean(pendingPassDowngrade) ||
      transcriptModalOpen ||
      noGradesDialogOpen

    if (anyOtherDialogOpen) return

    setUnmappedRewardsWarningOpen(true)
    setPendingUnmappedRewardsWarning(false)
  }, [
    bulkPrereqConfirmState,
    dependentRollbackDialogState,
    feedbackDialogOpen,
    gradeImportFetchedSuccess,
    gradeImportRunning,
    gradeImportSummaryOpen,
    gradeModalCourseId,
    importSuccessPrompt,
    nextStepsDialogOpen,
    nextCoursesConfirmState,
    noGradesDialogOpen,
    pendingActivationConfirmState,
    pendingGradeReplacement,
    pendingPassDowngrade,
    pendingUnmappedRewardsWarning,
    prereqDialogState,
    trackerSetupDialogOpen,
    transcriptModalOpen,
    utilityDialogOpen,
  ])

  useEffect(() => {
    const hasUnmatched = unmatchedGradeGroups.length > 0 || Number(gradeImportSummary?.unmatched || 0) > 0
    if (hasUnmatched) return
    setUnmappedRewardsWarningOpen(false)
    setPendingUnmappedRewardsWarning(false)
  }, [gradeImportSummary?.unmatched, unmatchedGradeGroups.length])

  const normalizeCodeKey = useCallback((value: string) => {
    return String(value || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
  }, [])

  const parseSchoolYearStart = useCallback((schoolYear: string) => {
    const match = String(schoolYear || "").match(/(20\d{2})\s*[-/]\s*(20\d{2})/)
    if (match) return Number.parseInt(match[1], 10)
    const compact = String(schoolYear || "").match(/(20\d{2})(20\d{2})/)
    if (compact) return Number.parseInt(compact[1], 10)
    const single = String(schoolYear || "").match(/^(20\d{2})$/)
    if (single) return Number.parseInt(single[1], 10)
    return NaN
  }, [])

  const findMatchingCourseId = useCallback(
    (code: string, list: Course[]) => {
      const toLooseKey = (value: string) => {
        const normalized = normalizeCodeKey(value)
        const match = normalized.match(/^([A-Z]+)0*(\d+)$/)
        if (!match) return normalized
        return `${match[1]}${Number.parseInt(match[2], 10)}`
      }

      const normalized = normalizeCodeKey(code)
      if (!normalized) return ""

      const direct = list.find((course) => normalizeCodeKey(course.code) === normalized)
      if (direct) return direct.id

      const loose = toLooseKey(code)
      const byLoose = list.find((course) => toLooseKey(course.code) === loose)
      if (byLoose) return byLoose.id

      const canonical = resolveCanonicalCourseCode(code)
      const canonicalKey = normalizeCodeKey(canonical)
      const byCanonical = list.find((course) => normalizeCodeKey(resolveCanonicalCourseCode(course.code)) === canonicalKey)
      if (byCanonical) return byCanonical.id

      const canonicalLoose = toLooseKey(canonical)
      const byCanonicalLoose = list.find((course) => toLooseKey(resolveCanonicalCourseCode(course.code)) === canonicalLoose)
      if (byCanonicalLoose) return byCanonicalLoose.id

      return ""
    },
    [normalizeCodeKey],
  )

  const applyImportedAttemptsToCourses = useCallback(
    (
      attempts: ImportedGradeAttempt[],
      mappedCourseIdBySourceCode: Record<string, string>,
      options?: { baseStartYear?: number },
    ) => {
      if (!attempts.length) return { matchedCount: 0 }
      const effectiveStartYear =
        typeof options?.baseStartYear === "number" && Number.isFinite(options.baseStartYear)
          ? options.baseStartYear
          : startYear

      const grouped = new Map<string, ImportedGradeAttempt[]>()
      attempts.forEach((attempt) => {
        const sourceRaw = String(attempt.courseCode || "").trim().toUpperCase()
        const sourceKey = normalizeCodeKey(sourceRaw)
        const courseId = mappedCourseIdBySourceCode[sourceRaw] || mappedCourseIdBySourceCode[sourceKey]
        if (!courseId) return
        if (!grouped.has(courseId)) grouped.set(courseId, [])
        grouped.get(courseId)?.push(attempt)
      })

      const matchedCount = Array.from(grouped.values()).reduce((sum, items) => sum + items.length, 0)
      if (!grouped.size) return { matchedCount }

      setCourses((prevCourses) => {
        const nextCourses = prevCourses.map((course) => {
          const updates = grouped.get(course.id)
          if (!updates || updates.length === 0) return course

          const nextAttempts = [...getGradeAttempts(course)]

          updates.forEach((attempt) => {
            const yearStart = parseSchoolYearStart(attempt.schoolYear)
            const year = Number.isFinite(yearStart) ? Math.max(1, yearStart - effectiveStartYear + 1) : course.year
            const term = sanitizeTermName(attempt.term || attempt.portalTermLabel)
            const grade = normalizeGradeValue(attempt.finalGrade)
            if (!grade) return
            const existingIndex = nextAttempts.findIndex((item) => item.year === year && item.term === term)

            const nextItem: GradeAttempt = {
              id: existingIndex >= 0 ? nextAttempts[existingIndex].id : `${course.id}-${year}-${term}-import`,
              year,
              term,
              grade,
              recordedAt: new Date().toISOString(),
              sourceSchoolYear: String(attempt.schoolYear || "").trim() || undefined,
              sourcePortalTermLabel: String(attempt.portalTermLabel || attempt.term || "").trim() || undefined,
              sourceChronologicalIndex:
                typeof attempt.chronologicalIndex === "number" && Number.isFinite(attempt.chronologicalIndex)
                  ? attempt.chronologicalIndex
                  : undefined,
            }

            if (existingIndex >= 0) {
              nextAttempts[existingIndex] = nextItem
            } else {
              nextAttempts.push(nextItem)
            }
          })

          const sanitizedAttempts = sanitizeGradeAttempts(nextAttempts)
          const latestAttempt = sanitizedAttempts[sanitizedAttempts.length - 1]
          const latestPassing = getLatestPassingAttempt({ ...course, gradeAttempts: sanitizedAttempts })

          return {
            ...course,
            gradeAttempts: sanitizedAttempts,
            status: latestPassing ? "passed" : latestAttempt ? "active" : course.status,
            lastTaken: latestPassing
              ? { year: latestPassing.year, term: latestPassing.term }
              : latestAttempt
                ? { year: latestAttempt.year, term: latestAttempt.term }
                : course.lastTaken ?? null,
          }
        })

          saveCourseStatuses(nextCourses)
          return nextCourses
      })

      return { matchedCount }
    },
    [normalizeCodeKey, parseSchoolYearStart, startYear],
  )

  const handleImportedGradePayload = useCallback(
    (payload: ImportedGradePayload, options?: { deferSummaryUntilRewardDismissed?: boolean }) => {
      const attempts = Array.isArray(payload?.attempts) ? payload.attempts : []
      if (!attempts.length) {
        setAutoImportRewardDeferred(false)
        return
      }
      setGradeImportExtractedAttempts(attempts)

      const mappings: Record<string, string> = {}
      const unmatchedMap = new Map<string, ImportedGradeAttempt[]>()

      attempts.forEach((attempt) => {
        const sourceRaw = String(attempt.courseCode || "").trim().toUpperCase()
        const sourceKey = normalizeCodeKey(sourceRaw)
        if (!sourceKey) return
        const courseId = findMatchingCourseId(attempt.courseCode, courses)
        if (courseId) {
          mappings[sourceRaw] = courseId
          mappings[sourceKey] = courseId
          return
        }
        if (!unmatchedMap.has(sourceRaw)) unmatchedMap.set(sourceRaw, [])
        unmatchedMap.get(sourceRaw)?.push(attempt)
      })

      const schoolYearStarts = attempts
        .map((attempt) => parseSchoolYearStart(attempt.schoolYear))
        .filter((value) => Number.isFinite(value)) as number[]
      let derivedStartYear = startYear
      let derivedYearLevel = currentYearLevel
      if (schoolYearStarts.length > 0) {
        const earliestStart = Math.min(...schoolYearStarts)
        const latestStart = Math.max(...schoolYearStarts)
        derivedYearLevel = Math.max(1, latestStart - earliestStart + 1)
        derivedStartYear = earliestStart
      }

      const { matchedCount } = applyImportedAttemptsToCourses(attempts, mappings, {
        baseStartYear: derivedStartYear,
      })
      const unmatchedGroups = Array.from(unmatchedMap.entries()).map(([sourceCode, groupAttempts]) => ({
        sourceCode,
        attempts: groupAttempts,
      }))

      if (schoolYearStarts.length > 0) {
        setStartYear(derivedStartYear)
        setSetupStartYearInput(String(derivedStartYear))
        ensureYearOption(derivedYearLevel)
        setCurrentYearLevel(derivedYearLevel)
        setSetupYearLevel(derivedYearLevel)
      }
      setGradeImportBaseStartYear(derivedStartYear)

      const latestAttemptByChronology = [...attempts].sort((a, b) => {
        const aStart = parseSchoolYearStart(a.schoolYear)
        const bStart = parseSchoolYearStart(b.schoolYear)
        const yearDelta = (Number.isFinite(aStart) ? aStart : -1) - (Number.isFinite(bStart) ? bStart : -1)
        if (yearDelta !== 0) return yearDelta
        return (a.chronologicalIndex || 0) - (b.chronologicalIndex || 0)
      })[attempts.length - 1]
      let derivedTerm = currentTerm
      if (latestAttemptByChronology?.term) {
        derivedTerm = sanitizeTermName(latestAttemptByChronology.term)
        setCurrentTerm(derivedTerm)
        setSetupTerm(derivedTerm)
      }

      setUnmatchedGradeGroups(unmatchedGroups)
      setUnmatchedGradeMapping({})
      setGradeImportSummary({
        extracted: attempts.length,
        matched: matchedCount,
        unmatched: unmatchedGroups.length,
        runId: payload.runId,
      })
      if (options?.deferSummaryUntilRewardDismissed) {
        setGradeImportSummaryPendingAfterReward(true)
      } else {
        setGradeImportSummaryOpen(true)
      }

      if (unmatchedGroups.length > 0) {
        setSaveMessage(`Imported ${matchedCount} attempt(s). ${unmatchedGroups.length} course code(s) need manual mapping.`)
      } else {
        setSaveMessage(`Imported ${matchedCount} grade attempt(s) successfully.`)
      }
      setTimeout(() => setSaveMessage(null), 5000)

      saveTrackerPreferences({
        startYear: derivedStartYear,
        currentYearLevel: derivedYearLevel,
        currentTerm: derivedTerm,
      })
      stopGradeImportAlertTone()
      if (document.hidden) {
        startGradeImportAlertTone()
      }
    },
    [
      applyImportedAttemptsToCourses,
      courses,
      currentTerm,
      currentYearLevel,
      findMatchingCourseId,
      normalizeCodeKey,
      startGradeImportAlertTone,
      startYear,
      stopGradeImportAlertTone,
    ],
  )

  const startAutoGradeImport = useCallback(async () => {
    setGradeImportError(null)
    setGradeImportFetchedSuccess(false)
    setAutoImportRewardDeferred(true)

    const runtime = (window as any)?.chrome?.runtime
    if (!runtime?.sendMessage) {
      setGradeImportError("Chrome extension runtime not detected. Open this page in Chrome with the extension installed.")
      setAutoImportRewardDeferred(false)
      return
    }

    const gradesPortalTab = window.open("https://solar.feutech.edu.ph/student/grades", "_blank")
    if (gradesPortalTab && typeof gradesPortalTab.focus === "function") {
      gradesPortalTab.focus()
    }

    const startedAt = Date.now()
    setGradeImportStartedAt(startedAt)
    setGradeImportRunning(true)

    const sendStartRequest = () =>
      new Promise<any>((resolve) => {
        let settled = false
        let lastFailureMessage = ""
        const finish = (value: any) => {
          if (settled) return
          settled = true
          window.clearTimeout(timeoutId)
          resolve(value)
        }

        const timeoutId = window.setTimeout(() => {
          finish({ success: false, message: "Timed out waiting for extension response." })
        }, 4000)

        const trySendByIndex = (index: number) => {
          if (index >= COMPARENG_EXTENSION_IDS.length) {
            finish({
              success: false,
              message: lastFailureMessage || "Failed to contact configured extension IDs.",
            })
            return
          }

          const extensionId = COMPARENG_EXTENSION_IDS[index]
          try {
            runtime.sendMessage(extensionId, { action: "startOSESGradeExtraction" }, (result: any) => {
              const runtimeError = (window as any)?.chrome?.runtime?.lastError
              if (runtimeError) {
                const rawMessage = String(runtimeError.message || "Extension response channel closed.")
                lastFailureMessage = rawMessage.includes("message channel closed")
                  ? "Extension did not respond before the message channel closed. Keep the extension page active, then try again."
                  : rawMessage

                const tryNext =
                  /Receiving end does not exist|Could not establish connection|No such native application|Extension context invalidated/i.test(rawMessage)
                if (tryNext) {
                  trySendByIndex(index + 1)
                  return
                }

                finish({ success: false, message: lastFailureMessage })
                return
              }

              if (result?.success || index === COMPARENG_EXTENSION_IDS.length - 1) {
                finish(result)
                return
              }

              lastFailureMessage = String(result?.message || "Extension request failed.")
              trySendByIndex(index + 1)
            })
          } catch (err: any) {
            lastFailureMessage = String(err?.message || "Failed to contact extension runtime.")
            trySendByIndex(index + 1)
          }
        }

        trySendByIndex(0)
      })

    try {
      let response: any = { success: false, message: "Unable to start grade extraction." }
      for (let attempt = 0; attempt < 8; attempt += 1) {
        response = await sendStartRequest()
        if (response?.success) break
        await new Promise((resolve) => window.setTimeout(resolve, 1200))
      }

      if (!response?.success) {
        setGradeImportRunning(false)
        setGradeImportError(response?.message || "Failed to start grade extraction in extension.")
        setAutoImportRewardDeferred(false)
      }
    } catch {
      setGradeImportRunning(false)
      setGradeImportError("Failed to start grade extraction in extension.")
      setAutoImportRewardDeferred(false)
    }
  }, [])

  const openPreviousGradeImportSummary = useCallback(() => {
    if (!gradeImportSummary) return
    setGradeImportError(null)
    setGradeImportSummaryOpen(true)
  }, [gradeImportSummary])

  const applyUnmatchedMappings = useCallback(() => {
    if (!unmatchedGradeGroups.length) {
      closeGradeImportSummary("other")
      return
    }

    const mappedAttempts: ImportedGradeAttempt[] = []
    const mappingBySource: Record<string, string> = {}

    unmatchedGradeGroups.forEach((group) => {
      const mappedId = unmatchedGradeMapping[group.sourceCode]
      if (!mappedId) return
      mappingBySource[group.sourceCode] = mappedId
      mappedAttempts.push(...group.attempts)
    })

    const { matchedCount } = applyImportedAttemptsToCourses(mappedAttempts, mappingBySource, {
      baseStartYear: gradeImportBaseStartYear ?? startYear,
    })
    const remaining = unmatchedGradeGroups.filter((group) => !unmatchedGradeMapping[group.sourceCode])
    setUnmatchedGradeGroups(remaining)
    setGradeImportSummary((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        matched: prev.matched + matchedCount,
        unmatched: remaining.length,
      }
    })

    setSaveMessage(
      matchedCount > 0
        ? `Mapped and imported ${matchedCount} additional attempt(s).`
        : "No unmatched codes were mapped.",
    )
    setTimeout(() => setSaveMessage(null), 4000)

  }, [
    applyImportedAttemptsToCourses,
    closeGradeImportSummary,
    unmatchedGradeGroups,
    unmatchedGradeMapping,
    gradeImportBaseStartYear,
    startYear,
  ])

  const startAutoGradeImportAgain = useCallback(() => {
    closeGradeImportSummary("other")
    startAutoGradeImport()
  }, [closeGradeImportSummary, startAutoGradeImport])

  useEffect(() => {
    if (typeof window === "undefined") return
    if (onboardingGradeHandoffCheckedRef.current) return
    if (!coursesHydrated) return

    let handoff: { requestedAt: number } | null = null
    try {
      const raw = window.localStorage.getItem(ONBOARDING_GRADE_IMPORT_HANDOFF_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw)
      const requestedAt = Number(parsed?.requestedAt || 0)
      if (!Number.isFinite(requestedAt) || requestedAt <= 0) {
        window.localStorage.removeItem(ONBOARDING_GRADE_IMPORT_HANDOFF_KEY)
        return
      }
      handoff = { requestedAt }
    } catch {
      window.localStorage.removeItem(ONBOARDING_GRADE_IMPORT_HANDOFF_KEY)
      return
    }

    if (!handoff) return
    onboardingGradeHandoffCheckedRef.current = true

    const tryHydrateFromOnboardingImport = async () => {
      const readLocalPayload = (): ImportedGradePayload | null => {
        const parsePayload = (raw: string | null): ImportedGradePayload | null => {
          if (!raw) return null
          try {
            const parsed = JSON.parse(raw)
            const runId = String(parsed?.runId || "").trim()
            const attempts = Array.isArray(parsed?.attempts) ? parsed.attempts : []
            const extractedAt = Number(parsed?.extractedAt || 0)
            if (!runId || !attempts.length || !Number.isFinite(extractedAt) || extractedAt <= 0) return null
            return {
              runId,
              attempts,
              extractedAt,
              summary: parsed?.summary && typeof parsed.summary === "object" ? parsed.summary : undefined,
            }
          } catch {
            return null
          }
        }

        return (
          parsePayload(window.localStorage.getItem("comparengGradeAttemptsLatest")) ||
          parsePayload(window.localStorage.getItem("gradeAttemptsPayload"))
        )
      }

      // If summary already exists from saved state, surface it immediately and consume handoff marker.
      if (gradeImportSummary) {
        setGradeImportError(null)
        setTrackerSetupDialogOpen(false)
        setNextStepsDialogOpen(false)
        setGradeImportSummaryPendingAfterReward(true)
        window.localStorage.setItem("courseTracker.setupSeen", "true")
        window.localStorage.setItem("courseTracker.nextStepsSeen", "true")
        setHasSeenSetupDialog(true)
        setHasSeenNextStepsDialog(true)
        window.localStorage.removeItem(ONBOARDING_GRADE_IMPORT_HANDOFF_KEY)
        return
      }

      for (let attempt = 0; attempt < 8; attempt += 1) {
        const localPayload = readLocalPayload()
        if (localPayload && localPayload.extractedAt >= handoff.requestedAt) {
          setGradeImportError(null)
          setGradeImportRunning(false)
          setGradeImportFetchedSuccess(false)
          setTrackerSetupDialogOpen(false)
          setNextStepsDialogOpen(false)
          handleImportedGradePayload(localPayload, { deferSummaryUntilRewardDismissed: true })
          window.localStorage.setItem("courseTracker.setupSeen", "true")
          window.localStorage.setItem("courseTracker.nextStepsSeen", "true")
          setHasSeenSetupDialog(true)
          setHasSeenNextStepsDialog(true)
          window.localStorage.removeItem(ONBOARDING_GRADE_IMPORT_HANDOFF_KEY)
          return
        }

        await new Promise((resolve) => window.setTimeout(resolve, 1000))
      }
    }

    void tryHydrateFromOnboardingImport()
  }, [coursesHydrated, gradeImportSummary, handleImportedGradePayload])

  useEffect(() => {
    if (typeof window === "undefined") return
    if (!gradeImportSummary || gradeImportSummaryOpen) return

    try {
      const raw = window.localStorage.getItem(ONBOARDING_GRADE_IMPORT_HANDOFF_KEY)
      if (!raw) return
      setGradeImportError(null)
      setTrackerSetupDialogOpen(false)
      setNextStepsDialogOpen(false)
      setGradeImportSummaryPendingAfterReward(true)
      window.localStorage.setItem("courseTracker.setupSeen", "true")
      window.localStorage.setItem("courseTracker.nextStepsSeen", "true")
      setHasSeenSetupDialog(true)
      setHasSeenNextStepsDialog(true)
      window.localStorage.removeItem(ONBOARDING_GRADE_IMPORT_HANDOFF_KEY)
    } catch {
      // Ignore storage parsing errors.
    }
  }, [gradeImportSummary, gradeImportSummaryOpen])

  const readLatestImportedGradePayload = useCallback((): ImportedGradePayload | null => {
    if (typeof window === "undefined") return null

    const parsePayload = (raw: string | null): ImportedGradePayload | null => {
      if (!raw) return null
      try {
        const parsed = JSON.parse(raw)
        const runId = String(parsed?.runId || "").trim()
        const attempts = Array.isArray(parsed?.attempts) ? parsed.attempts : []
        const extractedAt = Number(parsed?.extractedAt || 0)
        if (!runId || !attempts.length || !Number.isFinite(extractedAt) || extractedAt <= 0) return null
        return {
          runId,
          attempts,
          extractedAt,
          summary: parsed?.summary && typeof parsed.summary === "object" ? parsed.summary : undefined,
        }
      } catch {
        return null
      }
    }

    const modern = parsePayload(window.localStorage.getItem("comparengGradeAttemptsLatest"))
    if (modern) return modern
    return parsePayload(window.localStorage.getItem("gradeAttemptsPayload"))
  }, [])

  const consumeImportedGradePayload = useCallback(
    (payload: ImportedGradePayload | null) => {
      if (!gradeImportRunning || !payload) return false
      if (payload.extractedAt < gradeImportStartedAt) return false
      if (lastHandledGradeRunIdRef.current === payload.runId) return false

      lastHandledGradeRunIdRef.current = payload.runId
      setGradeImportFetchedSuccess(true)
      window.setTimeout(() => {
        setGradeImportRunning(false)
        handleImportedGradePayload(payload)
        setGradeImportFetchedSuccess(false)
      }, 700)
      return true
    },
    [gradeImportRunning, gradeImportStartedAt, handleImportedGradePayload],
  )

  useEffect(() => {
    if (!gradeImportRunning) return

    let busy = false

    const tryConsumeLatest = async () => {
      if (busy) return
      busy = true
      try {
        const localPayload = readLatestImportedGradePayload()
        consumeImportedGradePayload(localPayload)
      } finally {
        busy = false
      }
    }

    const handleStorage = (event: StorageEvent) => {
      if (
        event.key &&
        event.key !== "comparengGradeAttemptsLatest" &&
        event.key !== "gradeAttemptsPayload"
      ) {
        return
      }
      void tryConsumeLatest()
    }

    const handleBridgeEvent = () => {
      void tryConsumeLatest()
    }

    const handleBridgeMessage = (event: MessageEvent) => {
      const data = event?.data
      if (!data || data.source !== "compareng-course-data-extractor-extension") return
      if (data.type !== "gradeAttemptsUpdated") return
      void tryConsumeLatest()
    }

    // Immediate check in case payload landed before listeners were attached.
    void tryConsumeLatest()
    const intervalId = window.setInterval(() => {
      void tryConsumeLatest()
    }, 1500)
    window.addEventListener("storage", handleStorage)
    window.addEventListener("compareng:gradeAttemptsUpdated", handleBridgeEvent as EventListener)
    window.addEventListener("message", handleBridgeMessage)

    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener("storage", handleStorage)
      window.removeEventListener("compareng:gradeAttemptsUpdated", handleBridgeEvent as EventListener)
      window.removeEventListener("message", handleBridgeMessage)
    }
  }, [consumeImportedGradePayload, gradeImportRunning, readLatestImportedGradePayload])

  useEffect(() => {
    const stopTone = () => {
      if (!document.hidden) stopGradeImportAlertTone()
    }

    document.addEventListener("visibilitychange", stopTone)
    window.addEventListener("focus", stopTone)
    return () => {
      document.removeEventListener("visibilitychange", stopTone)
      window.removeEventListener("focus", stopTone)
    }
  }, [stopGradeImportAlertTone])

  useEffect(() => {
    return () => stopGradeImportAlertTone()
  }, [stopGradeImportAlertTone])

  // Calculate academic years and expected graduation
  const academicYears = useMemo(() => calculateAcademicYears(startYear), [startYear])

  const refreshPlannerTimeline = useCallback(() => {
    const snapshot = loadPlannerSnapshot()
    const timelineYears = getPlannerTimelineYears(snapshot, startYear)
    setPlannerTimelineYears(timelineYears)

    if (timelineYears.length === 0) {
      setExpectedGraduationLabel("N/A")
      return
    }

    const label = deriveExpectedGraduationFromSnapshot(snapshot, startYear)
    setExpectedGraduationLabel(label)
  }, [startYear])

  useEffect(() => {
    refreshPlannerTimeline()
  }, [refreshPlannerTimeline])

  useEffect(() => {
    if (typeof window === "undefined") return
    const handleStorage = (event: StorageEvent) => {
      if (event.key === PLANNER_SAVED_PLAN_KEY || event.key === "startYear") {
        refreshPlannerTimeline()
      }
    }
    window.addEventListener("storage", handleStorage)
    return () => window.removeEventListener("storage", handleStorage)
  }, [refreshPlannerTimeline])

  const markedCourseCount = useMemo(() => courses.filter((course) => course.status !== "pending").length, [courses])

  // Load saved course statuses on component mount
  useEffect(() => {
    const savedCourses = loadCourseStatuses()
    if (savedCourses) {
      const hydrated = hydrateCourses(savedCourses as Course[])
      registerExternalCourses(hydrated)
      setCourses(hydrated)
      setActionHistory([])
      setSaveMessage("Loaded saved course statuses from local storage")
      setTimeout(() => setSaveMessage(null), 3000)
    }
    setCoursesHydrated(true)
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const stored = window.localStorage.getItem("courseCodeAliases")
      if (!stored) return
      const parsed = JSON.parse(stored)
      const normalized = normalizeAliasState(parsed)
      setCourseCodeAliases(normalized)
      registerAliasMap(normalized)
    } catch (err) {
      console.error("Failed to load course code aliases", err)
    }
  }, [normalizeAliasState, registerAliasMap])

  useEffect(() => {
    const applyTrackerPreferences = () => {
      const prefs = loadTrackerPreferences()

      if (prefs) {
        if (typeof prefs.startYear === "number" && prefs.startYear >= 2000 && prefs.startYear <= 2100) {
          setStartYear(prefs.startYear)
          setSetupStartYearInput(String(prefs.startYear))
        }
        if (
          typeof prefs.currentYearLevel === "number" &&
          Number.isFinite(prefs.currentYearLevel) &&
          prefs.currentYearLevel >= 1
        ) {
          const sanitizedLevel = Math.floor(prefs.currentYearLevel)
          ensureYearOption(sanitizedLevel)
          setCurrentYearLevel(sanitizedLevel)
          setSetupYearLevel(sanitizedLevel)
        }
        if (prefs.currentTerm && TERM_SEQUENCE.includes(prefs.currentTerm as TermName)) {
          setCurrentTerm(prefs.currentTerm as TermName)
          setSetupTerm(prefs.currentTerm as TermName)
        }
      }
    }

    applyTrackerPreferences()
    setPreferencesHydrated(true)

    const handleStorage = (event: StorageEvent) => {
      if (event.key === TRACKER_PREFERENCES_KEY) {
        applyTrackerPreferences()
      }
    }

    window.addEventListener("storage", handleStorage)
    return () => window.removeEventListener("storage", handleStorage)
  }, [ensureYearOption])

  useEffect(() => {
    if (typeof window === "undefined") return
    const hasSeen = localStorage.getItem("courseTracker.setupSeen") === "true"
    setHasSeenSetupDialog(hasSeen)
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    const hasSeen = localStorage.getItem("courseTracker.nextStepsSeen") === "true"
    setHasSeenNextStepsDialog(hasSeen)
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    setDependencyNoticeDismissed(localStorage.getItem("courseTracker.dependencyNoticeDismissed") === "true")
  }, [])

  useEffect(() => {
    if (!coursesHydrated) return

    if (typeof window !== "undefined" && window.localStorage.getItem(ONBOARDING_GRADE_IMPORT_HANDOFF_KEY)) {
      return
    }

    if (markedCourseCount > 0) {
      if (noProgressDismissed) {
        setNoProgressDismissed(false)
      }
      if (trackerSetupDialogOpen && hasSeenSetupDialog) {
        setTrackerSetupDialogOpen(false)
      }
      return
    }

    if (!hasSeenSetupDialog || !noProgressDismissed) {
      if (!trackerSetupDialogOpen) {
        setTrackerSetupDialogOpen(true)
      }
    }
  }, [coursesHydrated, markedCourseCount, noProgressDismissed, hasSeenSetupDialog, trackerSetupDialogOpen])

  // Initialize which year/term groups open by default.
  // Rules:
  // - Open every term that contains an Active course.
  // - If there are no active courses, open the earliest year (and earliest term in it) that is not fully Passed.
  // - Auto-close terms/years that are fully Passed.
  useEffect(() => {
    if (!coursesHydrated) return
    if (groupOpensInitialized) return

    const grouped = groupCourses(courses)
    const years = Object.keys(grouped)
      .map((value) => Number.parseInt(value, 10))
      .filter((value) => Number.isFinite(value))
      .sort((a, b) => a - b)

    const nextOpenYears: Record<number, boolean> = {}
    const nextOpenTerms: Record<string, boolean> = {}
    const hasAnyActive = courses.some((course) => course.status === "active")

    const isAllPassed = (list: Course[]) => list.length > 0 && list.every((course) => course.status === "passed")
    const makeTermKey = (year: number, term: string) => `${year}::${term}`

    if (hasAnyActive) {
      years.forEach((year) => {
        Object.entries(grouped[year] || {}).forEach(([term, termCourses]) => {
          if (isAllPassed(termCourses)) return
          const hasActive = termCourses.some((course) => course.status === "active")
          if (!hasActive) return
          nextOpenYears[year] = true
          nextOpenTerms[makeTermKey(year, term)] = true
        })
      })
    } else {
      let opened = false
      years.forEach((year) => {
        const yearCourses = courses.filter((course) => course.year === year)
        if (opened) return
        if (isAllPassed(yearCourses)) return
        nextOpenYears[year] = true

        const terms = Object.keys(grouped[year] || {})
        for (const term of terms) {
          const termCourses = grouped[year]?.[term] ?? []
          if (!isAllPassed(termCourses)) {
            nextOpenTerms[makeTermKey(year, term)] = true
            break
          }
        }
        opened = true
      })
    }

    setOpenYears(nextOpenYears)
    setOpenTerms(nextOpenTerms)
    setGroupOpensInitialized(true)
  }, [courses, coursesHydrated, groupOpensInitialized])

  // Keep groups in sync with progress: auto-close fully passed groups; auto-open groups containing Active courses.
  useEffect(() => {
    if (!groupOpensInitialized) return

    const grouped = groupCourses(courses)
    const years = Object.keys(grouped)
      .map((value) => Number.parseInt(value, 10))
      .filter((value) => Number.isFinite(value))
      .sort((a, b) => a - b)

    const isAllPassed = (list: Course[]) => list.length > 0 && list.every((course) => course.status === "passed")
    const makeTermKey = (year: number, term: string) => `${year}::${term}`
    const hasAnyActive = courses.some((course) => course.status === "active")

    setOpenTerms((prev) => {
      const next = { ...prev }
      years.forEach((year) => {
        Object.entries(grouped[year] || {}).forEach(([term, termCourses]) => {
          const key = makeTermKey(year, term)
          if (isAllPassed(termCourses)) {
            next[key] = false
            return
          }
          const hasActive = termCourses.some((course) => course.status === "active")
          if (hasActive) {
            next[key] = true
          }
        })
      })
      return next
    })

    setOpenYears((prev) => {
      const next = { ...prev }
      years.forEach((year) => {
        const yearCourses = courses.filter((course) => course.year === year)
        if (isAllPassed(yearCourses)) {
          next[year] = false
          return
        }
        if (yearCourses.some((course) => course.status === "active")) {
          next[year] = true
        }
      })

      if (!hasAnyActive) {
        const anyOpen = Object.values(next).some(Boolean)
        if (!anyOpen) {
          const earliestNotDone = years.find((year) => {
            const yearCourses = courses.filter((course) => course.year === year)
            return !isAllPassed(yearCourses)
          })
          if (typeof earliestNotDone === "number") {
            next[earliestNotDone] = true
          }
        }
      }

      return next
    })
  }, [courses, groupOpensInitialized])

  const triggerUploadDialog = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
      fileInputRef.current.click()
    }
  }

  const triggerCurriculumDialog = () => {
    if (curriculumFileInputRef.current) {
      curriculumFileInputRef.current.value = ""
      curriculumFileInputRef.current.click()
    }
  }

  const dismissDependencyNotice = () => {
    setDependencyNoticeDismissed(true)
    if (typeof window !== "undefined") {
      localStorage.setItem("courseTracker.dependencyNoticeDismissed", "true")
    }
  }

  const markTrackerSetupSeen = () => {
    if (typeof window === "undefined") return
    localStorage.setItem("courseTracker.setupSeen", "true")
    setHasSeenSetupDialog(true)
  }

  const markNextStepsSeen = () => {
    if (typeof window === "undefined") return
    localStorage.setItem("courseTracker.nextStepsSeen", "true")
    setHasSeenNextStepsDialog(true)
  }

  const handleNextStepsClose = () => {
    markNextStepsSeen()
    setNextStepsDialogOpen(false)
    setNextStepsSlideIndex(0)
  }

  const handleNextStepsOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setNextStepsSlideIndex(0)
      setNextStepsDialogOpen(true)
      return
    }

    if (nextStepsSlideIndex < TRACKER_ONBOARDING_SLIDES.length - 1) {
      setNextStepsDialogOpen(true)
      return
    }

    handleNextStepsClose()
  }

  const handleNextStep = () => {
    setNextStepsSlideIndex((prev) => Math.min(prev + 1, TRACKER_ONBOARDING_SLIDES.length - 1))
  }

  const handlePrevStep = () => {
    setNextStepsSlideIndex((prev) => Math.max(prev - 1, 0))
  }

  const handleTrackerSetupClose = () => {
    markTrackerSetupSeen()
    setTrackerSetupDialogOpen(false)
    setSetupError(null)
    if (markedCourseCount === 0) {
      setNoProgressDismissed(true)
    }
  }

  const handleSetupSubmit = () => {
    setSetupError(null)
    const parsedStartYear = Number.parseInt(setupStartYearInput, 10)
    if (!Number.isFinite(parsedStartYear) || parsedStartYear < 2000 || parsedStartYear > 2100) {
      setSetupError("Enter a valid starting school year between 2000 and 2100.")
      return
    }
    const numericYearLevel = Number(setupYearLevel)
    const sanitizedYearLevel = Math.max(1, Number.isFinite(numericYearLevel) ? Math.floor(numericYearLevel) : 1)
    const sanitizedTerm: TermName = TERM_SEQUENCE.includes(setupTerm) ? setupTerm : "Term 1"
    ensureYearOption(sanitizedYearLevel)

    setStartYear(parsedStartYear)
    setCurrentYearLevel(sanitizedYearLevel)
    setCurrentTerm(sanitizedTerm)
    setSetupStartYearInput(String(parsedStartYear))
    setSetupYearLevel(sanitizedYearLevel)
    setSetupTerm(sanitizedTerm)
    saveTrackerPreferences({ startYear: parsedStartYear, currentYearLevel: sanitizedYearLevel, currentTerm: sanitizedTerm })
    markTrackerSetupSeen()
    setTrackerSetupDialogOpen(false)
    if (!hasSeenNextStepsDialog) {
      setNextStepsDialogOpen(true)
    }
    if (markedCourseCount === 0) {
      setNoProgressDismissed(true)
    }
  }

  const handleSetupUploadClick = () => {
    setSetupError(null)
    triggerUploadDialog()
  }

  // Scroll to Import block when navigating with hash
  useEffect(() => {
    try {
      const hash = typeof window !== 'undefined' ? window.location.hash : ""
      if (hash === "#import" || hash === "#import-curriculum") {
        const el = document.getElementById("import-curriculum")
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" })
      }
    } catch {}
  }, [])

  useEffect(() => {
    const handleOpenCurriculumImport = () => {
      setUtilityDialogOpen(true)
      triggerCurriculumDialog()
    }

    window.addEventListener(OPEN_CURRICULUM_IMPORT_EVENT, handleOpenCurriculumImport)
    return () => window.removeEventListener(OPEN_CURRICULUM_IMPORT_EVENT, handleOpenCurriculumImport)
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return

    const handleHashImport = () => {
      if (window.location.hash === "#import-curriculum") {
        setUtilityDialogOpen(true)
      }
    }

    handleHashImport()
    window.addEventListener("hashchange", handleHashImport)
    return () => window.removeEventListener("hashchange", handleHashImport)
  }, [])

  useEffect(() => {
    const progressStickyTriggerOffset = 96
    const clearReturnTimeout = () => {
      if (progressReturnTimeoutRef.current === null) return
      window.clearTimeout(progressReturnTimeoutRef.current)
      progressReturnTimeoutRef.current = null
    }

    const finishProgressReturn = () => {
      progressReturnTimeoutRef.current = null
      if (!isProgressStickyRef.current || !progressCardRef.current) return

      const rect = progressCardRef.current.getBoundingClientRect()
      if (rect.top < progressStickyTriggerOffset) return

      const sourceRect = {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      }
      progressCardSourceRectRef.current = sourceRect
      setProgressCardSourceRect(sourceRect)
      progressReturnAnimatingRef.current = true
      isProgressStickyRef.current = false
      setIsProgressSticky(false)
    }

    const handleScroll = () => {
      if (!progressCardRef.current) return

      const rect = progressCardRef.current.getBoundingClientRect()
      const isScrollingDown =
        lastProgressCardTopRef.current !== null && rect.top < lastProgressCardTopRef.current
      lastProgressCardTopRef.current = rect.top
      const sourceRect = {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      }
      progressCardSourceRectRef.current = sourceRect
      if (progressReturnAnimatingRef.current) {
        progressReturnAnimatingRef.current = false
        isProgressStickyRef.current = true
        setProgressCardSourceRect(sourceRect)
        setIsProgressSticky(true)
      }

      const shouldFloat = isProgressStickyRef.current
        ? isScrollingDown || rect.top < progressStickyTriggerOffset
        : rect.bottom <= progressStickyTriggerOffset

      if (shouldFloat) {
        clearReturnTimeout()
        if (!isProgressStickyRef.current) {
          setProgressCardSourceRect(sourceRect)
          isProgressStickyRef.current = true
          setIsProgressSticky(true)
        }
        return
      }

      if (isProgressStickyRef.current) {
        clearReturnTimeout()
        progressReturnTimeoutRef.current = window.setTimeout(finishProgressReturn, 140)
      }
    }

    handleScroll()
    window.addEventListener("scroll", handleScroll, { passive: true } as AddEventListenerOptions)
    window.addEventListener("resize", handleScroll, { passive: true } as AddEventListenerOptions)
    return () => {
      clearReturnTimeout()
      window.removeEventListener("scroll", handleScroll)
      window.removeEventListener("resize", handleScroll)
    }
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return

    const updateVisibilityStates = () => {
      setShowJumpButton(window.scrollY > 400)

      if (!bottomNavigationRef.current) {
        setIsBottomNavVisible(false)
        return
      }

      const rect = bottomNavigationRef.current.getBoundingClientRect()
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight
      setIsBottomNavVisible(rect.top < viewportHeight && rect.bottom >= 0)
    }

    updateVisibilityStates()
    window.addEventListener("scroll", updateVisibilityStates)
    window.addEventListener("resize", updateVisibilityStates)

    return () => {
      window.removeEventListener("scroll", updateVisibilityStates)
      window.removeEventListener("resize", updateVisibilityStates)
    }
  }, [])

  useEffect(() => {
    if (!coursesHydrated || !preferencesHydrated) return

    setCourses((prevCourses) => {
      let hasChanges = false
      const nextCourses = prevCourses.map((course) => {
        if (!course.lastTaken) return course
        const options = buildYearTermOptions(course, currentYearLevel, currentTerm, prevCourses)
        const stillValid = options.some(
          (opt) => opt.year === course.lastTaken?.year && opt.term === course.lastTaken?.term,
        )
        if (stillValid) return course

        // Preserve visible/latest imported history even if current timeline gating no longer allows that term.
        const attempts = getGradeAttempts(course)
        const fallbackAttempt = attempts.length > 0 ? attempts[attempts.length - 1] : null
        if (fallbackAttempt) {
          const alreadyFallback =
            course.lastTaken?.year === fallbackAttempt.year && course.lastTaken?.term === fallbackAttempt.term
          if (alreadyFallback) return course
          hasChanges = true
          return {
            ...course,
            lastTaken: {
              year: fallbackAttempt.year,
              term: fallbackAttempt.term,
            },
          }
        }

        hasChanges = true
        return { ...course, lastTaken: null }
      })
      if (hasChanges) {
        saveCourseStatuses(nextCourses)
        return nextCourses
      }
      return prevCourses
    })
  }, [currentYearLevel, currentTerm, coursesHydrated, preferencesHydrated])

  // Pre-calculate dependent courses using useMemo for efficiency
  const dependentCoursesMap = useMemo(() => calculateDependentCoursesMap(courses), [courses])

  // Calculate overall progress stats
  const overallProgress = useMemo(() => calculateProgress(courses), [courses])

  // Calculate progress stats by year
  const progressByYear = useMemo(() => {
    const yearStats: { [key: number]: ProgressStats } = {}
    const years = [...new Set(courses.map((c) => c.year))].sort()

    years.forEach((year) => {
      const yearCourses = courses.filter((c) => c.year === year)
      yearStats[year] = calculateProgress(yearCourses)
    })

    return yearStats
  }, [courses])

  // Calculate progress stats by term within each year
  const progressByTerm = useMemo(() => {
    const termStats: { [key: number]: { [key: string]: ProgressStats } } = {}
    const groupedCourses: CoursesByYearAndTerm = groupCourses(courses)

    Object.entries(groupedCourses).forEach(([year, terms]) => {
      const yearNum = Number.parseInt(year, 10)
      termStats[yearNum] = {}

      ;(Object.entries(terms) as [string, Course[]][]).forEach(([term, termCourses]) => {
        termStats[yearNum][term] = calculateProgress(termCourses)
      })
    })

    return termStats
  }, [courses])

  const levelInfo = useMemo(() => calculateLevelInfo(gamificationState.xp), [gamificationState.xp])
  const unlockedBadgeMetas = useMemo(
    () => gamificationState.unlockedBadges.map(getBadgeFromId).filter((b): b is BadgeMeta => Boolean(b)),
    [gamificationState.unlockedBadges],
  )
  const rewardRankTier = useMemo(
    () => (rewardOverlay ? getRankTier(rewardOverlay.levelAfter.level) : null),
    [rewardOverlay?.levelAfter.level],
  )

  const rewardOverlayProgress = useMemo(() => {
    if (!rewardOverlay?.open) return null

    const activeStage = levelStages[levelStageIndex]
    if (activeStage) {
      const stageEndProgress = Math.max(
        0,
        Math.min(1, (activeStage.xpEnd - activeStage.toBounds.start) / Math.max(1, activeStage.toBounds.end - activeStage.toBounds.start)),
      )

      return {
        frames: ["0%", `${Math.round(stageEndProgress * 100)}%`],
        times: undefined,
        duration: 0.9,
      }
    }

    const start = Math.round(rewardOverlay.levelBefore.progress * 100)
    const end = Math.round(rewardOverlay.levelAfter.progress * 100)
    const leveledUp = rewardOverlay.levelAfter.level > rewardOverlay.levelBefore.level

    return {
      frames: leveledUp ? ["0%", `${end}%`] : [`${start}%`, `${end}%`],
      times: undefined,
      duration: leveledUp ? 0.9 : 0.85,
    }
  }, [levelStages, levelStageIndex, rewardOverlay])

  const showContinueHint = useMemo(() => {
    if (!rewardOverlay?.open) return false
    const isFinalStep = rewardQueue.length === 0 || rewardStepIndex >= rewardQueue.length - 1
    const levelStageComplete = levelStages.length === 0 || levelStageIndex >= levelStages.length - 1
    return rewardStage === "new" && isFinalStep && levelStageComplete
  }, [rewardOverlay?.open, rewardStage, rewardStepIndex, rewardQueue.length, levelStageIndex, levelStages.length])

  useEffect(() => {
    if (!rewardOverlay?.open) return
    const step = rewardQueue[rewardStepIndex]
    if (!step) return

    setLevelStages(buildLevelStages(step.xpBefore, step.xpAfter))
    setLevelStageIndex(0)
    setRewardStage("old")

    const isYearStep = step.badge.kind === "year"
    const badgesForStep = isYearStep
      ? rewardQueue.filter((s) => s.badge.year === step.badge.year).map((s) => s.badge)
      : [step.badge]

    setRewardOverlay((prev) =>
      prev
        ? {
            ...prev,
            badges: badgesForStep,
            xpBefore: step.xpBefore,
            xpAfter: step.xpAfter,
            levelBefore: step.levelBefore,
            levelAfter: step.levelAfter,
          }
        : {
            open: true,
            badges: badgesForStep,
            xpBefore: step.xpBefore,
            xpAfter: step.xpAfter,
            levelBefore: step.levelBefore,
            levelAfter: step.levelAfter,
            cascade: false,
          },
    )
  }, [rewardOverlay?.open, rewardQueue, rewardStepIndex])

  useEffect(() => {
    if (!rewardOverlay?.open) {
      setRewardStage("new")
      setLevelStageIndex(0)
      return
    }

    const activeStage = levelStages[levelStageIndex]
    const leveledUp = Boolean(activeStage) || rewardOverlay.levelAfter.level > rewardOverlay.levelBefore.level
    if (!leveledUp) {
      setRewardStage("new")
      return
    }

    setRewardStage("old")
    const unlockTimer = window.setTimeout(() => setRewardStage("unlock"), 1100)
    const newTimer = window.setTimeout(() => setRewardStage("new"), 2400)

    return () => {
      window.clearTimeout(unlockTimer)
      window.clearTimeout(newTimer)
    }
  }, [rewardOverlay?.open, levelStageIndex, levelStages, rewardOverlay?.levelAfter.level, rewardOverlay?.levelBefore.level])

  useEffect(() => {
    if (!rewardOverlay?.open) return
    if (rewardStage !== "new") return
    if (levelStageIndex >= levelStages.length - 1) return

    const nextTimer = window.setTimeout(() => {
      setLevelStageIndex((idx) => Math.min(idx + 1, levelStages.length - 1))
      setRewardStage("old")
    }, 900)

    return () => window.clearTimeout(nextTimer)
  }, [rewardOverlay?.open, rewardStage, levelStageIndex, levelStages.length])

  useEffect(() => {
    if (!rewardOverlay?.open) return
    const hasMoreSteps = rewardQueue.length > 0 && rewardStepIndex < rewardQueue.length - 1
    const stageDone = rewardStage === "new" && (levelStages.length === 0 || levelStageIndex >= levelStages.length - 1)
    if (!hasMoreSteps || !stageDone) return

    const advanceTimer = window.setTimeout(() => {
      setRewardStepIndex((idx) => Math.min(idx + 1, rewardQueue.length - 1))
      setRewardStage("old")
    }, 1200)

    return () => window.clearTimeout(advanceTimer)
  }, [rewardOverlay?.open, rewardStage, levelStageIndex, levelStages.length, rewardQueue.length, rewardStepIndex])

  useEffect(() => {
    if (!rewardOverlay?.open) return
    if (rewardStage !== "new") return
    const stage = levelStages[levelStageIndex]
    if (!stage) return
    const isLastStage = levelStageIndex >= levelStages.length - 1
    const toProgressEnd = (stage.xpEnd - stage.toBounds.start) / Math.max(1, stage.toBounds.end - stage.toBounds.start)
    if (!isLastStage && toProgressEnd <= 0) {
      const t = window.setTimeout(() => {
        setLevelStageIndex((idx) => Math.min(idx + 1, levelStages.length - 1))
        setRewardStage("old")
      }, 10)
      return () => window.clearTimeout(t)
    }
  }, [rewardOverlay?.open, rewardStage, levelStageIndex, levelStages])

  const dismissRewardOverlay = useCallback(() => {
    if (rewardQueue.length > 0 && rewardStepIndex < rewardQueue.length - 1) {
      setRewardStepIndex((idx) => Math.min(idx + 1, rewardQueue.length - 1))
      setRewardStage("old")
      return
    }

    setRewardOverlay(null)
    setRewardQueue([])
    setRewardStepIndex(0)
    setLevelStages([])
    setLevelStageIndex(0)
    setRewardStage("new")
  }, [rewardQueue, rewardStepIndex])

  useEffect(() => {
    if (!gradeImportSummaryPendingAfterReward || gradeImportSummaryOpen) return
    if (rewardOverlay?.open) return

    const timer = window.setTimeout(() => {
      setGradeImportSummaryPendingAfterReward(false)
      setGradeImportSummaryOpen(true)
    }, 50)

    return () => window.clearTimeout(timer)
  }, [gradeImportSummaryOpen, gradeImportSummaryPendingAfterReward, rewardOverlay?.open])

  const handleRewardOverlayBackdropClick = useCallback(() => {
    dismissRewardOverlay()
  }, [dismissRewardOverlay])

  useEffect(() => {
    if (typeof document === "undefined" || typeof window === "undefined") return
    if (!rewardOverlay?.open) return

    const previousOverflow = document.body.style.overflow
    const previousPaddingRight = document.body.style.paddingRight
    const scrollbarGap = window.innerWidth - document.documentElement.clientWidth

    document.body.style.overflow = "hidden"
    if (scrollbarGap > 0) {
      document.body.style.paddingRight = `${scrollbarGap}px`
    }

    return () => {
      document.body.style.overflow = previousOverflow
      document.body.style.paddingRight = previousPaddingRight
    }
  }, [rewardOverlay?.open])

  const transcriptEntries = useMemo<TranscriptEntry[]>(() => {
    const entries: TranscriptEntry[] = []
    courses.forEach((course) => {
      const attempts = getGradeAttempts(course)
      attempts.forEach((attempt) => {
        entries.push({
          id: `${course.id}-${attempt.id}`,
          courseId: course.id,
          courseCode: course.code,
          courseName: course.name,
          units: course.credits,
          curriculumYear: course.year,
          curriculumTerm: sanitizeTermName(course.term),
          year: attempt.year,
          term: attempt.term,
          grade: attempt.grade,
          recordedAt: attempt.recordedAt,
          sourceSchoolYear: attempt.sourceSchoolYear,
          sourcePortalTermLabel: attempt.sourcePortalTermLabel,
          sourceChronologicalIndex: attempt.sourceChronologicalIndex,
        })
      })
    })

    return entries.sort((a, b) => compareYearTerm(a.year, a.term, b.year, b.term))
  }, [courses])

  // Find a course by its ID
  const findCourseById = (id: string): Course | undefined => {
    return courses.find((course) => course.id === id)
  }

  const buildLabPairOverrides = useCallback(
    (course: Course | undefined, newStatus: CourseStatus): Record<string, CourseStatus> => {
      if (!course) return {}
      const canonical = resolveCanonicalCourseCode(course.code)
      if (!canonical) return {}

      const pairCanonical = canonical.endsWith("L") ? canonical.slice(0, -1) : `${canonical}L`
      if (pairCanonical === canonical) return {}

      const pairCourse = courses.find((candidate) => resolveCanonicalCourseCode(candidate.code) === pairCanonical)
      if (!pairCourse || pairCourse.id === course.id) return {}
      if (pairCourse.status === newStatus) return {}

      return { [pairCourse.id]: newStatus }
    },
    [courses],
  )

  const getCascadePreview = (course: Course, targetStatus: CourseStatus) => {
    const requiredStatus = PREREQ_TARGET_STATUS[targetStatus]
    if (!requiredStatus) return null

    const visited = new Set<string>([course.id])
    const cascadeTree = buildCascadeNodes(course, requiredStatus, findCourseById, visited)
    if (cascadeTree.length === 0) return null

    const overrides = flattenCascadeOverrides(cascadeTree)
    if (Object.keys(overrides).length === 0) return null

    const stats = summarizeCascadeNodes(cascadeTree)
    return { cascadeTree, overrides, stats, requiredStatus }
  }

  const updateCourseData = (courseId: string, updater: (course: Course, allCourses: Course[]) => Course) => {
    setCourses((prevCourses) => {
      const updatedCourses = prevCourses.map((course) => (course.id === courseId ? updater(course, prevCourses) : course))
      saveCourseStatuses(updatedCourses)
      return updatedCourses
    })
  }

  const upsertGradeAttempt = (
    courseId: string,
    payload: { year: number; term: TermName; grade: string },
    options?: { updateLastTaken?: boolean },
  ) => {
    if (!isAcceptableGrade(payload.grade)) return
    updateCourseData(courseId, (prevCourse, _allCourses) => {
      const attempts = getGradeAttempts(prevCourse)
      const existingIndex = attempts.findIndex(
        (attempt) => attempt.year === payload.year && attempt.term === payload.term,
      )
      const sanitizedGrade = payload.grade.trim()
      const timestamp = new Date().toISOString()
      let updatedAttempts: GradeAttempt[]

      if (existingIndex >= 0) {
        updatedAttempts = attempts.map((attempt, index) =>
          index === existingIndex ? { ...attempt, grade: sanitizedGrade, recordedAt: timestamp } : attempt,
        )
      } else {
        updatedAttempts = [
          ...attempts,
          {
            id: generateAttemptId(),
            year: payload.year,
            term: payload.term,
            grade: sanitizedGrade,
            recordedAt: timestamp,
          },
        ]
      }

      const shouldUpdateLastTaken =
        options?.updateLastTaken &&
        (!prevCourse.lastTaken ||
          compareYearTerm(payload.year, payload.term, prevCourse.lastTaken.year, prevCourse.lastTaken.term) >= 0)

      const nextCourse: Course = {
        ...prevCourse,
        gradeAttempts: sanitizeGradeAttempts(updatedAttempts),
      }

      if (shouldUpdateLastTaken) {
        nextCourse.lastTaken = { year: payload.year, term: payload.term }
      }

      return nextCourse
    })
  }

  const removeGradeAttempt = (courseId: string, year: number, term: TermName) => {
    updateCourseData(courseId, (prevCourse, _allCourses) => {
      const attempts = getGradeAttempts(prevCourse)
      const nextAttempts = attempts.filter((attempt) => !(attempt.year === year && attempt.term === term))
      if (nextAttempts.length === attempts.length) return prevCourse
      return {
        ...prevCourse,
        gradeAttempts: sanitizeGradeAttempts(nextAttempts),
      }
    })
  }

  const handleLastTakenYearSelect = (courseId: string, value: string) => {
    if (value === "unset") {
      updateCourseData(courseId, (prevCourse, _allCourses) => ({ ...prevCourse, lastTaken: null }))
      return
    }
    const parsedYear = Number.parseInt(value, 10)
    if (Number.isNaN(parsedYear)) return

    updateCourseData(courseId, (prevCourse, allCourses) => {
      const options = buildYearTermOptions(prevCourse, currentYearLevel, currentTerm, allCourses)
      const yearTerms = options.filter((option) => option.year === parsedYear)
      if (yearTerms.length === 0) {
        return { ...prevCourse, lastTaken: null }
      }

      const preferredTerm = prevCourse.lastTaken?.term
      const nextTerm = preferredTerm && yearTerms.some((option) => option.term === preferredTerm)
        ? preferredTerm
        : yearTerms[0].term

      return {
        ...prevCourse,
        lastTaken: { year: parsedYear, term: nextTerm },
      }
    })
  }

  const handleLastTakenTermSelect = (courseId: string, termValue: TermName) => {
    updateCourseData(courseId, (prevCourse, allCourses) => {
      if (!prevCourse.lastTaken) return prevCourse
      const options = buildYearTermOptions(prevCourse, currentYearLevel, currentTerm, allCourses)
      const isAllowed = options.some(
        (option) => option.year === prevCourse.lastTaken?.year && option.term === termValue,
      )
      if (!isAllowed) return prevCourse
      return {
        ...prevCourse,
        lastTaken: {
          year: prevCourse.lastTaken.year,
          term: termValue,
        },
      }
    })
  }

  const handleLatestGradeInput = (courseId: string, gradeValue: string) => {
    const course = findCourseById(courseId)
    if (!course || !course.lastTaken) return
    if (gradeValue === "clear") {
      removeGradeAttempt(courseId, course.lastTaken.year, course.lastTaken.term)
      return
    }

    const sanitized = gradeValue.trim()
    if (!sanitized) {
      removeGradeAttempt(courseId, course.lastTaken.year, course.lastTaken.term)
      return
    }

    if (!isAcceptableGrade(sanitized)) return

    if (isPassingGrade(sanitized)) {
      const downgradeAttempts = getPassingAttemptsBeforeYearTerm(course, course.lastTaken.year, course.lastTaken.term)
      const futureRemovals = getAttemptsAfterYearTerm(course, course.lastTaken.year, course.lastTaken.term)
      if (downgradeAttempts.length > 0 || futureRemovals.length > 0) {
        setPendingPassDowngrade({
          courseId,
          targetAttempt: { year: course.lastTaken.year, term: course.lastTaken.term, grade: sanitized },
          downgradeAttempts,
          futureRemovals,
          updateLastTaken: false,
          source: "table",
        })
        return
      }
    }

    upsertGradeAttempt(
      courseId,
      { year: course.lastTaken.year, term: course.lastTaken.term, grade: sanitized },
      { updateLastTaken: false },
    )
  }

  const openGradeModal = (courseId: string) => {
    const course = findCourseById(courseId)
    if (!course) return
    const options = buildYearTermOptions(course, currentYearLevel, currentTerm, courses)
    const fallbackYear = course.lastTaken?.year ?? options[0]?.year ?? null
    const fallbackTerm =
      course.lastTaken?.term ?? options.find((option) => option.year === fallbackYear)?.term ?? options[0]?.term ?? null

    const existingGrade =
      fallbackYear && fallbackTerm ? findAttemptForYearTerm(course, fallbackYear, fallbackTerm)?.grade ?? "" : ""

    setGradeModalCourseId(courseId)
    setGradeModalForm({ year: fallbackYear, term: fallbackTerm ?? null, grade: existingGrade })
    setGradeModalError(null)
  }

  const closeGradeModal = () => {
    setGradeModalCourseId(null)
    setGradeModalForm({ year: null, term: null, grade: "" })
    setGradeModalError(null)
    setPendingGradeReplacement(null)
  }

  const handleGradeModalYearChange = (value: string) => {
    if (!gradeModalCourseId) return
    if (value === "unset") {
      setGradeModalForm((prev) => ({ ...prev, year: null, term: null, grade: "" }))
      return
    }

    const parsedYear = Number.parseInt(value, 10)
    if (Number.isNaN(parsedYear)) return
    const course = findCourseById(gradeModalCourseId)
    if (!course) return
    const options = buildYearTermOptions(course, currentYearLevel, currentTerm, courses)
    const yearTerms = options.filter((option) => option.year === parsedYear)
    if (yearTerms.length === 0) return

    const nextTerm = yearTerms[0].term
    const existingGrade = findAttemptForYearTerm(course, parsedYear, nextTerm)?.grade ?? ""
    setGradeModalForm((prev) => ({ ...prev, year: parsedYear, term: nextTerm, grade: existingGrade }))
  }

  const handleGradeModalTermChange = (value: TermName) => {
    if (!gradeModalCourseId) return
    const course = findCourseById(gradeModalCourseId)
    if (!course) return
    const options = buildYearTermOptions(course, currentYearLevel, currentTerm, courses)

    setGradeModalForm((prev) => {
      if (!prev.year) return prev
      const isAllowed = options.some((option) => option.year === prev.year && option.term === value)
      if (!isAllowed) return prev
      const existingGrade = findAttemptForYearTerm(course, prev.year, value)?.grade ?? prev.grade
      return { ...prev, term: value, grade: existingGrade }
    })
  }

  const handleGradeModalGradeChange = (value: string) => {
    if (!isAcceptableGrade(value)) return
    setGradeModalForm((prev) => ({ ...prev, grade: value }))
  }

  const handleAddGradeAttempt = () => {
    if (!gradeModalCourseId) return
    const course = findCourseById(gradeModalCourseId)
    if (!course) return
    const { year, term, grade } = gradeModalForm

    if (!year || !term) {
      setGradeModalError("Select the year and term for this attempt.")
      return
    }
    if (!grade) {
      setGradeModalError("Select a grade before saving.")
      return
    }
    const sanitizedGrade = grade
    const payload = { year, term, grade: sanitizedGrade }

    if (isPassingGrade(sanitizedGrade)) {
      const downgradeAttempts = getPassingAttemptsBeforeYearTerm(course, year, term)
      const futureRemovals = getAttemptsAfterYearTerm(course, year, term)
      if (downgradeAttempts.length > 0 || futureRemovals.length > 0) {
        setPendingPassDowngrade({
          courseId: gradeModalCourseId,
          targetAttempt: payload,
          downgradeAttempts,
          futureRemovals,
          updateLastTaken: true,
          source: "modal",
        })
        setGradeModalError(null)
        return
      }
    }

    const existingAttempt = findAttemptForYearTerm(course, year, term)

    if (existingAttempt) {
      setPendingGradeReplacement({
        courseId: gradeModalCourseId,
        year,
        term,
        grade: sanitizedGrade,
        previousGrade: existingAttempt.grade,
      })
      return
    }

    upsertGradeAttempt(gradeModalCourseId, payload, { updateLastTaken: true })
    setGradeModalForm((prev) => ({ ...prev, grade: sanitizedGrade }))
    setGradeModalError(null)
  }

  const cancelGradeReplacement = () => {
    setPendingGradeReplacement(null)
  }

  const confirmGradeReplacement = () => {
    if (!pendingGradeReplacement) return
    const { courseId, year, term, grade } = pendingGradeReplacement
    upsertGradeAttempt(courseId, { year, term, grade }, { updateLastTaken: true })
    setPendingGradeReplacement(null)
    setGradeModalForm((prev) => ({ ...prev, grade: "" }))
    setGradeModalError(null)
  }

  const cancelPassDowngrade = () => {
    setPendingPassDowngrade(null)
  }

  const confirmPassDowngrade = () => {
    if (!pendingPassDowngrade) return
    const { courseId, targetAttempt, downgradeAttempts, futureRemovals, updateLastTaken, source } = pendingPassDowngrade
    const downgradeKeySet = new Set(downgradeAttempts.map((attempt) => `${attempt.year}-${attempt.term}`))
    const futureRemovalKeySet = new Set(futureRemovals.map((attempt) => `${attempt.year}-${attempt.term}`))
    const targetKey = `${targetAttempt.year}-${targetAttempt.term}`

    updateCourseData(courseId, (prevCourse, _allCourses) => {
      if (prevCourse.id !== courseId) return prevCourse
      const timestamp = new Date().toISOString()
      const attempts = getGradeAttempts(prevCourse)
      let targetFound = false

      const adjustedAttempts = attempts.reduce<GradeAttempt[]>((acc, attempt) => {
        const attemptKey = `${attempt.year}-${attempt.term}`
        if (futureRemovalKeySet.has(attemptKey) && attemptKey !== targetKey) {
          return acc
        }
        if (attemptKey === targetKey) {
          targetFound = true
          acc.push({ ...attempt, grade: targetAttempt.grade, recordedAt: timestamp })
          return acc
        }
        if (downgradeKeySet.has(attemptKey)) {
          acc.push({ ...attempt, grade: DOWNGRADE_FAIL_GRADE, recordedAt: timestamp })
          return acc
        }
        acc.push(attempt)
        return acc
      }, [])

      const finalAttempts = targetFound
        ? adjustedAttempts
        : [
            ...adjustedAttempts,
            {
              id: generateAttemptId(),
              year: targetAttempt.year,
              term: targetAttempt.term,
              grade: targetAttempt.grade,
              recordedAt: timestamp,
            },
          ]

      const nextCourse: Course = {
        ...prevCourse,
        gradeAttempts: sanitizeGradeAttempts(finalAttempts),
      }

      if (
        updateLastTaken &&
        (!prevCourse.lastTaken ||
          compareYearTerm(targetAttempt.year, targetAttempt.term, prevCourse.lastTaken.year, prevCourse.lastTaken.term) >= 0)
      ) {
        nextCourse.lastTaken = { year: targetAttempt.year, term: targetAttempt.term }
      }

      return nextCourse
    })

    if (source === "modal") {
      setGradeModalForm((prev) => ({ ...prev, grade: targetAttempt.grade }))
      setGradeModalError(null)
    }

    setPendingPassDowngrade(null)
  }

  const gradeModalCourse = gradeModalCourseId ? findCourseById(gradeModalCourseId) : null
  const gradeModalLatestPassingAttempt = gradeModalCourse ? getLatestPassingAttempt(gradeModalCourse) : null
  const gradeModalOptions = gradeModalCourse
    ? buildYearTermOptions(gradeModalCourse, currentYearLevel, currentTerm, courses).filter((option) => {
        if (!gradeModalLatestPassingAttempt) return true
        return (
          compareYearTerm(option.year, option.term, gradeModalLatestPassingAttempt.year, gradeModalLatestPassingAttempt.term) <= 0
        )
      })
    : []
  const gradeModalYearOptions = Array.from(new Set(gradeModalOptions.map((option) => option.year)))
  const gradeModalTermOptions = gradeModalForm.year
    ? gradeModalOptions.filter((option) => option.year === gradeModalForm.year).map((option) => option.term)
    : []
  const gradeModalAttempts = gradeModalCourse ? getGradeAttempts(gradeModalCourse) : []
  const gradeModalSelectedAttempt =
    gradeModalCourse && gradeModalForm.year && gradeModalForm.term
      ? findAttemptForYearTerm(gradeModalCourse, gradeModalForm.year, gradeModalForm.term)
      : null
  const gradeModalIsDuplicateSelection = Boolean(
    gradeModalSelectedAttempt &&
      gradeModalForm.grade &&
      gradeModalSelectedAttempt.grade === gradeModalForm.grade,
  )
  const gradeModalLatestAttempt =
    gradeModalCourse && gradeModalCourse.lastTaken
      ? findAttemptForYearTerm(
          gradeModalCourse,
          gradeModalCourse.lastTaken.year,
          gradeModalCourse.lastTaken.term,
        )
      : null
  const gradeModalIsBeforeLatestPass = Boolean(
    gradeModalLatestPassingAttempt &&
      gradeModalForm.year &&
      gradeModalForm.term &&
      compareYearTerm(
        gradeModalForm.year,
        gradeModalForm.term,
        gradeModalLatestPassingAttempt.year,
        gradeModalLatestPassingAttempt.term,
      ) < 0,
  )
  const gradeModalGradeOptions = gradeModalIsBeforeLatestPass ? FAIL_GRADE_OPTIONS : ALL_GRADE_OPTIONS
  const pendingReplacementCourse = pendingGradeReplacement
    ? findCourseById(pendingGradeReplacement.courseId)
    : null
  const pendingPassDowngradeCourse = pendingPassDowngrade
    ? findCourseById(pendingPassDowngrade.courseId)
    : null

  useEffect(() => {
    if (!gradeModalCourseId) return
    if (!gradeModalForm.year || !gradeModalForm.term) return
    if (!gradeModalGradeOptions.length) return
    if (gradeModalGradeOptions.some((option) => option.value === gradeModalForm.grade)) return
    setGradeModalForm((prev) => ({ ...prev, grade: gradeModalGradeOptions[0].value }))
  }, [gradeModalCourseId, gradeModalForm.year, gradeModalForm.term, gradeModalGradeOptions, setGradeModalForm])

  const transcriptFormValid =
    transcriptForm.studentName.trim().length > 0 && transcriptForm.studentNumber.trim().length > 0
  const hasAnyGrades = transcriptEntries.length > 0

  const openTranscriptModal = () => {
    if (!hasAnyGrades) {
      setNoGradesDialogOpen(true)
      return
    }
    setTranscriptModalOpen(true)
    setTranscriptStep("details")
    setTranscriptExportMode("chronological")
    setTranscriptError(null)
  }

  const closeTranscriptModal = () => {
    setTranscriptModalOpen(false)
    setTranscriptStep("details")
    setTranscriptError(null)
  }

  const getTranscriptDraftValues = () => {
    const studentName = String(transcriptNameInputRef.current?.value ?? transcriptForm.studentName ?? "").trim()
    const studentNumber = String(transcriptNumberInputRef.current?.value ?? transcriptForm.studentNumber ?? "").trim()
    return { studentName, studentNumber }
  }

  const goToTranscriptReview = () => {
    const draft = getTranscriptDraftValues()
    const isValid = draft.studentName.length > 0 && draft.studentNumber.length > 0
    if (!isValid) {
      setTranscriptError("Please complete both fields before continuing.")
      return
    }
    setTranscriptForm(draft)
    setTranscriptStep("review")
    setTranscriptError(null)
  }

  const handleGenerateTranscriptPdf = async () => {
    if (!transcriptFormValid) {
      setTranscriptStep("details")
      setTranscriptError("Please complete the student details first.")
      return
    }

    if (typeof window === "undefined") return

    const transcriptWindow = window.open("", "_blank", "width=900,height=700")
    if (!transcriptWindow) {
      setTranscriptError("Pop-up blocked. Allow pop-ups to save the PDF.")
      return
    }

    const generatedAt = new Date()
    // Use icons for grade status
    const gradeIcon = (grade: string) => {
      if (!grade) return ''
      if (grade.toLowerCase() === 'passed' || grade === '1.00' || grade === 'A') {
        return '<span style="color:#22c55e;font-size:16px;vertical-align:middle;">✔️</span>'
      }
      if (grade.toLowerCase() === 'failed' || grade === '5.00' || grade === 'F') {
        return '<span style="color:#ef4444;font-size:16px;vertical-align:middle;">❌</span>'
      }
      if (grade.toLowerCase() === 'incomplete' || grade === 'INC') {
        return '<span style="color:#eab308;font-size:16px;vertical-align:middle;">⏳</span>'
      }
      return ''
    }

    const chronologicalEntries = [...transcriptEntries].sort(
      (a, b) => compareYearTerm(a.year, a.term, b.year, b.term) || a.courseCode.localeCompare(b.courseCode),
    )
    const extractionOrderedEntries = [...transcriptEntries].sort((a, b) => {
      const aTs = Date.parse(a.recordedAt)
      const bTs = Date.parse(b.recordedAt)
      const aValid = Number.isFinite(aTs)
      const bValid = Number.isFinite(bTs)
      if (aValid && bValid && aTs !== bTs) return aTs - bTs
      if (aValid && !bValid) return -1
      if (!aValid && bValid) return 1
      return compareYearTerm(a.year, a.term, b.year, b.term) || a.courseCode.localeCompare(b.courseCode)
    })

    const schoolYearLabelFor = (curriculumYear: number) => `S.Y. ${startYear + curriculumYear - 1}-${startYear + curriculumYear}`

    const buildRowsHtml = (
      entries: TranscriptEntry[],
      includeYearTermColumn = true,
      yearTermLabelBuilder?: (entry: TranscriptEntry) => string,
    ) => {
      if (!entries.length) {
        const emptyColSpan = includeYearTermColumn ? 5 : 4
        return `<tr><td colspan="${emptyColSpan}" style="text-align:center;">No grade attempts recorded yet.</td></tr>`
      }

      return entries
        .map(
          (entry) => `
            <tr>
              <td><b>${escapeHtml(entry.courseCode)}</b></td>
              <td>${escapeHtml(entry.courseName)}</td>
              <td style="text-align:center;">${entry.units}</td>
              ${
                includeYearTermColumn
                  ? `<td>${escapeHtml(yearTermLabelBuilder ? yearTermLabelBuilder(entry) : `Year ${entry.year} • ${entry.term}`)}</td>`
                  : ""
              }
              <td style="text-align:center;">${escapeHtml(entry.grade || "")} ${gradeIcon(entry.grade)}</td>
            </tr>
          `,
        )
        .join("")
    }

    const buildTableHtml = (
      entries: TranscriptEntry[],
      options: { includeYearTermColumn?: boolean; yearTermLabelBuilder?: (entry: TranscriptEntry) => string } = {},
    ) => {
      const includeYearTermColumn = options.includeYearTermColumn ?? true
      return `
        <table>
          <thead>
            <tr>
              <th>Course Code</th>
              <th>Course Title</th>
              <th>Units</th>
              ${includeYearTermColumn ? "<th>Year & Term</th>" : ""}
              <th>Grade</th>
            </tr>
          </thead>
          <tbody>
            ${buildRowsHtml(entries, includeYearTermColumn, options.yearTermLabelBuilder)}
          </tbody>
        </table>
      `
    }

    let sectionTitle = "Recorded Grades"
    let sectionSubtitle = "All attempts in chronological order"
    let sectionHtml = buildTableHtml(chronologicalEntries)
    let totalEntriesLabel = String(transcriptEntries.length)

    if (transcriptExportMode === "latestByCurriculum") {
      sectionTitle = "Latest Grades by Curriculum"
      sectionSubtitle = "Only the latest attempt per course, grouped by curriculum year and term sequence"

      const latestEntries = courses
        .map((course) => {
          const attempts = getGradeAttempts(course)
          if (!attempts.length) return null

          const lastTakenAttempt = course.lastTaken
            ? findAttemptForYearTerm(course, course.lastTaken.year, course.lastTaken.term)
            : null
          const selectedAttempt = lastTakenAttempt
          if (!selectedAttempt) return null

          return {
            id: `${course.id}-${selectedAttempt.id}`,
            courseId: course.id,
            courseCode: course.code,
            courseName: course.name,
            units: course.credits,
            curriculumYear: course.year,
            curriculumTerm: sanitizeTermName(course.term),
            year: selectedAttempt.year,
            term: selectedAttempt.term,
            grade: selectedAttempt.grade,
            recordedAt: selectedAttempt.recordedAt,
            sourceSchoolYear: selectedAttempt.sourceSchoolYear,
            sourcePortalTermLabel: selectedAttempt.sourcePortalTermLabel,
            sourceChronologicalIndex: selectedAttempt.sourceChronologicalIndex,
          } as TranscriptEntry
        })
        .filter((entry): entry is TranscriptEntry => Boolean(entry))
        .sort(
        (a, b) =>
          compareYearTerm(a.curriculumYear, a.curriculumTerm, b.curriculumYear, b.curriculumTerm) ||
          a.courseCode.localeCompare(b.courseCode),
        )

      totalEntriesLabel = `${latestEntries.length} (latest per course)`

      const grouped = new Map<string, { year: number; term: TermName; entries: TranscriptEntry[] }>()
      latestEntries.forEach((entry) => {
        const safeYear = Number.isFinite(entry.curriculumYear) ? entry.curriculumYear : 0
        const safeTerm = sanitizeTermName(entry.curriculumTerm)
        const key = `${safeYear}|${safeTerm}`
        if (!grouped.has(key)) {
          grouped.set(key, { year: safeYear, term: safeTerm, entries: [] })
        }
        grouped.get(key)?.entries.push(entry)
      })

      sectionHtml = Array.from(grouped.values())
        .sort((a, b) => compareYearTerm(a.year, a.term, b.year, b.term))
        .map((group) => {
          const rows = [...group.entries].sort((a, b) => a.courseCode.localeCompare(b.courseCode))
          const safeCurriculumYear = group.year > 0 ? group.year : 0
          const schoolYearLabel = safeCurriculumYear > 0 ? schoolYearLabelFor(safeCurriculumYear) : null
          return `
            <h3>
              ${safeCurriculumYear > 0 ? `Curriculum Year ${safeCurriculumYear} • ${group.term}` : `Curriculum Unspecified • ${group.term}`}
              ${schoolYearLabel ? ` • ${escapeHtml(schoolYearLabel)}` : ""}
            </h3>
            ${buildTableHtml(rows)}
          `
        })
        .join("")
    }

    const academicStartLabel = `S.Y. ${startYear}-${startYear + 1}`
    const displayName = escapeHtml(transcriptForm.studentName.trim())
    const displayNumber = escapeHtml(transcriptForm.studentNumber.trim())
    const standing = `Year ${currentYearLevel} • ${currentTerm}`
    const generatedAtLabel = generatedAt.toLocaleString(undefined, {
      dateStyle: "long",
      timeStyle: "short",
    })

    // Use requested logo from public/android-icon-192x192.png
    const logoUrl = `${window.location.origin}/android-icon-192x192.png`

    const transcriptHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>ComParEng Tools — Transcript</title>
          <style>
            :root {
              font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
              color: #0f172a;
            }
            body {
              margin: 0;
              padding: 32px;
              background: #f8fafc;
            }
            .transcript-header {
              display: flex;
              align-items: center;
              gap: 18px;
              margin-bottom: 12px;
            }
            .transcript-logo {
              width: 56px;
              height: 56px;
              border-radius: 16px;
              box-shadow: 0 2px 8px #0001;
              background: #fff;
              display: flex;
              align-items: center;
              justify-content: center;
              overflow: hidden;
            }
            h1 {
              font-size: 28px;
              margin: 0 0 2px 0;
              font-weight: 700;
              letter-spacing: -0.02em;
              color: #0f172a;
            }
            h2 {
              font-size: 16px;
              margin: 24px 0 8px 0;
              color: #334155;
            }
            h3 {
              font-size: 14px;
              margin: 18px 0 6px 0;
              color: #334155;
            }
            .meta {
              font-size: 13px;
              margin: 2px 0;
              color: #475569;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              border-bottom: 1px solid #e2e8f0;
            }
            td {
              border-bottom: 1px solid #e2e8f0;
              padding: 10px 8px;
              text-align: left;
              font-size: 13px;
            }
            th {
              background: #f1f5f9;
              text-transform: uppercase;
              letter-spacing: 0.04em;
              font-size: 11px;
              color: #475569;
              font-weight: 600;
              border-bottom: 2px solid #cbd5f5;
            }
            tr:last-child td {
              border-bottom: none;
            }
            .footer {
              margin-top: 32px;
              font-size: 12px;
              color: #64748b;
              text-align: center;
            }
          </style>
        </head>
        <body>
          <header class="transcript-header">
            <div class="transcript-logo">
              <img src="${logoUrl}" alt="ComParEng Tools Logo" style="width:100%;height:100%;object-fit:contain;" />
            </div>
            <div>
              <h1>Unofficial Transcript</h1>
              <p class="meta">Generated via ComParEng Tools Course Tracker</p>
            </div>
          </header>
          <div class="meta"><strong>Student:</strong> ${displayName}</div>
          <div class="meta"><strong>Student Number:</strong> ${displayNumber}</div>
          <div class="meta"><strong>Starting Year:</strong> ${academicStartLabel}</div>
          <div class="meta"><strong>Current Standing:</strong> ${standing}</div>
          <div class="meta"><strong>Date Generated:</strong> ${escapeHtml(generatedAtLabel)}</div>
          <div class="meta"><strong>App Version:</strong> v${APP_VERSION}</div>
          <div class="meta"><strong>Export Mode:</strong> ${escapeHtml(TRANSCRIPT_EXPORT_MODE_LABELS[transcriptExportMode])}</div>
          <div class="meta"><strong>Total Included Entries:</strong> ${totalEntriesLabel}</div>

          <h2>${sectionTitle}</h2>
          <p class="meta">${sectionSubtitle}</p>
          ${sectionHtml}

          <p class="footer">* Save or print this page as PDF for your own record. Data is based on manual entries inside the Course Tracker.<br>ComParEng Tools &copy; 2025</p>
        </body>
      </html>
    `

    const transcriptBlob = new Blob([transcriptHtml], { type: "text/html;charset=utf-8" })
    const transcriptUrl = URL.createObjectURL(transcriptBlob)

    await new Promise<void>((resolve) => {
      transcriptWindow.addEventListener("load", () => resolve(), { once: true })
      transcriptWindow.location.replace(transcriptUrl)
    })

    const waitForTranscriptRender = async () => {
      await new Promise<void>((resolve) => {
        if (transcriptWindow.document.readyState === "complete") {
          resolve()
          return
        }
        transcriptWindow.addEventListener("load", () => resolve(), { once: true })
      })

      const imageElements = Array.from(transcriptWindow.document.images)
      await Promise.all(
        imageElements.map(
          (img) =>
            new Promise<void>((resolve) => {
              if (img.complete) {
                resolve()
                return
              }
              img.addEventListener("load", () => resolve(), { once: true })
              img.addEventListener("error", () => resolve(), { once: true })
            }),
        ),
      )

      const docWithFonts = transcriptWindow.document as Document & {
        fonts?: { ready?: Promise<unknown> }
      }
      if (docWithFonts.fonts?.ready) {
        try {
          await docWithFonts.fonts.ready
        } catch {
          // ignore font readiness failures and continue printing
        }
      }

      await new Promise<void>((resolve) => {
        transcriptWindow.requestAnimationFrame(() => {
          transcriptWindow.requestAnimationFrame(() => resolve())
        })
      })
    }

    await waitForTranscriptRender()
    transcriptWindow.focus()
    transcriptWindow.print()
    window.setTimeout(() => URL.revokeObjectURL(transcriptUrl), 60_000)
    closeTranscriptModal()
  }


  // Check if a course can be taken next (all prerequisites are passed or active)
  const canTakeNext = (course: Course): boolean => {
    // Must be a pending course
    if (course.status !== "pending") return false

    // If no prerequisites, it can be taken
    if (course.prerequisites.length === 0) return true

    // All prerequisites must be either passed or active
    return course.prerequisites.every((prereqId) => {
      const prereqCourse = findCourseById(prereqId)
      return prereqCourse && (prereqCourse.status === "passed" || prereqCourse.status === "active")
    })
  }

  const matchesCourseSearch = useCallback(
    (course: Course, term: string) => {
      const normalized = term.trim().toLowerCase()
      if (!normalized) return true

      const canonical = resolveCanonicalCourseCode(course.code)
      const aliases = getAliasesForCanonical(canonical)
      const haystacks = [course.code, canonical, course.name, ...(aliases || [])]

      return haystacks.some((value) => value.toLowerCase().includes(normalized))
    },
    [courseCodeAliases],
  )

  // Filter courses based on search term and status
  const filteredCourses = useMemo(() => {
    return courses.filter((course) => {
      const matchesSearch = matchesCourseSearch(course, searchTerm)

      let matchesStatus = true
      if (filterStatus === "future") {
        matchesStatus = canTakeNext(course)
      } else if (filterStatus !== "all") {
        matchesStatus = course.status === filterStatus
      }

      const matchesYear = courseYearFilter === "all" || course.year === courseYearFilter
      const matchesTerm = courseTermFilter === "all" || course.term === courseTermFilter

      return matchesSearch && matchesStatus && matchesYear && matchesTerm
    })
  }, [courses, searchTerm, filterStatus, courseYearFilter, courseTermFilter, matchesCourseSearch])

  // Group the filtered courses for display
  const groupedFilteredCourses = useMemo<CoursesByYearAndTerm>(() => groupCourses(filteredCourses), [filteredCourses])

  const activeVisibleCourseIds = useMemo(
    () => filteredCourses.filter((course) => course.status === "active").map((course) => course.id),
    [filteredCourses],
  )

  const pendingVisibleCourses = useMemo(
    () => filteredCourses.filter((course) => course.status === "pending"),
    [filteredCourses],
  )

  const eligiblePendingVisibleCourses = useMemo(() => {
    const coursesById = new Map(courses.map((course) => [course.id, course]))
    return pendingVisibleCourses.filter((course) => hasPassedPrerequisites(course, coursesById))
  }, [courses, pendingVisibleCourses])

  const futureVisibleCourseIds = useMemo(
    () => filteredCourses.filter((course) => canTakeNext(course)).map((course) => course.id),
    [filteredCourses, canTakeNext],
  )

  const applyBulkPassWithPrerequisiteCascade = useCallback((
    prevCourses: Course[],
    targetIds: Set<string>,
  ): { updatedCourses: Course[]; updatedTargetCount: number; prerequisiteUpdateCount: number } => {
    const byId = new Map(prevCourses.map((course) => [course.id, course]))
    const resolveCourse = (id: string) => byId.get(id)
    const prereqOverrides: Record<string, CourseStatus> = {}

    targetIds.forEach((courseId) => {
      const targetCourse = byId.get(courseId)
      if (!targetCourse) return
      const cascadeTree = buildCascadeNodes(targetCourse, "passed", resolveCourse, new Set([targetCourse.id]))
      Object.assign(prereqOverrides, flattenCascadeOverrides(cascadeTree))
    })

    let updatedTargetCount = 0
    let prerequisiteUpdateCount = 0

    const updatedCourses = prevCourses.map((course) => {
      if (targetIds.has(course.id)) {
        if (course.status !== "passed") {
          updatedTargetCount += 1
          return { ...course, status: "passed" as CourseStatus }
        }
        return course
      }

      const overrideStatus = prereqOverrides[course.id]
      if (overrideStatus && course.status !== overrideStatus) {
        prerequisiteUpdateCount += 1
        return { ...course, status: overrideStatus }
      }

      return course
    })

    return { updatedCourses, updatedTargetCount, prerequisiteUpdateCount }
  }, [])

  const applyBulkFutureActivation = useCallback(
    (prevCourses: Course[], targetIds: Set<string>) => {
      const byId = new Map(prevCourses.map((course) => [course.id, course]))
      const resolveCourse = (id: string) => byId.get(id)
      const prereqOverrides: Record<string, CourseStatus> = {}

      // Future -> Active should still ensure prerequisites become Passed.
      targetIds.forEach((courseId) => {
        const targetCourse = byId.get(courseId)
        if (!targetCourse) return
        const cascadeTree = buildCascadeNodes(targetCourse, "passed", resolveCourse, new Set([targetCourse.id]))
        Object.assign(prereqOverrides, flattenCascadeOverrides(cascadeTree))
      })

      let updatedTargetCount = 0
      let prerequisiteUpdateCount = 0

      const updatedCourses = prevCourses.map((course) => {
        if (targetIds.has(course.id) && course.status === "pending") {
          updatedTargetCount += 1
          return { ...course, status: "active" as CourseStatus }
        }

        const overrideStatus = prereqOverrides[course.id]
        if (overrideStatus && course.status !== overrideStatus) {
          prerequisiteUpdateCount += 1
          return { ...course, status: overrideStatus }
        }

        return course
      })

      return { updatedCourses, updatedTargetCount, prerequisiteUpdateCount }
    },
    [],
  )

  const getCoursesMarkedPassed = useCallback((
    previousCourses: Course[],
    nextCourses: Course[],
  ): Array<{ id: string; code: string; name: string }> => {
    const previousById = new Map(previousCourses.map((course) => [course.id, course]))
    return nextCourses
      .filter((course) => {
        if (course.status !== "passed") return false
        const before = previousById.get(course.id)
        return Boolean(before) && before?.status !== "passed"
      })
      .map((course) => ({ id: course.id, code: course.code, name: course.name }))
      .sort((a, b) => a.code.localeCompare(b.code))
  }, [])

  const addToActionHistory = useCallback((entry: Omit<TrackerActionHistoryEntry, "id" | "timestamp">) => {
    const newEntry: TrackerActionHistoryEntry = {
      ...entry,
      id: Date.now().toString(),
      timestamp: new Date(),
    }
    setActionHistory((prev) => [newEntry, ...prev.slice(0, 9)])
    setHistoryPopupOpen(true)
  }, [])

  const buildStatusHistoryChanges = useCallback((previousCourses: Course[], nextCourses: Course[]) => {
    const previousById = new Map(previousCourses.map((course) => [course.id, course]))
    return nextCourses
      .flatMap((nextCourse) => {
        const previousCourse = previousById.get(nextCourse.id)
        if (!previousCourse || previousCourse.status === nextCourse.status) return []
        return [
          {
            courseId: nextCourse.id,
            fromStatus: previousCourse.status,
            toStatus: nextCourse.status,
          },
        ]
      })
      .sort((a, b) => a.courseId.localeCompare(b.courseId))
  }, [])

  const recordStatusHistory = useCallback(
    (description: string, previousCourses: Course[], nextCourses: Course[]) => {
      const changes = buildStatusHistoryChanges(previousCourses, nextCourses)
      if (changes.length === 0) return
      addToActionHistory({
        type: "status",
        description,
        changes,
      })
    },
    [addToActionHistory, buildStatusHistoryChanges],
  )

  const openGroupsForCourses = useCallback((courseList: Course[]) => {
    if (!Array.isArray(courseList) || courseList.length === 0) return

    const nextYears: Record<number, boolean> = {}
    const nextTerms: Record<string, boolean> = {}

    courseList.forEach((course) => {
      if (!course?.year || !course?.term) return
      nextYears[course.year] = true
      nextTerms[`${course.year}::${course.term}`] = true
    })

    if (Object.keys(nextYears).length > 0) {
      setOpenYears((prev) => ({ ...prev, ...nextYears }))
    }
    if (Object.keys(nextTerms).length > 0) {
      setOpenTerms((prev) => ({ ...prev, ...nextTerms }))
    }
  }, [])

  const highlightCourseCard = useCallback((courseId: string) => {
    if (typeof document === "undefined") return
    const el = document.getElementById(`course-card-${courseId}`)
    if (!el) return

    const highlightClasses = [
      "ring-2",
      "ring-blue-400",
      "dark:ring-blue-500",
      "ring-offset-2",
      "ring-offset-white",
      "dark:ring-offset-gray-900",
    ]

    highlightClasses.forEach((cls) => el.classList.add(cls))
    window.setTimeout(() => {
      highlightClasses.forEach((cls) => el.classList.remove(cls))
    }, 1600)
  }, [])


  const revealCourseCard = useCallback(
    (courseId: string) => {
      if (typeof document === "undefined") return

      const targetCourse = courses.find((course) => course.id === courseId)
      if (!targetCourse) return

      openGroupsForCourses([targetCourse])

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          const el = document.getElementById(`course-card-${courseId}`)
          if (!el) return
          el.scrollIntoView({ behavior: "smooth", block: "center" })
          highlightCourseCard(courseId)
        })
      })
    },
    [courses, openGroupsForCourses, highlightCourseCard],
  )

  const undoLastAction = useCallback(() => {
    if (actionHistory.length === 0) return

    const lastAction = actionHistory[0]
    const changesById = new Map(lastAction.changes.map((change) => [change.courseId, change.fromStatus]))
    const focusCourseId = lastAction.changes[0]?.courseId ?? null

    setCourses((prevCourses) => {
      const nextCourses = prevCourses.map((course) => {
        const restoredStatus = changesById.get(course.id)
        if (!restoredStatus || course.status === restoredStatus) return course
        return { ...course, status: restoredStatus }
      })
      saveCourseStatuses(nextCourses)
      return nextCourses
    })

    setActionHistory((prev) => prev.slice(1))
    setSaveMessage(`Undid: ${lastAction.description}`)
    window.setTimeout(() => setSaveMessage(null), 3000)

    if (focusCourseId) {
      revealCourseCard(focusCourseId)
    }
  }, [actionHistory, revealCourseCard])

  const commitBulkStatusUpdate = useCallback((updatedCourses: Course[], message: string) => {
    recordStatusHistory(message, courses, updatedCourses)
    setCourses(updatedCourses)
    saveCourseStatuses(updatedCourses)
    setSaveMessage(message)
    setTimeout(() => setSaveMessage(null), 3000)
  }, [courses, recordStatusHistory])

  const openPendingActivationConfirmation = useCallback(() => {
    if (filterStatus !== "pending" || eligiblePendingVisibleCourses.length === 0) return

    const eligibleCount = eligiblePendingVisibleCourses.length

    setPendingActivationConfirmState({
      eligibleCourses: eligiblePendingVisibleCourses
        .map(({ id, code, name }) => ({ id, code, name }))
        .sort((a, b) => a.code.localeCompare(b.code)),
      blockedVisibleCount: Math.max(0, pendingVisibleCourses.length - eligibleCount),
    })
  }, [eligiblePendingVisibleCourses, filterStatus, pendingVisibleCourses.length])

  const cancelPendingActivation = useCallback(() => {
    setPendingActivationConfirmState(null)
  }, [])

  const confirmPendingActivation = useCallback(() => {
    if (!pendingActivationConfirmState) return

    const previewedCourseIds = new Set(pendingActivationConfirmState.eligibleCourses.map((course) => course.id))
    const coursesById = new Map(courses.map((course) => [course.id, course]))
    const stillEligibleCourseIds = new Set(
      courses
        .filter(
          (course) =>
            previewedCourseIds.has(course.id) &&
            course.status === "pending" &&
            hasPassedPrerequisites(course, coursesById),
        )
        .map((course) => course.id),
    )
    const updatedCount = stillEligibleCourseIds.size

    if (updatedCount > 0) {
      const updatedCourses = courses.map((course) =>
        stillEligibleCourseIds.has(course.id)
          ? { ...course, status: "active" as CourseStatus }
          : course,
      )
      const courseLabel = updatedCount === 1 ? "course" : "courses"
      commitBulkStatusUpdate(updatedCourses, `Marked ${updatedCount} eligible pending ${courseLabel} as active`)
    }
    setPendingActivationConfirmState(null)
  }, [commitBulkStatusUpdate, courses, pendingActivationConfirmState])

  const markVisibleActiveAsPassed = useCallback(() => {
    if (filterStatus !== "active" || activeVisibleCourseIds.length === 0) return
    const targetIds = new Set(activeVisibleCourseIds)
    const result = applyBulkPassWithPrerequisiteCascade(courses, targetIds)
    const updatedTargetCount = result.updatedTargetCount
    const prerequisiteUpdateCount = result.prerequisiteUpdateCount
    const nextMessage =
      prerequisiteUpdateCount > 0
        ? `Marked ${updatedTargetCount} active course(s) as passed and updated ${prerequisiteUpdateCount} prerequisite(s)`
        : `Marked ${updatedTargetCount} active course(s) as passed`
    const nextCoursesConfirmation = buildNextCoursesConfirmation(result.updatedCourses, targetIds, nextMessage)

    if (prerequisiteUpdateCount > 0) {
      const passedCourses = getCoursesMarkedPassed(courses, result.updatedCourses)
      setBulkPrereqConfirmState({
        title: "Confirm prerequisite updates",
        description: `This action will automatically mark ${prerequisiteUpdateCount} prerequisite course(s) as Passed before marking selected active courses as Passed.`,
        applyLabel: "Proceed with updates",
        updatedCourses: result.updatedCourses,
        successMessage: nextMessage,
        passedCourses,
        ...(nextCoursesConfirmation ? { nextCoursesConfirmState: nextCoursesConfirmation } : {}),
      })
    } else if (nextCoursesConfirmation) {
      setNextCoursesConfirmState(nextCoursesConfirmation)
    } else {
      commitBulkStatusUpdate(result.updatedCourses, nextMessage)
    }
  }, [
    filterStatus,
    activeVisibleCourseIds,
    applyBulkPassWithPrerequisiteCascade,
    courses,
    commitBulkStatusUpdate,
    getCoursesMarkedPassed,
  ])

  const declineNextCoursesActivation = useCallback(() => {
    if (!nextCoursesConfirmState) return
    commitBulkStatusUpdate(nextCoursesConfirmState.passOnlyCourses, nextCoursesConfirmState.passOnlyMessage)
    setNextCoursesConfirmState(null)
  }, [commitBulkStatusUpdate, nextCoursesConfirmState])

  const confirmNextCoursesActivation = useCallback(() => {
    if (!nextCoursesConfirmState) return
    commitBulkStatusUpdate(
      nextCoursesConfirmState.coursesWithNextActive,
      nextCoursesConfirmState.withNextActiveMessage,
    )
    setNextCoursesConfirmState(null)
  }, [commitBulkStatusUpdate, nextCoursesConfirmState])

  const markFutureCoursesAsActive = useCallback(
    (targetCourses: Course[], scopeLabel: string) => {
      if (filterStatus !== "future" || targetCourses.length === 0) return

      const targetIds = new Set(targetCourses.map((course) => course.id))
      const result = applyBulkFutureActivation(courses, targetIds)
      const nextMessage =
        result.prerequisiteUpdateCount > 0
          ? `Marked ${targetCourses.length} ${scopeLabel} course(s) as active and updated ${result.prerequisiteUpdateCount} prerequisite(s) to passed`
          : `Marked ${targetCourses.length} ${scopeLabel} course(s) as active`

      if (result.prerequisiteUpdateCount > 0) {
        const passedCourses = getCoursesMarkedPassed(courses, result.updatedCourses)
        setBulkPrereqConfirmState({
          title: "Confirm prerequisite updates",
          description: `This action will automatically mark ${result.prerequisiteUpdateCount} prerequisite course(s) as Passed before marking selected ${scopeLabel} courses as Active.`,
          applyLabel: "Proceed with updates",
          updatedCourses: result.updatedCourses,
          successMessage: nextMessage,
          passedCourses,
        })
      } else {
        commitBulkStatusUpdate(result.updatedCourses, nextMessage)
      }
    },
    [applyBulkFutureActivation, commitBulkStatusUpdate, courses, filterStatus, getCoursesMarkedPassed],
  )

  const markVisibleFutureAsActive = useCallback(() => {
    markFutureCoursesAsActive(courses.filter((course) => canTakeNext(course)), "future")
  }, [courses, markFutureCoursesAsActive])



  const revealSearchResults = useCallback(
    (term: string, selectedCourseId?: string) => {
      const normalized = term.trim()
      if (!normalized) return

      const matched = courses.filter((course) => matchesCourseSearch(course, normalized))
      if (matched.length === 0) return

      openGroupsForCourses(matched)

      const targetId = selectedCourseId || matched[0]?.id
      if (!targetId || typeof document === "undefined") return

      window.requestAnimationFrame(() => {
        const el = document.getElementById(`course-card-${targetId}`)
        if (!el) return
        el.scrollIntoView({ behavior: "smooth", block: "center" })
        highlightCourseCard(targetId)
      })
    },
    [courses, matchesCourseSearch, openGroupsForCourses, highlightCourseCard],
  )

  const prereqDialogActionLabel = prereqDialogState
    ? `Mark prerequisites as ${formatStatusLabel(
        PREREQ_TARGET_STATUS[prereqDialogState.targetStatus] ?? "pending",
      )}`
    : "Confirm updates"

  const applyStatusChange = (
    courseId: string,
    newStatus: CourseStatus,
    statusOverrides: Record<string, CourseStatus> = {},
  ) => {
    const targetCourse = findCourseById(courseId)
    if (!targetCourse) return

    const historyDescription = `Updated ${getDisplayCode(targetCourse.code)} to ${formatStatusLabel(newStatus)}`

    let previousCoursesSnapshot: Course[] = courses
    let nextCoursesSnapshot: Course[] = courses

    setCourses((prevCourses) => {
      previousCoursesSnapshot = prevCourses
      const updatedCourses: Course[] = prevCourses.map((course): Course => {
        if (course.id === courseId) {
          return { ...course, status: newStatus }
        }

        const overrideStatus = statusOverrides[course.id]
        if (!overrideStatus) return course

        // Never downgrade a completed course to active when cascading an "active" status.
        if (course.status === "passed" && overrideStatus === "active") {
          return course
        }

        if (course.status === overrideStatus) {
          return course
        }

        return { ...course, status: overrideStatus }
      })

      nextCoursesSnapshot = updatedCourses
      saveCourseStatuses(updatedCourses)
      return updatedCourses
    })

    recordStatusHistory(historyDescription, previousCoursesSnapshot, nextCoursesSnapshot)
  }

  // Handle status change for a course
  const handleStatusChange = (courseId: string, newStatus: CourseStatus) => {
    const targetCourse = findCourseById(courseId)
    if (!targetCourse) return

    const labPairOverrides = buildLabPairOverrides(targetCourse, newStatus)

    const dependentDowngrades =
      dependencyDataAvailable &&
      dependentCoursesMap.size > 0 &&
      targetCourse.status === "passed" &&
      newStatus !== "passed"
        ? buildDependentDowngradeOverrides(targetCourse, newStatus, dependentCoursesMap, findCourseById)
        : {}
    const hasDependentDowngrades = Object.keys(dependentDowngrades).length > 0
    let immediateDependentOverrides: Record<string, CourseStatus> | undefined = undefined

    if (hasDependentDowngrades) {
      const affectedCourses = Object.entries(dependentDowngrades)
        .map(([id, status]) => {
          const dependentCourse = findCourseById(id)
          if (!dependentCourse) return null
          return { course: dependentCourse, nextStatus: status }
        })
        .filter((entry): entry is DependentRollbackPreview => Boolean(entry))

      if (affectedCourses.length > 0) {
        setDependentRollbackDialogState({
          course: targetCourse,
          targetStatus: newStatus,
          overrides: dependentDowngrades,
          affectedCourses,
        })
        return
      }

      immediateDependentOverrides = dependentDowngrades
    }

    if (dependencyDataAvailable && (newStatus === "passed" || newStatus === "active")) {
      const cascadePreview = getCascadePreview(targetCourse, newStatus)
      if (cascadePreview) {
        setPrereqDialogState({
          course: targetCourse,
          targetStatus: newStatus,
          cascadeTree: cascadePreview.cascadeTree,
          overrides: cascadePreview.overrides,
          stats: cascadePreview.stats,
          dependentRollbacks: dependentDowngrades,
        })
        return
      }
    }

    const mergedOverrides = {
      ...labPairOverrides,
      ...(immediateDependentOverrides ?? {}),
    }

    applyStatusChange(courseId, newStatus, mergedOverrides)
  }

  const confirmPrereqCascade = () => {
    if (!prereqDialogState) return
    const downgradeEntries = prereqDialogState.dependentRollbacks
    const hasDowngrades = Object.keys(downgradeEntries || {}).length > 0
    const labPairOverrides = buildLabPairOverrides(prereqDialogState.course, prereqDialogState.targetStatus)
    const combinedOverrides = hasDowngrades
      ? { ...labPairOverrides, ...downgradeEntries, ...prereqDialogState.overrides }
      : { ...labPairOverrides, ...prereqDialogState.overrides }
    applyStatusChange(prereqDialogState.course.id, prereqDialogState.targetStatus, combinedOverrides)
    setPrereqDialogState(null)
  }

  const skipPrereqCascade = () => {
    if (!prereqDialogState) return
    const downgradeEntries = prereqDialogState.dependentRollbacks
    const hasDowngrades = Object.keys(downgradeEntries || {}).length > 0
    const labPairOverrides = buildLabPairOverrides(prereqDialogState.course, prereqDialogState.targetStatus)
    const combinedOverrides = hasDowngrades ? { ...labPairOverrides, ...downgradeEntries } : labPairOverrides

    applyStatusChange(prereqDialogState.course.id, prereqDialogState.targetStatus, combinedOverrides)
    setPrereqDialogState(null)
  }

  const cancelDependentRollback = () => {
    setDependentRollbackDialogState(null)
  }

  const confirmDependentRollback = () => {
    if (!dependentRollbackDialogState) return
    const labPairOverrides = buildLabPairOverrides(
      dependentRollbackDialogState.course,
      dependentRollbackDialogState.targetStatus,
    )
    const combinedOverrides = { ...labPairOverrides, ...dependentRollbackDialogState.overrides }
    applyStatusChange(
      dependentRollbackDialogState.course.id,
      dependentRollbackDialogState.targetStatus,
      combinedOverrides,
    )
    setDependentRollbackDialogState(null)
  }

  const skipDependentRollbackUpdates = () => {
    if (!dependentRollbackDialogState) return
    const labPairOverrides = buildLabPairOverrides(
      dependentRollbackDialogState.course,
      dependentRollbackDialogState.targetStatus,
    )
    applyStatusChange(dependentRollbackDialogState.course.id, dependentRollbackDialogState.targetStatus, labPairOverrides)
    setDependentRollbackDialogState(null)
  }

  // Toggle year collapsible
  const toggleYear = (year: number) => {
    setOpenYears((prev) => ({ ...prev, [year]: !prev[year] }))
  }

  const setTermOpen = (key: string, isOpen: boolean) => {
    setOpenTerms((prev) => ({ ...prev, [key]: isOpen }))
  }

  const toggleCourseExpansion = (courseId: string) => {
    setExpandedCourseId((prevId) => (prevId === courseId ? null : courseId))
  }

  // Check if all courses in a year are passed
  const areAllCoursesPassed = (year: number): boolean => {
    const yearCourses = courses.filter((course) => course.year === year)
    return yearCourses.length > 0 && yearCourses.every((course) => course.status === "passed")
  }

  // Check if all courses in a term are passed
  const areAllTermCoursesPassed = (year: number, term: string): boolean => {
    const termCourses = courses.filter((course) => course.year === year && course.term === term)
    return termCourses.length > 0 && termCourses.every((course) => course.status === "passed")
  }

  // Mark all courses in a specific year as passed
  const markYearAsPassed = (year: number, e: React.MouseEvent) => {
    e.stopPropagation() // Prevent triggering the collapsible
    const yearCourses = courses.filter((course) => course.year === year)
    const passedCourses = yearCourses.filter((course) => course.status === "passed")
    const allPassed = yearCourses.length === passedCourses.length

    if (allPassed) {
      const updatedCourses = courses.map((course: Course) =>
        course.year === year ? { ...course, status: "pending" as CourseStatus } : course,
      )
      commitBulkStatusUpdate(updatedCourses, `Marked Year ${year} courses as pending`)
      return
    }

    const result = applyBulkPassWithPrerequisiteCascade(courses, new Set(yearCourses.map((course) => course.id)))
    const nextMessage =
      result.prerequisiteUpdateCount > 0
        ? `Marked Year ${year} courses as passed and updated ${result.prerequisiteUpdateCount} prerequisite(s)`
        : `Marked Year ${year} courses as passed`

    if (result.prerequisiteUpdateCount > 0) {
      const passedCourses = getCoursesMarkedPassed(courses, result.updatedCourses)
      setBulkPrereqConfirmState({
        title: "Confirm prerequisite updates",
        description: `This action will automatically mark ${result.prerequisiteUpdateCount} prerequisite course(s) as Passed before marking Year ${year} courses as Passed.`,
        applyLabel: "Proceed with updates",
        updatedCourses: result.updatedCourses,
        successMessage: nextMessage,
        passedCourses,
      })
      return
    }

    commitBulkStatusUpdate(result.updatedCourses, nextMessage)
  }

  // Toggle all courses in a specific term between passed and pending
  const markTermAsPassed = (year: number, term: string) => {
    const termCourses = courses.filter((course) => course.year === year && course.term === term)
    const passedCourses = termCourses.filter((course) => course.status === "passed")
    const allPassed = termCourses.length === passedCourses.length

    if (allPassed) {
      const updatedCourses = courses.map((course: Course) =>
        course.year === year && course.term === term
          ? { ...course, status: "pending" as CourseStatus }
          : course,
      )
      commitBulkStatusUpdate(updatedCourses, `Marked Year ${year} ${term} courses as pending`)
      return
    }

    const result = applyBulkPassWithPrerequisiteCascade(courses, new Set(termCourses.map((course) => course.id)))
    const nextMessage =
      result.prerequisiteUpdateCount > 0
        ? `Marked Year ${year} ${term} courses as passed and updated ${result.prerequisiteUpdateCount} prerequisite(s)`
        : `Marked Year ${year} ${term} courses as passed`

    if (result.prerequisiteUpdateCount > 0) {
      const passedCourses = getCoursesMarkedPassed(courses, result.updatedCourses)
      setBulkPrereqConfirmState({
        title: "Confirm prerequisite updates",
        description: `This action will automatically mark ${result.prerequisiteUpdateCount} prerequisite course(s) as Passed before marking Year ${year} ${term} courses as Passed.`,
        applyLabel: "Proceed with updates",
        updatedCourses: result.updatedCourses,
        successMessage: nextMessage,
        passedCourses,
      })
      return
    }

    commitBulkStatusUpdate(result.updatedCourses, nextMessage)
  }

  // Download course progress as JSON file
  const downloadProgress = () => {
    trackAnalyticsEvent("course_tracker.download_progress_click", {
      startYear,
      currentYearLevel,
      currentTerm,
      courseCount: courses.length,
    })
    // Compose profile and gamification data for export
    const levelInfo = calculateLevelInfo(gamificationState.xp)
    const rankTier = getRankTier(levelInfo.level)
    const snapshot = {
      version: 4,
      exportedAt: new Date().toISOString(),
      tracker: {
        startYear,
        currentYearLevel,
        currentTerm,
      },
      profile: {
        ...profileState,
        xp: gamificationState.xp,
        level: levelInfo.level,
        rank: rankTier.name,
        badges: gamificationState.unlockedBadges,
      },
      courses,
      courseCodeAliases,
    }
    const dataStr = JSON.stringify(snapshot, null, 2)
    const dataUri = `data:application/json;charset=utf-8,${encodeURIComponent(dataStr)}`

    const exportFileDefaultName = `course-progress-${new Date().toISOString().slice(0, 10)}.json`

    const linkElement = document.createElement("a")
    linkElement.setAttribute("href", dataUri)
    linkElement.setAttribute("download", exportFileDefaultName)
    linkElement.click()

    trackAnalyticsEvent("course_tracker.download_progress_success", { courseCount: courses.length })

    setSaveMessage("Course progress and timeline downloaded successfully")
    setTimeout(() => setSaveMessage(null), 3000)
  }

  // Upload course progress from JSON file
  const uploadProgress = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const fileName = file.name

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string
        const parsed = JSON.parse(content)

        let parsedCourses: Course[] | null = null
        let parsedTracker: Partial<TrackerPreferences> | null = null
        let parsedAliases: Record<string, { canonical: string; displayAlias?: boolean }> | null = null

        const parseAliasMap = (
          candidate: unknown,
        ): Record<string, { canonical: string; displayAlias?: boolean }> | null => {
          if (!candidate || typeof candidate !== "object") return null
          const entries = Object.entries(candidate as Record<string, unknown>).filter(([key]) => typeof key === "string")
          if (entries.length === 0) return null
          const next: Record<string, { canonical: string; displayAlias?: boolean }> = {}
          entries.forEach(([key, value]) => {
            if (typeof value === "string") {
              next[key.toUpperCase()] = { canonical: value.toUpperCase(), displayAlias: true }
              return
            }
            if (value && typeof value === "object" && typeof (value as any).canonical === "string") {
              const canonical = (value as any).canonical.toUpperCase()
              const displayAlias = (value as any).displayAlias !== false
              next[key.toUpperCase()] = { canonical, displayAlias }
            }
          })
          return Object.keys(next).length ? next : null
        }

        let parsedProfile: any = null
        if (Array.isArray(parsed)) {
          parsedCourses = parsed as Course[]
        } else if (parsed && typeof parsed === "object" && Array.isArray(parsed.courses)) {
          parsedCourses = parsed.courses as Course[]
          if (parsed.tracker && typeof parsed.tracker === "object") {
            parsedTracker = parsed.tracker as Partial<TrackerPreferences>
          }
          parsedAliases =
            parseAliasMap((parsed as Record<string, unknown>).courseCodeAliases) ||
            parseAliasMap((parsed as Record<string, unknown>).aliases)
          if (parsed.profile && typeof parsed.profile === "object") {
            parsedProfile = parsed.profile
          }
        }

        if (
          !parsedCourses ||
          !parsedCourses.every(
            (course) =>
              course.id && course.code && course.name && ["passed", "active", "pending"].includes(course.status),
          )
        ) {
          throw new Error("Invalid course data format")
        }

        const hydrated = hydrateCourses(parsedCourses as Course[])
        registerExternalCourses(hydrated)
        setCourses(hydrated)
        setActionHistory([])
        saveCourseStatuses(hydrated)

        if (parsedTracker) {
          let nextStartYear = startYear
          let nextYearLevel = currentYearLevel
          let nextTerm: TermName = currentTerm

          if (typeof parsedTracker.startYear === "number" && parsedTracker.startYear >= 2000 && parsedTracker.startYear <= 2100) {
            nextStartYear = parsedTracker.startYear
            setStartYear(nextStartYear)
            setSetupStartYearInput(String(nextStartYear))
          }
          if (
            typeof parsedTracker.currentYearLevel === "number" &&
            Number.isFinite(parsedTracker.currentYearLevel) &&
            parsedTracker.currentYearLevel >= 1
          ) {
            nextYearLevel = Math.floor(parsedTracker.currentYearLevel)
            ensureYearOption(nextYearLevel)
            setCurrentYearLevel(nextYearLevel)
            setSetupYearLevel(nextYearLevel)
          }
          if (
            typeof parsedTracker.currentTerm === "string" &&
            TERM_SEQUENCE.includes(parsedTracker.currentTerm as TermName)
          ) {
            nextTerm = parsedTracker.currentTerm as TermName
            setCurrentTerm(nextTerm)
            setSetupTerm(nextTerm)
          }

          saveTrackerPreferences({ startYear: nextStartYear, currentYearLevel: nextYearLevel, currentTerm: nextTerm })
        }

        if (parsedAliases) {
          setCourseCodeAliases(parsedAliases)
          registerAliasMap(parsedAliases)
          try {
            window.localStorage.setItem("courseCodeAliases", JSON.stringify(parsedAliases))
          } catch (err) {
            console.error("Failed to persist course code aliases from import", err)
          }
        }

        // Restore profile and gamification state if present
        if (parsedProfile) {
          if (typeof parsedProfile.name === "string") setProfileState((prev) => ({ ...prev, name: parsedProfile.name }))
          if (typeof parsedProfile.program === "string") setProfileState((prev) => ({ ...prev, program: parsedProfile.program }))
          if (typeof parsedProfile.year === "number") setProfileState((prev) => ({ ...prev, year: parsedProfile.year }))
          if (typeof parsedProfile.expectedGraduation === "string" || parsedProfile.expectedGraduation === null)
            setProfileState((prev) => ({ ...prev, expectedGraduation: parsedProfile.expectedGraduation }))
          if (typeof parsedProfile.cardColor === "string") setProfileState((prev) => ({ ...prev, cardColor: parsedProfile.cardColor }))
          if (typeof parsedProfile.xp === "number") setGamificationState((prev) => ({ ...prev, xp: parsedProfile.xp }))
          if (Array.isArray(parsedProfile.badges)) setGamificationState((prev) => ({ ...prev, unlockedBadges: parsedProfile.badges }))
        }

        setSetupUploadStatus({ fileName, uploadedAt: Date.now() })
        showImportSuccessPrompt({
          title: "Backup uploaded",
          description: "Backup file imported successfully. Dismiss this prompt to continue and see XP/level-up rewards.",
        })
      } catch (error) {
        console.error("Error parsing course progress file:", error)
        setSaveMessage("Error importing course progress: Invalid file format")
        setTimeout(() => setSaveMessage(null), 3000)
        setSetupUploadStatus(null)
      }
    }
    reader.readAsText(file)

    // Reset the file input
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  // Save current progress to localStorage
  const saveProgress = () => {
    saveCourseStatuses(courses)
    saveTrackerPreferences({ startYear, currentYearLevel, currentTerm })
  }

  // Handle start year change
  const handleStartYearChange = (eOrValue: React.ChangeEvent<HTMLInputElement> | string) => {
    // Accept either an event or a raw string value so the child component can call with a string
    const valueStr = typeof eOrValue === "string" ? eOrValue : eOrValue.target.value
    const year = Number.parseInt(valueStr)
    if (!isNaN(year) && year >= 2000 && year <= 2100) {
      setStartYear((prev) => {
        if (prev !== year) {
          trackAnalyticsEvent("course_tracker.start_year_set", { year })
        }
        return year
      })
    }
    // If the value is empty or invalid, do not update startYear to allow the user to edit freely on mobile
  }

  // --- JSX ---
  return (
    <>
      <input
        type="file"
        ref={fileInputRef}
        accept=".json"
        onChange={uploadProgress}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      />
      <input
        type="file"
        ref={curriculumFileInputRef}
        accept=".html,.htm"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (!file) return

          trackAnalyticsEvent("course_tracker.curriculum_import_file", { filename: file.name })
          const reader = new FileReader()
          reader.onload = (loadEvent) => {
            try {
              const html = loadEvent.target?.result as string
              const parsed = parseCurriculumHtml(html) as Course[]
              if (!parsed || parsed.length === 0) {
                trackAnalyticsEvent("course_tracker.curriculum_import_failed", { reason: "no_courses" })
                setSaveMessage("No courses found in the provided HTML file")
                window.setTimeout(() => setSaveMessage(null), 3000)
                return
              }

              const hydrated = hydrateCourses(parsed as Course[])
              registerExternalCourses(hydrated)
              setCourses(hydrated)
              setActionHistory([])
              saveCourseStatuses(hydrated)
              trackAnalyticsEvent("course_tracker.curriculum_import_success", { courseCount: hydrated.length })
              showImportSuccessPrompt({
                title: "Curriculum imported",
                description: "Curriculum file loaded successfully. Dismiss this prompt to continue and see progress rewards.",
              })
            } catch (error) {
              console.error(error)
              trackAnalyticsEvent("course_tracker.curriculum_import_failed", { reason: "parse_error" })
              setSaveMessage("Failed to parse curriculum HTML file")
              window.setTimeout(() => setSaveMessage(null), 3000)
            }
          }
          reader.readAsText(file)
          event.target.value = ""
        }}
        tabIndex={-1}
        aria-label="Import curriculum HTML file"
        className="sr-only"
      />
      <TooltipProvider delayDuration={250} skipDelayDuration={0}>
        {typeof document !== "undefined" &&
          createPortal(
            <AnimatePresence>
              {rewardOverlay?.open && (
                <motion.div
                  className="fixed inset-0 z-[20050] flex items-center justify-center bg-black/75 backdrop-blur-sm"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  onPointerDownCapture={(event) => event.stopPropagation()}
                  onClick={handleRewardOverlayBackdropClick}
                >
                  <motion.div
                    className="relative mx-4 w-full max-w-4xl overflow-hidden rounded-3xl border border-amber-200/20 bg-gradient-to-br from-amber-900/80 via-neutral-900 to-black px-6 py-10 text-center text-amber-50 shadow-[0_20px_120px_rgba(0,0,0,0.45)]"
                    initial={{ scale: 0.94, opacity: 0, y: 18 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.96, opacity: 0, y: 12 }}
                    transition={{ duration: 0.28, ease: "easeOut" }}
                  >
                    <div className="pointer-events-none absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, rgba(255, 255, 255, 0.08), transparent 30%), radial-gradient(circle at 80% 0%, rgba(255, 185, 51, 0.12), transparent 26%)" }} />

                    <div className="relative flex flex-col items-center gap-6">
                      <div className="relative flex items-center justify-center">
                        <motion.div
                          className="absolute h-52 w-52 rounded-[32%] bg-gradient-to-br from-amber-500/60 via-orange-500/40 to-yellow-400/50 blur-3xl"
                          animate={{ scale: [1, 1.04, 1] }}
                          transition={{ repeat: Infinity, duration: 3.6, ease: "easeInOut" }}
                        />
                        <motion.div
                          className="relative h-40 w-40 rounded-2xl bg-gradient-to-br from-[#ffb347] via-[#ff6a00] to-[#b31217] p-3 shadow-[0_10px_50px_rgba(255,140,0,0.45)]"
                          animate={{ rotate: [0, 1.5, -1.5, 0] }}
                          transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
                        >
                          <div className="h-full w-full rounded-xl border border-amber-200/50 bg-gradient-to-br from-[#2b0c0c] via-[#3d0f0f] to-[#1f0a0a] shadow-inner" />
                          <div className="absolute inset-3 rounded-xl border border-white/15" />
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                            <motion.div
                              key={`${rewardRankTier?.name ?? "rank-icon"}-icon`}
                              initial={{ scale: 0.85, opacity: 0, rotate: -4 }}
                              animate={{ scale: 1, opacity: 1, rotate: 0 }}
                              exit={{ scale: 0.9, opacity: 0, rotate: 4 }}
                              transition={{ type: "spring", stiffness: 280, damping: 18 }}
                              className="flex items-center justify-center"
                              style={{ filter: "drop-shadow(0 12px 28px rgba(0,0,0,0.35))" }}
                            >
                              {renderRankIcon(rewardRankTier, "h-16 w-16")}
                            </motion.div>
                            {rewardRankTier && (
                              <motion.span
                                key={`${rewardRankTier.name}-label`}
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -6 }}
                                transition={{ duration: 0.35, ease: "easeOut" }}
                                className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-100"
                                style={{ color: rewardRankTier.text }}
                              >
                                {rewardRankTier.name}
                              </motion.span>
                            )}
                          </div>
                        </motion.div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-sm uppercase tracking-[0.3em] text-amber-200/80">
                          {rewardOverlay.badges.some((b) => b.kind === "year") ? "Year Mastered" : "Term Completed"}
                        </p>
                        <h2 className="text-3xl font-bold leading-tight text-amber-50">
                          {rewardOverlay.badges.length > 1
                            ? `${rewardOverlay.badges.length} badges unlocked`
                            : rewardOverlay.badges[0]?.label ?? "Badge unlocked"}
                        </h2>
                        <p className="text-sm text-amber-100/80">
                          XP +{rewardOverlay.xpAfter - rewardOverlay.xpBefore}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-3">
                        {rewardOverlay.badges.map((badge) => (
                          <motion.div
                            key={badge.id}
                            className="flex items-center gap-2 rounded-full border border-amber-200/30 bg-amber-50/5 px-3 py-2 shadow-inner"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.25, ease: "easeOut" }}
                          >
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-amber-600 text-sm font-bold text-amber-950 shadow-[0_0_0_2px_rgba(255,255,255,0.15)]">
                              {badge.kind === "year" ? badge.year : badge.term?.replace("Term ", "T")}
                            </span>
                            <div className="text-left">
                              <p className="text-xs font-semibold text-amber-50">{badge.label}</p>
                              <p className="text-[11px] text-amber-100/80">+{badge.xp} XP</p>
                            </div>
                          </motion.div>
                        ))}
                      </div>

                      <div className="w-full max-w-2xl space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-left shadow-inner">
                        {levelStages.length > 0 ? (
                          <AnimatePresence mode="wait">
                            {rewardStage === "old" && levelStages[levelStageIndex] && (
                              <motion.div
                                key={`old-level-card-${rewardStepIndex}-${levelStageIndex}`}
                                initial={{ opacity: 1, y: 0 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -12, scale: 0.98 }}
                                transition={{ duration: 0.38, ease: "easeInOut" }}
                                className="space-y-2"
                              >
                                {(() => {
                                  const stage = levelStages[levelStageIndex]
                                  const fromProgressStart = Math.max(
                                    0,
                                    Math.min(
                                      1,
                                      (stage.xpStart - stage.fromBounds.start) /
                                        Math.max(1, stage.fromBounds.end - stage.fromBounds.start),
                                    ),
                                  )

                                  return (
                                    <>
                                      <div className="flex items-center justify-between text-xs text-amber-100/80">
                                        <span>Level {stage.fromLevel}</span>
                                        <span>{stage.xpStart} XP</span>
                                        <span>Next: {stage.fromBounds.end} XP</span>
                                      </div>
                                      <div className="h-3 overflow-hidden rounded-full bg-white/10">
                                        <motion.div
                                          className="h-full bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500"
                                          initial={{ width: `${Math.round(fromProgressStart * 100)}%` }}
                                          animate={{ width: "100%" }}
                                          transition={{ duration: 0.9, ease: "linear" }}
                                        />
                                      </div>
                                    </>
                                  )
                                })()}
                              </motion.div>
                            )}

                            {rewardStage === "unlock" && (
                              <motion.div
                                key={`unlock-chip-${rewardStepIndex}-${levelStageIndex}`}
                                initial={{ opacity: 0, y: 12, scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -10, scale: 0.98 }}
                                transition={{ duration: 0.46, ease: "easeOut" }}
                                className="flex items-center justify-center gap-2 text-xs font-semibold text-amber-100"
                              >
                                <span className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-3 py-2 text-amber-50 shadow-inner">
                                  <motion.span
                                    initial={{ rotate: -6, scale: 0.85 }}
                                    animate={{ rotate: 0, scale: 1 }}
                                    transition={{ type: "spring", stiffness: 320, damping: 18 }}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-amber-600 text-sm font-bold text-amber-950 shadow-[0_0_0_2px_rgba(255,255,255,0.15)]"
                                  >
                                    {renderRankIcon(rewardRankTier, "h-5 w-5")}
                                  </motion.span>
                                  <span>New level unlocked</span>
                                </span>
                              </motion.div>
                            )}

                            {rewardStage === "new" && levelStages[levelStageIndex] && (
                              <motion.div
                                key={`new-level-card-${rewardStepIndex}-${levelStageIndex}`}
                                initial={{ opacity: 0, y: 14 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 10 }}
                                transition={{ duration: 0.48, ease: "easeOut" }}
                                className="space-y-2"
                              >
                                {(() => {
                                  const stage = levelStages[levelStageIndex]
                                  const toProgressEnd = Math.max(
                                    0,
                                    Math.min(
                                      1,
                                      (stage.xpEnd - stage.toBounds.start) /
                                        Math.max(1, stage.toBounds.end - stage.toBounds.start),
                                    ),
                                  )

                                  return (
                                    <>
                                      <div className="flex items-center justify-between text-xs text-amber-100/80">
                                        <span>Level {stage.toLevel}</span>
                                        <span>{stage.xpEnd} XP</span>
                                        <span>Next: {stage.toBounds.end} XP</span>
                                      </div>
                                      <div className="h-3 overflow-hidden rounded-full bg-white/10">
                                        <motion.div
                                          className="h-full bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500"
                                          initial={{ width: "0%" }}
                                          animate={{ width: `${Math.round(toProgressEnd * 100)}%` }}
                                          transition={{ duration: rewardOverlayProgress?.duration ?? 0.5, ease: "linear" }}
                                        />
                                      </div>
                                    </>
                                  )
                                })()}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        ) : (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs text-amber-100/80">
                              <span>Level {rewardOverlay.levelAfter.level}</span>
                              <span>
                                {rewardOverlay.xpBefore} XP → {rewardOverlay.xpAfter} XP
                              </span>
                              <span>Next: {rewardOverlay.levelAfter.next} XP</span>
                            </div>
                            <div className="h-3 overflow-hidden rounded-full bg-white/10">
                              <motion.div
                                className="h-full bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500"
                                initial={{ width: rewardOverlayProgress?.frames?.[0] ?? "0%" }}
                                animate={{ width: rewardOverlayProgress?.frames ?? ["0%", "0%"] }}
                                transition={{
                                  duration: rewardOverlayProgress?.duration ?? 0.5,
                                  ease: "linear",
                                  times: rewardOverlayProgress?.times,
                                }}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {showContinueHint && (
                        <motion.p
                          className="text-xs uppercase tracking-[0.25em] text-amber-200/70"
                          animate={{ opacity: [0.35, 1, 0.35] }}
                          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                        >
                          Click anywhere to continue
                        </motion.p>
                      )}
                      <p className="text-[11px] text-amber-100/70">
                        You can view all badges earned in Profile.
                      </p>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>,
            document.body,
          )}
        <div className="bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 transition-colors duration-200">
              <div className="hidden md:block mb-6 mt-4">
                <QuickNavigation />
              </div>

        <div className="p-4 md:p-6 lg:p-8 w-full max-w-[95rem] mx-auto font-sans">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <h1 className="text-2xl md:text-3xl font-bold text-center">Course Tracker</h1>
          <div className="flex items-center gap-2">
            {(() => {
              const unmappedCount = Number(gradeImportSummary?.unmatched || 0)
              const hasUnmapped = !gradeImportRunning && unmappedCount > 0
              const importButtonLabel = gradeImportRunning
                ? "Importing Grades..."
                : hasUnmapped
                  ? `${unmappedCount} course unmapped`
                  : gradeImportSummary
                    ? "View Previous Import Grades Summary"
                    : "Auto Import Grades"

              return (
            <Button
              type="button"
              variant="outline"
              className={cn(
                "h-9 gap-2 px-2 sm:px-4",
                hasUnmapped &&
                  "border-red-500 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-500/80 dark:text-red-300 dark:hover:bg-red-900/25 animate-[pulse_2.6s_ease-in-out_infinite]",
              )}
              aria-label={importButtonLabel}
              title={importButtonLabel}
              onClick={gradeImportSummary && !gradeImportRunning ? openPreviousGradeImportSummary : startAutoGradeImport}
              disabled={gradeImportRunning}
            >
              <RefreshCw className={cn("h-4 w-4", gradeImportRunning && "animate-spin")} />
              <span className="hidden sm:inline">{importButtonLabel}</span>
            </Button>
              )
            })()}
            <Dialog open={utilityDialogOpen} onOpenChange={setUtilityDialogOpen}>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Open course tracker tools"
                className="rounded-full border-slate-300 bg-white/80 text-foreground hover:bg-white dark:border-white/40 dark:bg-white/10 dark:hover:bg-white/20"
                onClick={() => setUtilityDialogOpen(true)}
              >
                <Menu className="h-5 w-5" />
              </Button>
              <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Course Tracker Tools</DialogTitle>
                  <DialogDescription>
                    Save, load, import, or reset progress and manage course code aliases in one place.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 pt-1">
                  <SaveLoadControls
                    saveProgress={saveProgress}
                    downloadProgress={downloadProgress}
                    saveMessage={saveMessage}
                    triggerUploadDialog={triggerUploadDialog}
                    triggerCurriculumDialog={triggerCurriculumDialog}
                    setCourses={setCourses}
                    setSaveMessage={setSaveMessage}
                    onImportSuccessPrompt={showImportSuccessPrompt}
                  />
                  <CourseAliasControls
                    courses={courses}
                    onAddAliases={handleAddAliases}
                    courseCodeAliases={courseCodeAliases}
                    onRemoveAlias={handleRemoveAlias}
                    onToggleAliasDisplay={handleToggleAliasDisplay}
                  />
                </div>
              </DialogContent>
            </Dialog>
            <ThemeToggle />
          </div>
        </div>

        {mounted && typeof document !== "undefined"
          ? createPortal(
              <>
                <AnimatePresence>
                  {historyPopupOpen && (
                    <motion.div
                      className="fixed bottom-24 right-6 z-[12000] w-[22rem] max-w-[calc(100vw-1.5rem)] hidden md:block"
                      initial={{ opacity: 0, y: 18, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 18, scale: 0.96 }}
                      transition={{ type: "spring", stiffness: 380, damping: 28 }}
                    >
                      <Card className="overflow-hidden border-2 border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-gray-900">
                        <CardHeader className="space-y-2 pb-3">
                          <div className="flex items-center justify-between gap-3">
                            <CardTitle className="flex items-center gap-2 text-sm">
                              <History className="h-4 w-4 text-blue-500" />
                              Action History
                            </CardTitle>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 gap-2 bg-transparent"
                                onClick={undoLastAction}
                                disabled={actionHistory.length === 0}
                              >
                                <Undo className="h-4 w-4" />
                                Undo Last Action
                              </Button>
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setHistoryPopupOpen(false)} aria-label="Close action history">
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                          <CardDescription className="text-xs text-muted-foreground">
                            Recent course status changes. Undo restores the previous status for the latest action.
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="pt-0">
                          {actionHistory.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No actions recorded yet.</p>
                          ) : (
                            <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                              {actionHistory.map((entry) => (
                                <div key={entry.id} className="rounded-md border p-3 text-sm">
                                  <div className="flex items-start justify-between gap-3">
                                    <div>
                                      <p className="font-medium">{entry.description}</p>
                                      <p className="text-xs text-muted-foreground">{entry.timestamp.toLocaleString()}</p>
                                    </div>
                                    <Badge variant="outline" className="shrink-0">
                                      {entry.type}
                                    </Badge>
                                  </div>
                                  <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                                    {entry.changes.map((change) => {
                                      const course = findCourseById(change.courseId)
                                      return (
                                        <p key={`${entry.id}-${change.courseId}`}>
                                          {(course && getDisplayCode(course.code)) || change.courseId}: {formatStatusLabel(change.fromStatus)} → {formatStatusLabel(change.toStatus)}
                                        </p>
                                      )
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </motion.div>
                  )}
                </AnimatePresence>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setHistoryPopupOpen((prev) => !prev)}
                  aria-label={historyPopupOpen ? "Hide action history" : "Show action history"}
                  className="fixed bottom-24 right-6 z-[12001] h-12 w-12 rounded-full border-slate-300 bg-white/90 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-gray-900/90 hidden md:flex"
                >
                  <History className="h-5 w-5" />
                </Button>

                {/* Mobile Action History Panel (sitting on top of the bottom nav) */}
                {actionHistory.length > 0 && (
                  <motion.div
                    layout
                    initial={false}
                    animate={{
                      height: historyPopupOpen ? "auto" : "56px",
                    }}
                    transition={{
                      type: "spring",
                      stiffness: 300,
                      damping: 30
                    }}
                    className="fixed bottom-[calc(68px+env(safe-area-inset-bottom,0px))] left-4 right-4 z-[8900] overflow-hidden rounded-xl border border-slate-200 bg-white/95 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 md:hidden"
                  >
                    {historyPopupOpen ? (
                      <div className="w-full">
                        <CardHeader className="space-y-1.5 p-4 pb-2">
                          <CardTitle className="flex items-center justify-between text-sm">
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                              <History className="h-4 w-4 text-blue-500" />
                              <span>Action History</span>
                              <Badge variant="secondary" className="h-5 min-w-5 flex items-center justify-center rounded-full p-0 px-1.5 text-[10px]">
                                {actionHistory.length}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs gap-1 px-2.5 bg-transparent animate-none"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  undoLastAction()
                                }}
                                disabled={actionHistory.length === 0}
                              >
                                <Undo className="h-3 w-3" />
                                <span>Undo</span>
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 p-0"
                                onClick={() => setHistoryPopupOpen(false)}
                                aria-label="Collapse action history"
                              >
                                <ChevronUp className="h-4 w-4 text-slate-500" />
                              </Button>
                            </div>
                          </CardTitle>
                          <CardDescription className="text-[10px] leading-snug text-muted-foreground">
                            Recent course status changes. Undo restores the previous status.
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="p-4 pt-0 pb-3">
                          <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                            {actionHistory.map((entry) => (
                              <div key={entry.id} className="rounded-md border p-2.5 text-xs bg-slate-50/50 dark:bg-slate-850/40">
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <p className="font-medium text-slate-700 dark:text-slate-200">{entry.description}</p>
                                    <p className="text-[10px] text-muted-foreground">{entry.timestamp.toLocaleString()}</p>
                                  </div>
                                  <Badge variant="outline" className="shrink-0 text-[10px] py-0 px-1.5 h-5 bg-white dark:bg-slate-900">
                                    {entry.type}
                                  </Badge>
                                </div>
                                <div className="mt-1.5 space-y-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                                  {entry.changes.map((change) => {
                                    const course = findCourseById(change.courseId)
                                    return (
                                      <p key={`${entry.id}-${change.courseId}`}>
                                        {(course && getDisplayCode(course.code)) || change.courseId}: {formatStatusLabel(change.fromStatus)} → {formatStatusLabel(change.toStatus)}
                                      </p>
                                    )
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </div>
                    ) : (
                      <div
                        className="flex h-14 flex-col items-center justify-center p-3 cursor-pointer hover:bg-slate-50/50 dark:hover:bg-slate-800/20"
                        onClick={() => setHistoryPopupOpen(true)}
                      >
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                          <History className="h-4 w-4 text-blue-500" />
                          <span>Action History</span>
                          <Badge variant="secondary" className="h-5 min-w-5 flex items-center justify-center rounded-full p-0 px-1.5 text-[10px]">
                            {actionHistory.length}
                            {/* VIEW PLAN ACTIONS & UNSCHEDULED */}
                          </Badge>
                        </div>
                        <ChevronDown className="h-3.5 w-3.5 text-slate-500 mt-1" />
                      </div>
                    )}
                  </motion.div>
                )}
              </>,
              document.body,
            )
          : null}

  {/* Non-CpE Student Notice */}
  <NonCpeNotice onReportIssue={() => setFeedbackDialogOpen(true)} />
  <FeedbackDialog open={feedbackDialogOpen} onOpenChange={setFeedbackDialogOpen} defaultSubject="Non-CpE curriculum import issue" />

        {gradeImportError && (
          <Alert className="mb-4 border-red-300 bg-red-50 text-red-800 dark:border-red-400/40 dark:bg-red-500/10 dark:text-red-100">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{gradeImportError}</AlertDescription>
          </Alert>
        )}

        <Dialog
          open={gradeImportRunning || gradeImportFetchedSuccess}
          onOpenChange={() => {
            // Keep status dialog controlled by import lifecycle.
          }}
        >
          <DialogContent
            className="max-w-md"
            onInteractOutside={(event) => event.preventDefault()}
            onEscapeKeyDown={(event) => event.preventDefault()}
          >
            <DialogHeader>
              <DialogTitle>{gradeImportFetchedSuccess ? "Progress fetched successfully" : "Auto Grade Import Running"}</DialogTitle>
              <DialogDescription>
                {gradeImportFetchedSuccess
                  ? "We fetched your portal progress and are applying it to your Course Tracker now."
                  : "Keep this tab open while we fetch your grade report. If the portal redirected unexpectedly, you can launch auto import again."}
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-md border p-3 text-sm text-muted-foreground">
              {gradeImportFetchedSuccess
                ? "Successfully fetched your progress. Preparing import summary..."
                : "Waiting for the extension to finish extracting and send your grades."}
            </div>
            <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
              <Button
                variant="outline"
                className="w-full sm:w-auto"
                onClick={startAutoGradeImport}
              >
                <RefreshCw className={cn("mr-2 h-4 w-4", gradeImportRunning && !gradeImportFetchedSuccess && "animate-spin")} />
                Launch Auto Import Again
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {shouldShowDependencyNotice && (
          <Alert className="mb-6 border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/10 dark:text-amber-100">
            <div className="flex w-full items-start gap-3">
              <AlertCircle className="h-5 w-5 flex-shrink-0" />
              <div className="flex-1 text-sm">
                <AlertTitle className="mb-1 text-base">Prerequisite details missing</AlertTitle>
                <AlertDescription>
                  The curriculum you imported doesn&apos;t include prerequisite/required-for data, so we&apos;re skipping the
                  auto-update confirmation step. You can still update course statuses freely.
                </AlertDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={dismissDependencyNotice} className="h-7 px-2">
                Dismiss
              </Button>
            </div>
          </Alert>
        )}

        <Dialog
          open={Boolean(importSuccessPrompt)}
          onOpenChange={(open) => {
            if (!open) dismissImportSuccessPrompt()
          }}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{importSuccessPrompt?.title ?? "Import successful"}</DialogTitle>
              <DialogDescription>
                {importSuccessPrompt?.description ?? "Your file was imported successfully."}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button size="sm" className="h-9 text-sm" onClick={dismissImportSuccessPrompt}>
                Continue
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={gradeImportSummaryOpen}
          onOpenChange={(open) => {
            if (!open) {
              closeGradeImportSummary("other")
              return
            }
            setGradeImportSummaryOpen(true)
          }}
        >
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Auto Grade Import Summary</DialogTitle>
              <DialogDescription>
                Review imported attempts and map unmatched course codes before applying all records.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div className="rounded-md border p-2">
                  <p className="text-xs text-muted-foreground">Run ID</p>
                  <p className="font-medium">{gradeImportSummary?.runId || "-"}</p>
                </div>
                <div className="rounded-md border p-2">
                  <p className="text-xs text-muted-foreground">Extracted</p>
                  <p className="font-medium">{gradeImportSummary?.extracted ?? 0}</p>
                </div>
                <div className="rounded-md border p-2">
                  <p className="text-xs text-muted-foreground">Matched</p>
                  <p className="font-medium">{gradeImportSummary?.matched ?? 0}</p>
                </div>
                <div className="rounded-md border p-2">
                  <p className="text-xs text-muted-foreground">Unmatched</p>
                  <p className="font-medium">{gradeImportSummary?.unmatched ?? 0}</p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <p className="text-sm font-medium">Completion Sound Alert</p>
                  <p className="text-xs text-muted-foreground">Play alert while tab is inactive and stop when focused.</p>
                </div>
                <Switch checked={gradeImportSoundEnabled} onCheckedChange={setGradeImportSoundEnabled} />
              </div>

              {importedAttemptsByTermYear.length > 0 && (
                <div className="space-y-3">
                  <p className="text-sm font-medium">Extracted Courses by Term/Year</p>
                  <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                    {importedAttemptsByTermYear.map((group) => (
                      <div key={`${group.schoolYear}-${group.termLabel}`} className="rounded-md border p-3">
                        <p className="text-sm font-semibold">{group.termLabel} - {group.schoolYear}</p>
                        <p className="text-xs text-muted-foreground">{group.items.length} extracted course(s)</p>
                        {group.gwa !== null ? (
                          <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                            <div className="rounded border px-2 py-1">
                              <span className="text-muted-foreground">Term GWA</span>
                              <p className="font-semibold">{group.gwa.toFixed(3)}</p>
                            </div>
                            <div className="rounded border px-2 py-1">
                              <span className="text-muted-foreground">Total Weighted Grade</span>
                              <p className="font-semibold">{group.totalWeightedGrade.toFixed(3)}</p>
                            </div>
                            <div className="rounded border px-2 py-1">
                              <span className="text-muted-foreground">Total Units</span>
                              <p className="font-semibold">{group.totalUnits.toFixed(1)}</p>
                            </div>
                          </div>
                        ) : (
                          <p className="mt-2 text-xs text-muted-foreground">
                            No computable GWA for this term yet (missing numeric grade or matched units).
                          </p>
                        )}
                        {group.gwaExcludedCount > 0 && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            Excluded from GWA: {group.gwaExcludedCount} record(s).
                          </p>
                        )}
                        <div className="mt-2 space-y-1">
                          {group.items.map((item, index) => (
                            <div
                              key={`${group.schoolYear}-${group.termLabel}-${item.courseCode}-${item.chronologicalIndex ?? index}-${item.finalGrade}`}
                              className="flex items-center justify-between rounded border px-2 py-1 text-xs"
                            >
                              <span className="font-medium">{item.courseCode}</span>
                              <span className="text-muted-foreground">Grade: {item.finalGrade}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {unmatchedGradeGroups.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-sm font-medium">Unmatched Course Codes</p>
                  <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                    {unmatchedGradeGroups.map((group) => (
                      <div key={group.sourceCode} className="rounded-md border p-3">
                        <p className="text-sm font-semibold">{group.sourceCode}</p>
                        <p className="text-xs text-muted-foreground">
                          {group.attempts.length} attempt(s) will be imported once mapped.
                        </p>
                        {(() => {
                          const selectedId = unmatchedGradeMapping[group.sourceCode]
                          const selectedCourse = courses.find((course) => course.id === selectedId)
                          const searchValue = unmatchedGradeSearch[group.sourceCode] ?? ""
                          const normalizedSearch = searchValue.trim().toLowerCase()
                          const filteredCourses = courses
                            .filter((course) => {
                              if (!normalizedSearch) return true
                              const code = String(course.code || "").toLowerCase()
                              const name = String(course.name || "").toLowerCase()
                              return code.includes(normalizedSearch) || name.includes(normalizedSearch)
                            })
                            .sort((a, b) => String(a.code || "").localeCompare(String(b.code || "")))

                          return (
                            <div className="mt-2">
                              <div className="relative">
                                {activeUnmatchedMappingPicker === group.sourceCode && (
                                  <div className="absolute bottom-full left-0 right-0 z-50 mb-1 max-h-56 overflow-y-auto rounded-md border bg-background p-1 shadow-md">
                                    {filteredCourses.length === 0 ? (
                                      <p className="px-2 py-2 text-xs text-muted-foreground">
                                        No matching curriculum course found.
                                      </p>
                                    ) : (
                                      <div className="space-y-1">
                                        {filteredCourses.map((course) => {
                                          const selected = selectedId === course.id
                                          return (
                                            <button
                                              key={`${group.sourceCode}-${course.id}`}
                                              type="button"
                                              className={cn(
                                                "flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent",
                                                selected && "bg-accent",
                                              )}
                                              onMouseDown={(event) => event.preventDefault()}
                                              onClick={() => {
                                                setUnmatchedGradeMapping((prev) => ({ ...prev, [group.sourceCode]: course.id }))
                                                setUnmatchedGradeSearch((prev) => ({
                                                  ...prev,
                                                  [group.sourceCode]: `${course.code} - ${course.name}`,
                                                }))
                                                setActiveUnmatchedMappingPicker(null)
                                              }}
                                            >
                                              <span className="truncate">{course.code} - {course.name}</span>
                                              <CheckCircle
                                                className={cn("ml-auto h-4 w-4", selected ? "opacity-100" : "opacity-0")}
                                              />
                                            </button>
                                          )
                                        })}
                                      </div>
                                    )}
                                  </div>
                                )}

                                <Input
                                  value={searchValue}
                                  onFocus={() => setActiveUnmatchedMappingPicker(group.sourceCode)}
                                  onBlur={() => {
                                    window.setTimeout(() => {
                                      setActiveUnmatchedMappingPicker((prev) =>
                                        prev === group.sourceCode ? null : prev,
                                      )
                                    }, 120)
                                  }}
                                  onChange={(event) => {
                                    const value = event.target.value
                                    setUnmatchedGradeSearch((prev) => ({ ...prev, [group.sourceCode]: value }))
                                    setActiveUnmatchedMappingPicker(group.sourceCode)
                                  }}
                                  placeholder={
                                    selectedCourse
                                      ? `${selectedCourse.code} - ${selectedCourse.name}`
                                      : "Search course code or name"
                                  }
                                  className="pr-10"
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2"
                                  onMouseDown={(event) => event.preventDefault()}
                                  onClick={() => {
                                    setActiveUnmatchedMappingPicker((prev) =>
                                      prev === group.sourceCode ? null : group.sourceCode,
                                    )
                                  }}
                                  aria-label="Toggle course options"
                                >
                                  <ChevronDown className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          )
                        })()}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">All extracted course codes matched your curriculum.</p>
              )}
            </div>

            <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
              <Button
                variant="outline"
                onClick={startAutoGradeImportAgain}
                className="w-full sm:w-auto"
              >
                Auto Import Grades Again
              </Button>
              <Button
                variant="outline"
                onClick={() => closeGradeImportSummary("button")}
                className="w-full sm:w-auto"
              >
                Close
              </Button>
              {unmatchedGradeGroups.length > 0 && (
                <Button onClick={applyUnmatchedMappings} className="w-full sm:w-auto">
                  Apply Selected Mappings
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={unmappedRewardsWarningOpen}
          onOpenChange={() => {
            // Dedicated button only.
          }}
        >
          <DialogContent
            className="max-w-md"
            onInteractOutside={(event) => event.preventDefault()}
            onEscapeKeyDown={(event) => event.preventDefault()}
          >
            <DialogHeader>
              <DialogTitle>Unmapped Courses Need Attention</DialogTitle>
              <DialogDescription>
                Some imported courses are still unmapped. Reward progression is paused until all unmapped courses are
                resolved and applied.
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-md border border-amber-300 bg-amber-50/70 p-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
              Remaining unmapped course code(s): {Math.max(unmatchedGradeGroups.length, Number(gradeImportSummary?.unmatched || 0))}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => {
                  setUnmappedRewardsWarningOpen(false)
                  setGradeImportSummaryOpen(true)
                }}
              >
                Map Remaining Courses
              </Button>
              <Button
                type="button"
                className="w-full sm:w-auto"
                onClick={() => setUnmappedRewardsWarningOpen(false)}
              >
                I Understand
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={Boolean(prereqDialogState)} onOpenChange={(open) => (!open ? setPrereqDialogState(null) : null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Resolve prerequisite chain</DialogTitle>
              {prereqDialogState && (
                <DialogDescription>
                  Marking {prereqDialogState.course.code} {prereqDialogState.course.name} as
                  {" "}
                  <span className="font-semibold">
                    {formatStatusLabel(prereqDialogState.targetStatus)}
                  </span>{" "}
                  requires updating its prerequisite courses below.
                </DialogDescription>
              )}
            </DialogHeader>

            {prereqDialogState && (
              <div className="space-y-4 text-sm">
                <div className="rounded-md border border-slate-200/70 bg-slate-50/60 p-3 dark:border-slate-700/70 dark:bg-slate-800/40">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium">Auto-update summary</p>
                        <p className="text-xs text-muted-foreground">
                          {prereqDialogState.stats.toUpdate} of {prereqDialogState.stats.total} prerequisite course(s) will be
                          set to {formatStatusLabel(PREREQ_TARGET_STATUS[prereqDialogState.targetStatus] ?? "pending")}.
                        </p>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        {prereqDialogState.stats.toUpdate} updates
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Confirm to automatically apply these changes, or skip to only update the selected course.
                    </p>
                  </div>
                </div>

                <div className="max-h-72 overflow-y-auto pr-1 space-y-3">
                  {renderCascadeTree(prereqDialogState.cascadeTree)}
                </div>
              </div>
            )}

            <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" className="w-full sm:w-auto" onClick={skipPrereqCascade}>
                Skip auto-updates
              </Button>
              <Button className="w-full sm:w-auto" onClick={confirmPrereqCascade}>
                {prereqDialogActionLabel}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={Boolean(bulkPrereqConfirmState)}
          onOpenChange={(open) => {
            if (!open) setBulkPrereqConfirmState(null)
          }}
        >
          <DialogContent
            className="max-w-xl w-[calc(100vw-2rem)]"
            onInteractOutside={(event) => event.preventDefault()}
          >
            <DialogHeader>
              <DialogTitle>{bulkPrereqConfirmState?.title ?? "Confirm updates"}</DialogTitle>
              <DialogDescription>
                {bulkPrereqConfirmState?.description ?? "This action updates prerequisite courses before applying bulk status changes."}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2 text-sm">
              <p className="font-medium text-slate-900 dark:text-slate-100">Courses that will be marked as Passed</p>
              <div className="max-h-64 overflow-y-auto rounded-md border border-border/70 p-2">
                {bulkPrereqConfirmState?.passedCourses?.length ? (
                  <div className="space-y-1">
                    {bulkPrereqConfirmState.passedCourses.map((course) => (
                      <div
                        key={course.id}
                        className="flex items-start justify-between gap-2 rounded px-2 py-1 text-xs sm:text-sm"
                      >
                        <span className="font-semibold">{course.code}</span>
                        <span className="text-right text-muted-foreground">{course.name}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="px-2 py-1 text-xs text-muted-foreground">No additional prerequisite courses will be changed.</p>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button
                size="sm"
                className="h-9 text-sm"
                variant="outline"
                onClick={() => setBulkPrereqConfirmState(null)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                className="h-9 text-sm"
                onClick={() => {
                  if (!bulkPrereqConfirmState) return
                  if (bulkPrereqConfirmState.nextCoursesConfirmState) {
                    setNextCoursesConfirmState(bulkPrereqConfirmState.nextCoursesConfirmState)
                    setBulkPrereqConfirmState(null)
                    return
                  }
                  commitBulkStatusUpdate(
                    bulkPrereqConfirmState.updatedCourses,
                    bulkPrereqConfirmState.successMessage,
                  )
                  setBulkPrereqConfirmState(null)
                }}
              >
                {bulkPrereqConfirmState?.applyLabel ?? "Proceed"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={Boolean(pendingActivationConfirmState)}
          onOpenChange={(open) => {
            if (!open) cancelPendingActivation()
          }}
        >
          <DialogContent
            className="max-w-xl w-[calc(100vw-2rem)]"
            hideCloseButton
            onInteractOutside={(event) => event.preventDefault()}
          >
            <DialogHeader>
              <DialogTitle>
                Mark eligible {pendingActivationConfirmState?.eligibleCourses.length === 1 ? "course" : "courses"} as
                Active?
              </DialogTitle>
              <DialogDescription>
                {pendingActivationConfirmState?.eligibleCourses.length ?? 0} of{" "}
                {(pendingActivationConfirmState?.eligibleCourses.length ?? 0) +
                  (pendingActivationConfirmState?.blockedVisibleCount ?? 0)}{" "}
                visible Pending course
                {(pendingActivationConfirmState?.eligibleCourses.length ?? 0) +
                  (pendingActivationConfirmState?.blockedVisibleCount ?? 0) ===
                1
                  ? ""
                  : "s"}{" "}
                can become Active. Every listed course either has no prerequisites or has all prerequisites marked as
                Passed. Choose Got it to apply the change.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2 text-sm">
              <p className="font-medium text-slate-900 dark:text-slate-100">Courses that will become Active</p>
              <ul className="max-h-64 space-y-1 overflow-y-auto rounded-md border border-border/70 p-2">
                {pendingActivationConfirmState?.eligibleCourses.map((course) => (
                  <li
                    key={course.id}
                    className="flex items-start justify-between gap-2 rounded px-2 py-1 text-xs sm:text-sm"
                  >
                    <span className="font-semibold">{getDisplayCode(course.code)}</span>
                    <span className="text-right text-muted-foreground">{course.name}</span>
                  </li>
                ))}
              </ul>
              {Boolean(pendingActivationConfirmState?.blockedVisibleCount) && (
                <p className="text-xs text-muted-foreground">
                  {pendingActivationConfirmState?.blockedVisibleCount} other visible Pending course
                  {pendingActivationConfirmState?.blockedVisibleCount === 1 ? " is" : "s are"} not shown and will remain
                  Pending because at least one prerequisite is not marked as Passed.
                </p>
              )}
            </div>

            <DialogFooter className="flex-col gap-2 sm:flex-row sm:gap-0">
              <Button
                size="sm"
                variant="outline"
                className="h-9 w-full text-sm sm:w-auto"
                onClick={cancelPendingActivation}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                className="h-9 w-full text-sm sm:w-auto"
                aria-label={`Got it: mark the listed ${
                  pendingActivationConfirmState?.eligibleCourses.length === 1 ? "course" : "courses"
                } as Active`}
                onClick={confirmPendingActivation}
              >
                Got it
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={Boolean(nextCoursesConfirmState)}
          onOpenChange={(open) => {
            if (!open) declineNextCoursesActivation()
          }}
        >
          <DialogContent
            className="max-w-xl w-[calc(100vw-2rem)]"
            hideCloseButton
            onInteractOutside={(event) => event.preventDefault()}
          >
            <DialogHeader>
              <DialogTitle>Mark the next courses active?</DialogTitle>
              <DialogDescription>
                The selected active courses will be marked as Passed. {nextCoursesConfirmState?.nextCourses.length ?? 0}{" "}
                required-for course{nextCoursesConfirmState?.nextCourses.length === 1 ? "" : "s"} will then have all
                prerequisites completed.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2 text-sm">
              <p className="font-medium text-slate-900 dark:text-slate-100">Ready to become Active</p>
              <div className="max-h-64 overflow-y-auto rounded-md border border-border/70 p-2">
                <div className="space-y-1">
                  {nextCoursesConfirmState?.nextCourses.map((course) => (
                    <div
                      key={course.id}
                      className="flex items-start justify-between gap-2 rounded px-2 py-1 text-xs sm:text-sm"
                    >
                      <span className="font-semibold">{getDisplayCode(course.code)}</span>
                      <span className="text-right text-muted-foreground">{course.name}</span>
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Required-for courses with any incomplete prerequisite will remain Pending.
              </p>
            </div>

            <DialogFooter className="flex-col gap-2 sm:flex-row sm:gap-0">
              <Button
                size="sm"
                variant="outline"
                className="h-9 w-full text-sm sm:w-auto"
                onClick={declineNextCoursesActivation}
              >
                No thanks
              </Button>
              <Button
                size="sm"
                className="h-9 w-full text-sm sm:w-auto"
                onClick={confirmNextCoursesActivation}
              >
                Mark the next courses active
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={Boolean(dependentRollbackDialogState)}
          onOpenChange={(open) => {
            if (!open) {
              cancelDependentRollback()
            }
          }}
        >
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>Dependent courses need attention</DialogTitle>
              {dependentRollbackDialogState && (
                <DialogDescription>
                  Changing {dependentRollbackDialogState.course.code} to {" "}
                  <span className="font-semibold">{formatStatusLabel(dependentRollbackDialogState.targetStatus)}</span> will
                  reset {dependentRollbackDialogState.affectedCourses.length} required course
                  {dependentRollbackDialogState.affectedCourses.length === 1 ? "" : "s"} back to Pending because their
                  prerequisites will no longer be satisfied.
                </DialogDescription>
              )}
            </DialogHeader>

            {dependentRollbackDialogState && (
              <div className="space-y-4 text-sm">
                <div className="rounded-md border border-amber-300 bg-amber-50/80 p-3 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
                  <p className="text-xs uppercase tracking-wide">Summary</p>
                  <p className="text-sm">
                    {dependentRollbackDialogState.affectedCourses.length} course
                    {dependentRollbackDialogState.affectedCourses.length === 1 ? "" : "s"} will revert to the statuses
                    listed below to keep prerequisites accurate. Credited subjects? Use "Only This Course" to skip them.
                  </p>
                </div>

                <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                  {dependentRollbackDialogState.affectedCourses.map(({ course, nextStatus }) => (
                    <div
                      key={course.id}
                      className="rounded-md border border-slate-200/70 bg-white/80 p-3 shadow-sm dark:border-slate-700/70 dark:bg-slate-900/30"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-medium text-slate-900 dark:text-slate-100">{getDisplayCode(course.code)}</p>
                          <p className="text-xs text-muted-foreground">{course.name}</p>
                        </div>
                        <div className="flex items-center gap-1 text-xs">
                          <Badge variant="secondary">{formatStatusLabel(course.status)}</Badge>
                          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                          <Badge variant="outline" className="bg-yellow-50 text-yellow-800 dark:bg-yellow-400/10 dark:text-yellow-200">
                            {formatStatusLabel(nextStatus)}
                          </Badge>
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Requires {dependentRollbackDialogState.course.code} to remain passed. If it is set to
                        {" "}
                        {formatStatusLabel(dependentRollbackDialogState.targetStatus)}, this course must return to
                        {" "}
                        {formatStatusLabel(nextStatus)}.
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <DialogFooter className="flex flex-col gap-2">
              <Button variant="outline" className="w-full" onClick={cancelDependentRollback}>
                Cancel
              </Button>
              <Button variant="secondary" className="w-full" onClick={skipDependentRollbackUpdates}>
                Only this course
              </Button>
              <Button className="w-full" onClick={confirmDependentRollback}>
                Update all listed
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Program overview */}
        <div className="@container mb-6">
          <div className="grid grid-cols-1 items-stretch gap-4 @4xl:grid-cols-2 lg:grid-cols-2">
            <div ref={progressCardRef} className="min-w-0 transition-all duration-300 ease-in-out">
              <OverallProgress
                overallProgress={overallProgress}
                program={profileState.program}
                progressByYear={progressByYear}
                progressByTerm={progressByTerm}
                courses={courses}
                isFloating={false}
              />
            </div>
            <motion.div layout transition={{ layout: { duration: 0.25, ease: "easeInOut" } }} className="h-full min-w-0">
              <AcademicTimeline
                startYear={startYear}
                handleStartYearChange={handleStartYearChange}
                expectedGraduation={expectedGraduationLabel}
                currentYearLevel={currentYearLevel}
                onCurrentYearLevelChange={handleCurrentYearLevelChange}
                currentTerm={currentTerm}
                onCurrentTermChange={handleCurrentTermChange}
                yearLevelOptions={plannerTimelineYears}
                activeCourseCount={overallProgress.active}
                onMarkActiveCourse={scrollToCourses}
              />
            </motion.div>
          </div>
        </div>

        {mounted && typeof document !== "undefined"
          ? createPortal(
              <AnimatePresence
                onExitComplete={() => {
                  progressReturnAnimatingRef.current = false
                }}
              >
                {isProgressSticky && (() => {
                  const viewportWidth = window.innerWidth
                  const viewportPadding = viewportWidth >= 1024 ? 32 : viewportWidth >= 768 ? 24 : 16
                  const targetWidth = Math.min(viewportWidth, 1520) - viewportPadding * 2
                  const targetLeft = (viewportWidth - targetWidth) / 2
                  const targetTop = 56

                  return (
                    <motion.div
                      key="floating-overall-progress"
                      className="pointer-events-auto fixed z-[19999] overflow-hidden rounded-lg"
                      initial={progressCardSourceRect
                        ? {
                            left: progressCardSourceRect.left,
                            top: progressCardSourceRect.top,
                            width: progressCardSourceRect.width,
                            height: progressCardSourceRect.height,
                            opacity: 1,
                          }
                        : { left: targetLeft, top: -120, width: targetWidth, opacity: 0 }}
                      animate={{
                        left: targetLeft,
                        top: targetTop,
                        width: targetWidth,
                        height: progressCardSourceRect?.height,
                        opacity: 1,
                      }}
                      variants={{
                        exit: () => {
                          const sourceRect = progressCardSourceRectRef.current

                          return sourceRect
                            ? {
                                left: sourceRect.left,
                                top: sourceRect.top,
                                width: sourceRect.width,
                                height: sourceRect.height,
                                opacity: 0,
                                transition: prefersReducedMotion
                                  ? { duration: 0 }
                                  : {
                                      ...floatingProgressTransition,
                                      opacity: { duration: 0.18, ease: "easeOut", delay: 0.5 },
                                    },
                              }
                            : { opacity: 0 }
                        },
                      }}
                      exit="exit"
                      transition={floatingProgressTransition}
                    >
                      <OverallProgress
                        overallProgress={overallProgress}
                        program={profileState.program}
                        progressByYear={progressByYear}
                        progressByTerm={progressByTerm}
                        courses={courses}
                        isFloating={true}
                      />
                    </motion.div>
                  )
                })()}
              </AnimatePresence>,
              document.body,
            )
          : null}

        <motion.div layout transition={{ layout: { duration: 0.25, ease: "easeInOut" } }}>
          {/* Filter and Search Controls */}
          <FilterAndSearchControls
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            filterStatus={filterStatus}
            setFilterStatus={setFilterStatus}
            viewMode={viewMode}
            setViewMode={setViewMode}
            courses={courses}
            onSearchSelect={revealSearchResults}
            getDisplayCode={getDisplayCode}
            pendingEligibleVisibleCount={eligiblePendingVisibleCourses.length}
            activeVisibleCount={activeVisibleCourseIds.length}
            futureVisibleCount={futureVisibleCourseIds.length}
            futureCount={courses.filter((course) => canTakeNext(course)).length}
            onMarkEligiblePendingAsActive={openPendingActivationConfirmation}
            onMarkAllActiveAsPassed={markVisibleActiveAsPassed}
            onMarkAllFutureAsActive={markVisibleFutureAsActive}
            onSaveGradesAsPdf={openTranscriptModal}
            courseYearFilter={courseYearFilter}
            onCourseYearFilterChange={setCourseYearFilter}
            courseTermFilter={courseTermFilter}
            onCourseTermFilterChange={setCourseTermFilter}
            yearLevelOptions={yearLevelOptions}
          />

          {/* Course Display Area */}
          <div id="course-display" tabIndex={-1} className="mb-10 scroll-mt-20 outline-none">
            {viewMode === "card" ? (
            <div className="space-y-6">
              {Object.keys(groupedFilteredCourses).length > 0 ? (
                Object.entries(groupedFilteredCourses)
                  .sort(([yearA], [yearB]) => Number.parseInt(yearA) - Number.parseInt(yearB))
                  .map(([year, terms]: [string, { [term: string]: Course[] }]) => {
                    const yearNum = Number.parseInt(year, 10)
                    const yearProgress = progressByYear[yearNum]
                    const allPassed = areAllCoursesPassed(yearNum)
                    const yearVisibleCourses = Object.values(terms).flat()

                    const makeTermKey = (term: string) => `${yearNum}::${term}`

                    return (
                      <Collapsible
                        key={year}
                        open={Boolean(openYears[yearNum])}
                        onOpenChange={() => toggleYear(yearNum)}
                        className="border dark:border-gray-700 rounded-lg overflow-hidden shadow-md bg-white dark:bg-gray-800"
                      >
                        <div className="flex items-center justify-between gap-3 w-full px-4 py-3 bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors">
                          <CollapsibleTrigger asChild>
                            <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left">
                              <h2 className="text-lg font-semibold">Year {year}</h2>
                              <div className="text-sm text-gray-500 dark:text-gray-400">
                                ({yearProgress.passed}/{yearProgress.total} courses - {yearProgress.percentage}%)
                              </div>
                            </button>
                          </CollapsibleTrigger>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="text-xs h-7 px-2 text-green-600 border-green-200 hover:bg-red-50 hover:text-red-700 hover:border-red-200 dark:border-green-800 dark:hover:bg-red-900/30 dark:hover:border-red-800 dark:hover:text-red-400 transition-colors bg-transparent"
                              onClick={(e) => markYearAsPassed(yearNum, e)}
                            >
                              {allPassed
                                ? "Unmark All"
                                : `Mark All as Passed (${courses.filter((c) => c.year === yearNum && c.status !== "passed").length})`}
                            </Button>
                            {filterStatus === "future" && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="text-xs h-7 px-2 text-blue-600 border-blue-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 dark:border-blue-800 dark:hover:bg-blue-950/40 dark:hover:border-blue-700 dark:hover:text-blue-300 transition-colors bg-transparent"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  markFutureCoursesAsActive(yearVisibleCourses, `Year ${yearNum}`)
                                }}
                              >
                                Mark All Future as Active ({yearVisibleCourses.length})
                              </Button>
                            )}
                            <CollapsibleTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground"
                                aria-label={`Toggle Year ${year}`}
                              >
                                {Boolean(openYears[yearNum]) ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                              </Button>
                            </CollapsibleTrigger>
                          </div>
                        </div>
                        <CollapsibleContent className="overflow-hidden data-[state=open]:animate-collapsible-down data-[state=closed]:animate-collapsible-up">
                          <div className="p-4 space-y-4">
                          <div className="mb-4">
                            <Progress
                              value={yearProgress.percentage}
                              className="h-2 bg-gray-200 dark:bg-gray-700 overflow-hidden rounded-full"
                              style={{ backgroundImage: "none" }}
                            >
                              <AnimatedLinearBar value={yearProgress.percentage} gradient="linear-gradient(90deg, #0a4da2 0%, #0f6fee 100%)" className="transition-[width] duration-700 ease-out" />
                            </Progress>
                          </div>

                          {Object.entries(terms).map(([term, termCourses]: [string, Course[]]) => {
                            const termProgress = progressByTerm[yearNum]?.[term] || {
                              total: 0,
                              passed: 0,
                              percentage: 0,
                            }
                            const academicYear = academicYears[yearNum - 1]
                            const academicYearStr = academicYear
                              ? term === "Term 1"
                                ? academicYear.term1
                                : term === "Term 2"
                                  ? academicYear.term2
                                  : academicYear.term3
                              : ""

                            const termKey = makeTermKey(term)
                            const termAllPassed = areAllTermCoursesPassed(yearNum, term)

                            return (
                              <Collapsible
                                key={termKey}
                                open={Boolean(openTerms[termKey])}
                                onOpenChange={(open) => setTermOpen(termKey, open)}
                                className="border dark:border-gray-700 rounded-lg overflow-hidden bg-white/50 dark:bg-gray-900/10"
                              >
                                <div className="flex items-center justify-between gap-3 px-4 py-3 bg-gray-50/70 dark:bg-gray-800/40 hover:bg-gray-100/70 dark:hover:bg-gray-700/40 transition-colors">
                                  <CollapsibleTrigger asChild>
                                    <button type="button" className="flex flex-1 items-start justify-between gap-3 text-left">
                                      <div>
                                        <h3 className="text-md font-medium">{term}</h3>
                                        <div className="text-xs text-gray-500 dark:text-gray-400">
                                          S.Y. {academicYearStr} • ({termProgress.passed}/{termProgress.total} courses - {termProgress.percentage}%)
                                        </div>
                                      </div>
                                    </button>
                                  </CollapsibleTrigger>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="text-xs h-7 px-2 text-green-600 border-green-200 hover:bg-red-50 hover:text-red-700 hover:border-red-200 dark:border-green-800 dark:hover:bg-red-900/30 dark:hover:border-red-800 dark:hover:text-red-400 transition-colors bg-transparent"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      markTermAsPassed(yearNum, term)
                                    }}
                                  >
                                    {termAllPassed
                                      ? "Unmark All"
                                      : `Mark All as Passed (${courses.filter((c) => c.year === yearNum && c.term === term && c.status !== "passed").length})`}
                                  </Button>
                                  {filterStatus === "future" && (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      className="text-xs h-7 px-2 text-blue-600 border-blue-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 dark:border-blue-800 dark:hover:bg-blue-950/40 dark:hover:border-blue-700 dark:hover:text-blue-300 transition-colors bg-transparent"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        markFutureCoursesAsActive(termCourses, `${term} in Year ${yearNum}`)
                                      }}
                                    >
                                      Mark All Future as Active ({termCourses.length})
                                    </Button>
                                  )}
                                  <CollapsibleTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-muted-foreground"
                                      aria-label={`Toggle ${term} in Year ${year}`}
                                    >
                                      {Boolean(openTerms[termKey]) ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                                    </Button>
                                  </CollapsibleTrigger>
                                </div>

                                <CollapsibleContent className="overflow-hidden data-[state=open]:animate-collapsible-down data-[state=closed]:animate-collapsible-up">
                                  <div className="p-4">
                                    <div className="mb-4">
                                      <Progress
                                        value={termProgress.percentage}
                                        className="h-1 bg-gray-200 dark:bg-gray-700 overflow-hidden rounded-full"
                                        style={{ backgroundImage: "none" }}
                                      >
                                        <AnimatedLinearBar value={termProgress.percentage} gradient="linear-gradient(90deg, #0a4da2 0%, #0f6fee 100%)" className="transition-[width] duration-700 ease-out" />
                                      </Progress>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                  {termCourses.map((course: Course) => {
                                    const prereqCourses = course.prerequisites
                                      .map((id: string) => findCourseById(id))
                                      .filter((c: Course | undefined): c is Course => c !== undefined)

                                    const dependentCourses = dependentCoursesMap.get(course.id) || []
                                    const MAX_DEPENDENTS_SHOWN = 2
                                    const isExpanded = expandedCourseId === course.id

                                    return (
                                      <Card
                                        key={course.id}
                                        id={`course-card-${course.id}`}
                                        className={cn(
                                          "flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow duration-200 border dark:border-gray-700",
                                          course.status === "passed" && "border-l-4 border-l-green-500",
                                          course.status === "active" && "border-l-4 border-l-blue-500",
                                          course.status === "pending" && "border-l-4 border-l-yellow-500",
                                        )}
                                        style={{ transition: "all 0.3s ease" }}
                                      >
                                        <CardHeader className="pb-3">
                                          <div className="flex justify-between items-start gap-2">
                                            <CardTitle className="text-base font-semibold">
                                              {getDisplayCode(course.code)} - {course.name}
                                            </CardTitle>
                                            <span className="text-xs font-medium text-muted-foreground whitespace-nowrap flex-shrink-0 pt-1">
                                              {course.credits} Credit{course.credits !== 1 ? "s" : ""}
                                            </span>
                                          </div>
                                        </CardHeader>

                                        <CardContent className={cn("text-sm space-y-3 pb-3 flex-grow overflow-hidden", isExpanded && "overflow-visible")}
                                        >
                                          {prereqCourses.length > 0 && (
                                            <div>
                                              <span className="text-xs font-medium">Prerequisites: </span>
                                              <div className="flex flex-wrap gap-1 mt-1">
                                                {prereqCourses.map((prereq) => (
                                                  <Tooltip key={prereq.id}>
                                                    <TooltipTrigger asChild>
                                                      <Badge
                                                        variant="outline"
                                                        className={cn(
                                                          "text-xs px-1.5 py-0.5 cursor-help",
                                                          prereq.status === "passed" &&
                                                            "bg-green-50 border-green-200 dark:bg-green-950/30 dark:border-green-700 dark:text-green-400",
                                                          prereq.status === "active" &&
                                                            "bg-blue-50 border-blue-200 dark:bg-blue-950/30 dark:border-blue-700 dark:text-blue-400",
                                                          prereq.status === "pending" &&
                                                            "bg-yellow-50 border-yellow-200 dark:bg-yellow-950/30 dark:border-yellow-700 dark:text-yellow-400",
                                                        )}
                                                      >
                                                        {getDisplayCode(prereq.code)}
                                                        {getStatusIcon(prereq.status)}
                                                      </Badge>
                                                    </TooltipTrigger>
                                                    <TooltipContent className="max-w-xs">
                                                      <p className="text-sm font-semibold">
                                                        {getDisplayCode(prereq.code)} — {prereq.name}
                                                      </p>
                                                      {(prereq.description || "").trim() ? (
                                                        <p className="mt-1 text-xs text-muted-foreground">{(prereq.description || "").trim()}</p>
                                                      ) : null}
                                                    </TooltipContent>
                                                  </Tooltip>
                                                ))}
                                              </div>
                                            </div>
                                          )}

                                          {dependentCourses.length > 0 && (
                                            <div className="relative overflow-hidden">
                                              <span className="text-xs font-medium">Required for: </span>
                                              <div className="flex flex-wrap gap-1 mt-1">
                                                <AnimatePresence>
                                                  {dependentCourses
                                                    .slice(0, isExpanded ? dependentCourses.length : MAX_DEPENDENTS_SHOWN)
                                                    .map((dep, index) => (
                                                      <motion.div
                                                        key={dep.id}
                                                        initial={{ opacity: 0, y: -10 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        exit={{ opacity: 0, y: 10 }}
                                                        transition={{ duration: 0.2, delay: index * 0.05 }}
                                                      >
                                                        <Tooltip>
                                                          <TooltipTrigger asChild>
                                                            <Badge variant="secondary" className="text-xs px-1.5 py-0.5 whitespace-nowrap cursor-help">
                                                              {getDisplayCode(dep.code)}
                                                              {index <
                                                                (isExpanded ? dependentCourses.length : MAX_DEPENDENTS_SHOWN) - 1 &&
                                                                index < dependentCourses.length - 1
                                                                ? ","
                                                                : ""}
                                                            </Badge>
                                                          </TooltipTrigger>
                                                          <TooltipContent className="max-w-xs">
                                                            <p className="text-sm font-semibold">
                                                              {getDisplayCode(dep.code)} — {dep.name}
                                                            </p>
                                                            {(dep.description || "").trim() ? (
                                                              <p className="mt-1 text-xs text-muted-foreground">{(dep.description || "").trim()}</p>
                                                            ) : null}
                                                          </TooltipContent>
                                                        </Tooltip>
                                                      </motion.div>
                                                    ))}
                                                </AnimatePresence>
                                              </div>

                                              {!isExpanded && dependentCourses.length > MAX_DEPENDENTS_SHOWN && (
                                                <Button
                                                  variant="link"
                                                  size="sm"
                                                  className="text-xs p-0 mt-1"
                                                  onClick={() => toggleCourseExpansion(course.id)}
                                                >
                                                  ...see all {dependentCourses.length}
                                                </Button>
                                              )}

                                              {isExpanded && (
                                                <Button
                                                  variant="link"
                                                  size="sm"
                                                  className="text-xs p-0 mt-1"
                                                  onClick={() => toggleCourseExpansion(course.id)}
                                                >
                                                  Show less
                                                </Button>
                                              )}
                                            </div>
                                          )}

                                          {prereqCourses.length === 0 && dependentCourses.length === 0 && <div className="flex-grow"></div>}
                                        </CardContent>

                                        <CardFooter className="flex justify-between items-center text-xs text-muted-foreground pt-2 border-t dark:border-gray-700 mt-auto">
                                          <span>
                                            Year {course.year} - {course.term}
                                          </span>
                                          <div className="flex gap-1">
                                            <Button
                                              size="sm"
                                              variant={course.status === "pending" ? "default" : "outline"}
                                              onClick={() => handleStatusChange(course.id, "pending")}
                                              className={cn(
                                                "px-2 py-1 text-xs",
                                                course.status === "pending"
                                                  ? "bg-yellow-500 hover:bg-yellow-600 text-white"
                                                  : "text-yellow-600 hover:text-yellow-700 border-yellow-200 hover:bg-yellow-50 dark:border-yellow-800 dark:hover:bg-yellow-900/30",
                                              )}
                                            >
                                              Pending
                                            </Button>
                                            <Button
                                              size="sm"
                                              variant={course.status === "active" ? "default" : "outline"}
                                              onClick={() => handleStatusChange(course.id, "active")}
                                              className={cn(
                                                "px-2 py-1 text-xs",
                                                course.status === "active"
                                                  ? "bg-blue-500 hover:bg-blue-600 text-white"
                                                  : "text-blue-600 hover:text-blue-700 border-blue-200 hover:bg-blue-50 dark:border-blue-800 dark:hover:bg-blue-900/30",
                                              )}
                                            >
                                              Active
                                            </Button>
                                            <Button
                                              size="sm"
                                              variant={course.status === "passed" ? "default" : "outline"}
                                              onClick={() => handleStatusChange(course.id, "passed")}
                                              className={cn(
                                                "px-2 py-1 text-xs",
                                                course.status === "passed"
                                                  ? "bg-green-500 hover:bg-green-600 text-white"
                                                  : "text-green-600 hover:text-green-700 border-green-200 hover:bg-green-50 dark:border-green-800 dark:hover:bg-green-900/30",
                                              )}
                                            >
                                              Passed
                                            </Button>
                                          </div>
                                        </CardFooter>
                                      </Card>
                                    )
                                  })}
                                </div>
                              </div>
                          </CollapsibleContent>
                        </Collapsible>
                      )
                    })}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            )
          })
              ) : (
                <p className="text-center text-gray-500 dark:text-gray-400 mt-10 p-8 bg-white dark:bg-gray-800 rounded-lg shadow-md">
                  No courses match the current filters.
                </p>
              )}
            </div>
          ) : (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
              {Object.keys(groupedFilteredCourses).length > 0 ? (
                <div className="w-full overflow-x-auto">
                  <table className="min-w-full w-full divide-y divide-gray-200 dark:divide-gray-700">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <th
                          scope="col"
                          className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider"
                        >
                          Code
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Course Title
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Units
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Prerequisites
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Status
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                          Last Taken
                        </th>
                        <th
                          scope="col"
                          className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider"
                          style={{ minWidth: "260px" }}
                        >
                          <div className="flex flex-col gap-0.5">
                            <span>Final Grade</span>
                            <span className="text-[10px] font-normal normal-case text-gray-400 dark:text-gray-500">
                              Valid: 0.0, 0.5, 1.0-4.0, 7.0, 8.0, 9.0
                            </span>
                            <span className="text-[10px] font-normal normal-case text-gray-400 dark:text-gray-500">
                              Later passing entries replace earlier passes and clear newer attempts when you move back in time.
                            </span>
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                      {Object.entries(groupedFilteredCourses)
                        .sort(([yearA], [yearB]) => Number.parseInt(yearA) - Number.parseInt(yearB))
                        .map(([year, terms]: [string, { [term: string]: Course[] }]) => {
                          const yearNum = Number.parseInt(year, 10)
                          const academicYear = academicYears[yearNum - 1]
                          const yearLabels = ["First Year", "Second Year", "Third Year", "Fourth Year"]
                          const yearLabel = yearLabels[yearNum - 1] ?? `Year ${year}`

                          return Object.entries(terms).map(([term, termCourses]) => {
                            const academicYearStr = academicYear
                              ? term === "Term 1"
                                ? academicYear.term1
                                : term === "Term 2"
                                  ? academicYear.term2
                                  : academicYear.term3
                              : ""
                            const showYearLabel = term === "Term 1"
                            const termGwaTotals = termCourses.reduce(
                              (acc, course) => {
                                const lastTaken = course.lastTaken ?? null
                                if (!lastTaken) return acc
                                const latestAttempt = findAttemptForYearTerm(course, lastTaken.year, lastTaken.term)
                                const numericGrade = Number.parseFloat(String(latestAttempt?.grade || "").trim())
                                const units = Number(course.credits || 0)
                                if (!Number.isFinite(numericGrade) || units <= 0) return acc
                                acc.weighted += numericGrade * units
                                acc.units += units
                                return acc
                              },
                              { weighted: 0, units: 0 },
                            )
                            const termGwa = termGwaTotals.units > 0 ? termGwaTotals.weighted / termGwaTotals.units : null

                            return (
                              <React.Fragment key={`${year}-${term}`}>
                                <tr className="bg-gray-100 dark:bg-gray-700">
                                  <td colSpan={6} className="px-6 py-2 text-sm font-medium">
                                    {showYearLabel && <div className="font-bold mb-1">{yearLabel}</div>}
                                    <div>
                                      {term}
                                      {academicYearStr ? ` • S.Y. ${academicYearStr}` : ""}
                                    </div>
                                  </td>
                                  <td className="px-6 py-2 text-sm font-semibold text-left whitespace-nowrap">
                                    GWA: {termGwa !== null ? termGwa.toFixed(3) : "N/A"}
                                  </td>
                                </tr>
                                {termCourses.map((course: Course) => {
                                  const prereqCourses = course.prerequisites
                                    .map((id) => findCourseById(id))
                                    .filter((c): c is Course => c !== undefined)
                                  const allowedYearTermOptions = buildYearTermOptions(
                                    course,
                                    currentYearLevel,
                                    currentTerm,
                                    courses,
                                  )
                                  const lastTaken = course.lastTaken ?? null
                                  const recordedYearTermOptions = getGradeAttempts(course).map((attempt) => ({
                                    year: attempt.year,
                                    term: attempt.term,
                                  }))
                                  const mergedYearTermMap = new Map<string, YearTermOption>()
                                  ;[...allowedYearTermOptions, ...recordedYearTermOptions].forEach((option) => {
                                    mergedYearTermMap.set(`${option.year}::${option.term}`, option)
                                  })
                                  if (lastTaken) {
                                    mergedYearTermMap.set(`${lastTaken.year}::${lastTaken.term}`, {
                                      year: lastTaken.year,
                                      term: lastTaken.term,
                                    })
                                  }
                                  const visibleYearTermOptions = Array.from(mergedYearTermMap.values()).sort((a, b) =>
                                    compareYearTerm(a.year, a.term, b.year, b.term),
                                  )
                                  const yearOptions = Array.from(new Set(visibleYearTermOptions.map((option) => option.year)))
                                  const termOptionsForYear = lastTaken
                                    ? visibleYearTermOptions
                                        .filter((option) => option.year === lastTaken.year)
                                        .map((option) => option.term)
                                    : []
                                  const latestAttempt =
                                    lastTaken && lastTaken.year && lastTaken.term
                                      ? findAttemptForYearTerm(course, lastTaken.year, lastTaken.term)
                                      : null
                                  const gradeValue = latestAttempt?.grade ?? ""
                                  const canOpenGradeModal =
                                    allowedYearTermOptions.length > 0 || getGradeAttempts(course).length > 0

                                  return (
                                    <tr key={course.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{getDisplayCode(course.code)}</td>
                                      <td className="px-6 py-4 text-sm">{course.name}</td>
                                      <td className="px-6 py-4 whitespace-nowrap text-sm">{course.credits}</td>
                                      <td className="px-6 py-4 text-sm">
                                        <div className="flex flex-wrap gap-1">
                                          {prereqCourses.length > 0 ? (
                                            prereqCourses.map((prereq) => (
                                              <Badge
                                                key={prereq.id}
                                                variant="outline"
                                                className={cn(
                                                  "text-xs px-1.5 py-0.5",
                                                  prereq.status === "passed" &&
                                                    "bg-green-50 border-green-200 dark:bg-green-950/30 dark:border-green-700 dark:text-green-400",
                                                  prereq.status === "active" &&
                                                    "bg-blue-50 border-blue-200 dark:bg-blue-950/30 dark:border-blue-700 dark:text-blue-400",
                                                  prereq.status === "pending" &&
                                                    "bg-yellow-50 border-yellow-200 dark:bg-yellow-950/30 dark:border-yellow-700 dark:text-yellow-400",
                                                )}
                                              >
                                                {getDisplayCode(prereq.code)}
                                                {getStatusIcon(prereq.status)}
                                              </Badge>
                                            ))
                                          ) : (
                                            <span className="text-gray-400 dark:text-gray-500">None</span>
                                          )}
                                        </div>
                                      </td>
                                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                                        <div className="flex gap-1">
                                          <Button
                                            size="sm"
                                            variant={course.status === "pending" ? "default" : "outline"}
                                            onClick={() => handleStatusChange(course.id, "pending")}
                                            className={cn(
                                              "px-2 py-1 text-xs",
                                              course.status === "pending"
                                                ? "bg-yellow-500 hover:bg-yellow-600 text-white"
                                                : "text-yellow-600 hover:text-yellow-700 border-yellow-200 hover:bg-yellow-50 dark:border-yellow-800 dark:hover:bg-yellow-900/30",
                                            )}
                                          >
                                            Pending
                                          </Button>
                                          <Button
                                            size="sm"
                                            variant={course.status === "active" ? "default" : "outline"}
                                            onClick={() => handleStatusChange(course.id, "active")}
                                            className={cn(
                                              "px-2 py-1 text-xs",
                                              course.status === "active"
                                                ? "bg-blue-500 hover:bg-blue-600 text-white"
                                                : "text-blue-600 hover:text-blue-700 border-blue-200 hover:bg-blue-50 dark:border-blue-800 dark:hover:bg-blue-900/30",
                                            )}
                                          >
                                            Active
                                          </Button>
                                          <Button
                                            size="sm"
                                            variant={course.status === "passed" ? "default" : "outline"}
                                            onClick={() => handleStatusChange(course.id, "passed")}
                                            className={cn(
                                              "px-2 py-1 text-xs",
                                              course.status === "passed"
                                                ? "bg-green-500 hover:bg-green-600 text-white"
                                                : "text-green-600 hover:text-green-700 border-green-200 hover:bg-green-50 dark:border-green-800 dark:hover:bg-green-900/30",
                                            )}
                                          >
                                            Passed
                                          </Button>
                                        </div>
                                      </td>
                                      <td className="px-6 py-4 text-sm">
                                        {yearOptions.length > 0 ? (
                                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                            <Select
                                              value={lastTaken ? String(lastTaken.year) : undefined}
                                              onValueChange={(value) => handleLastTakenYearSelect(course.id, value)}
                                            >
                                              <SelectTrigger className="h-9 w-full sm:w-28 text-sm">
                                                <SelectValue placeholder="Year" />
                                              </SelectTrigger>
                                              <SelectContent>
                                                <SelectItem value="unset">Not set</SelectItem>
                                                {yearOptions.map((yearOption) => (
                                                  <SelectItem key={`${course.id}-${yearOption}`} value={String(yearOption)}>
                                                    Year {yearOption}
                                                  </SelectItem>
                                                ))}
                                              </SelectContent>
                                            </Select>
                                            <Select
                                              value={lastTaken ? lastTaken.term : undefined}
                                              onValueChange={(value) => handleLastTakenTermSelect(course.id, value as TermName)}
                                              disabled={!lastTaken}
                                            >
                                              <SelectTrigger className="h-9 w-full sm:w-28 text-sm">
                                                <SelectValue placeholder="Term" />
                                              </SelectTrigger>
                                              <SelectContent>
                                                {termOptionsForYear.map((termOption) => (
                                                  <SelectItem key={`${course.id}-${termOption}`} value={termOption}>
                                                    {termOption}
                                                  </SelectItem>
                                                ))}
                                              </SelectContent>
                                            </Select>
                                          </div>
                                        ) : (
                                          <p className="text-xs text-gray-500 dark:text-gray-400">Update current timeline</p>
                                        )}
                                      </td>
                                      <td className="px-6 py-4 text-sm" style={{ minWidth: "260px" }}>
                                        <div className="flex flex-col gap-2">
                                          <div className="flex items-center gap-2">
                                            <Select
                                              value={gradeValue || undefined}
                                              onValueChange={(value) => handleLatestGradeInput(course.id, value)}
                                              disabled={!lastTaken}
                                            >
                                              <SelectTrigger className="h-9 w-36 text-sm">
                                                <SelectValue placeholder={lastTaken ? "Select" : "Set last taken"} />
                                              </SelectTrigger>
                                              <SelectContent>
                                                <SelectItem value="clear">Clear grade</SelectItem>
                                                {ALL_GRADE_OPTIONS.map((option) => (
                                                  <SelectItem key={`${course.id}-${option.value}`} value={option.value}>
                                                    {option.label}
                                                  </SelectItem>
                                                ))}
                                              </SelectContent>
                                            </Select>
                                            <Button
                                              type="button"
                                              variant="outline"
                                              size="icon"
                                              className="h-9 w-9"
                                              onClick={() => openGradeModal(course.id)}
                                              disabled={!canOpenGradeModal}
                                              aria-label="Manage grade attempts"
                                            >
                                              <Plus className="h-4 w-4" />
                                            </Button>
                                          </div>
                                        </div>
                                      </td>
                                    </tr>
                                  )
                                })}
                              </React.Fragment>
                            )
                          })
                        })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center text-gray-500 dark:text-gray-400">No courses match the current filters.</div>
              )}
            </div>
          )}
        </div>

        </motion.div>

        <Dialog
          open={trackerSetupDialogOpen}
          onOpenChange={(nextOpen) => {
            if (nextOpen) {
              setTrackerSetupDialogOpen(true)
            } else {
              handleTrackerSetupClose()
            }
          }}
        >
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Set up Course Tracker</DialogTitle>
              <DialogDescription>
                Enter your timeline so we can personalize the academic planner and progress views. You can change these anytime.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label className="text-sm font-medium">Starting School Year</Label>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={2000}
                  max={2100}
                  value={setupStartYearInput}
                  onChange={(event) => {
                    setSetupStartYearInput(event.target.value)
                    setSetupError(null)
                  }}
                  className="mt-1"
                  placeholder="2023"
                />
                <p className="mt-1 text-xs text-muted-foreground">Example: enter 2023 for S.Y. 2023-2024.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label className="text-sm font-medium">Current Year Level</Label>
                  <Select
                    value={String(setupYearLevel)}
                    onValueChange={(value) => {
                      if (value === "extend") {
                        extendYearOptions()
                        return
                      }
                      const parsed = Number.parseInt(value, 10)
                      if (!Number.isNaN(parsed)) {
                        ensureYearOption(parsed)
                        setSetupYearLevel(parsed)
                        setSetupError(null)
                      }
                    }}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Year level" />
                    </SelectTrigger>
                    <SelectContent className="z-[14000]" position="popper">
                      {yearLevelOptions.map((level) => (
                        <SelectItem key={`setup-year-${level}`} value={String(level)}>
                          Year {level}
                        </SelectItem>
                      ))}
                      <SelectItem value="extend" className="text-emerald-600 font-semibold">
                        Year {yearLevelOptions.length + 1} +
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-sm font-medium">Current Term</Label>
                  <Select
                    value={setupTerm}
                    onValueChange={(value) => {
                      setSetupTerm(value as TermName)
                      setSetupError(null)
                    }}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Term" />
                    </SelectTrigger>
                    <SelectContent className="z-[14000]" position="popper">
                      {TERM_SEQUENCE.map((term) => (
                        <SelectItem key={`setup-term-${term}`} value={term}>
                          {term}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {setupError && <p className="text-xs text-red-500">{setupError}</p>}
              <p className="text-xs text-muted-foreground">
                Already tracked your grades elsewhere? Upload your exported progress JSON and we'll fill everything in for you.
              </p>
              {setupUploadStatus && (
                <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                  <p className="font-medium">Imported {setupUploadStatus.fileName}</p>
                  <p className="text-xs">
                    {new Date(setupUploadStatus.uploadedAt).toLocaleString(undefined, {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: true,
                    })}
                  </p>
                </div>
              )}
            </div>
            <DialogFooter className="flex flex-col gap-2">
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap">
                <Button
                  variant="outline"
                  className="w-full sm:w-auto gap-2"
                  onClick={handleSetupUploadClick}
                >
                  <Upload className="h-4 w-4" />
                  Upload saved progress
                </Button>
                <Button
                  variant="outline"
                  className="w-full sm:w-auto gap-2"
                  onClick={startAutoGradeImport}
                >
                  <RefreshCw className={cn("h-4 w-4", gradeImportRunning && "animate-spin")} />
                  {gradeImportRunning ? "Importing Grades..." : gradeImportSummary ? "Rerun Auto Import Grades" : "Auto Import Grades"}
                </Button>
              </div>
              <Button className="w-full sm:w-auto sm:self-end" onClick={handleSetupSubmit}>
                Save timeline
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={nextStepsDialogOpen}
          onOpenChange={handleNextStepsOpenChange}
        >
          <DialogContent
            className="max-w-lg"
            onEscapeKeyDown={(event) => {
              if (nextStepsSlideIndex < TRACKER_ONBOARDING_SLIDES.length - 1) {
                event.preventDefault()
              }
            }}
            onInteractOutside={(event) => {
              if (nextStepsSlideIndex < TRACKER_ONBOARDING_SLIDES.length - 1) {
                event.preventDefault()
              }
            }}
          >
            <DialogHeader>
              <DialogTitle>Next steps to get started</DialogTitle>
              <DialogDescription>
                Shape the tracker so prerequisites, progress, and exports stay accurate.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">
                  Course tracker jumpstart
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {nextStepsSlideIndex + 1} / {TRACKER_ONBOARDING_SLIDES.length}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40">
                <div className="mb-2 flex items-center gap-2 text-slate-900 dark:text-slate-100">
                  <Badge variant="secondary" className={TRACKER_ONBOARDING_SLIDES[nextStepsSlideIndex].toneClass}>
                    {TRACKER_ONBOARDING_SLIDES[nextStepsSlideIndex].id}
                  </Badge>
                  <span className="font-semibold">{TRACKER_ONBOARDING_SLIDES[nextStepsSlideIndex].title}</span>
                  {TRACKER_ONBOARDING_SLIDES[nextStepsSlideIndex].optional ? (
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                      Optional
                    </span>
                  ) : null}
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {TRACKER_ONBOARDING_SLIDES[nextStepsSlideIndex].description}
                </p>
              </div>

              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true">
                <motion.div
                  className="h-1.5 rounded-full bg-emerald-500"
                  initial={false}
                  animate={{
                    width: `${((nextStepsSlideIndex + 1) / TRACKER_ONBOARDING_SLIDES.length) * 100}%`,
                  }}
                  transition={{ type: "spring", stiffness: 220, damping: 28 }}
                />
              </div>
            </div>
            <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
              <div className="flex w-full gap-2 sm:w-auto">
                <Button
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={handlePrevStep}
                  disabled={nextStepsSlideIndex === 0}
                >
                  Back
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  onClick={
                    nextStepsSlideIndex >= TRACKER_ONBOARDING_SLIDES.length - 1
                      ? handleNextStepsClose
                      : handleNextStep
                  }
                >
                  {nextStepsSlideIndex >= TRACKER_ONBOARDING_SLIDES.length - 1 ? "Finish" : "Next"}
                </Button>
              </div>
              {nextStepsSlideIndex === 0 ? (
                <Button variant="outline" className="w-full sm:w-auto gap-2" onClick={triggerUploadDialog}>
                  <Upload className="h-4 w-4" />
                  Upload saved progress
                </Button>
              ) : TRACKER_ONBOARDING_SLIDES[nextStepsSlideIndex].id === 5 ||
                TRACKER_ONBOARDING_SLIDES[nextStepsSlideIndex].id === 6 ? (
                <Button variant="outline" className="w-full sm:w-auto gap-2" onClick={() => setUtilityDialogOpen(true)}>
                  <Menu className="h-4 w-4" />
                  Open tools menu
                </Button>
              ) : (
                <span className="text-xs text-slate-500 dark:text-slate-400">Complete all slides to finish onboarding.</span>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog modal={false} open={Boolean(gradeModalCourseId)} onOpenChange={(open) => (!open ? closeGradeModal() : null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {gradeModalCourse ? `${gradeModalCourse.code} — ${gradeModalCourse.name}` : "Manage Grades"}
              </DialogTitle>
              <DialogDescription>
                Track grade attempts and make sure retakes stay in sync with the table view.
              </DialogDescription>
            </DialogHeader>

            {gradeModalCourse ? (
              <div className="space-y-5">
                <div className="rounded-md border border-dashed p-3 text-sm bg-slate-50 dark:bg-slate-900/30">
                  <p className="font-semibold">Latest Grade</p>
                  {gradeModalCourse.lastTaken ? (
                    <div className="mt-1 flex items-center justify-between">
                      <span>
                        Year {gradeModalCourse.lastTaken.year} • {gradeModalCourse.lastTaken.term}
                      </span>
                      <span className="text-base font-bold text-emerald-600 dark:text-emerald-300">
                        {gradeModalLatestAttempt?.grade || "Not recorded"}
                      </span>
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Set the last taken fields in the table to activate the final grade input.
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  <p className="text-sm font-medium">Add Grade Attempt</p>
                  {gradeModalYearOptions.length > 0 ? (
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <div className="flex-1">
                        <Label className="text-xs text-muted-foreground">Year</Label>
                        <Select
                          value={gradeModalForm.year ? String(gradeModalForm.year) : undefined}
                          onValueChange={handleGradeModalYearChange}
                        >
                          <SelectTrigger className="mt-1 h-9 text-sm">
                            <SelectValue placeholder="Year" />
                          </SelectTrigger>
                          <SelectContent className="z-[15000]" position="popper">
                            {gradeModalYearOptions.map((yearOption) => (
                              <SelectItem key={`modal-year-${yearOption}`} value={String(yearOption)}>
                                Year {yearOption}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex-1">
                        <Label className="text-xs text-muted-foreground">Term</Label>
                        <Select
                          value={gradeModalForm.term || undefined}
                          onValueChange={(value) => handleGradeModalTermChange(value as TermName)}
                          disabled={!gradeModalForm.year}
                        >
                          <SelectTrigger className="mt-1 h-9 text-sm">
                            <SelectValue placeholder="Term" />
                          </SelectTrigger>
                          <SelectContent className="z-[15000]" position="popper">
                            {gradeModalTermOptions.map((termOption) => (
                              <SelectItem key={`modal-term-${termOption}`} value={termOption}>
                                {termOption}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex-1">
                        <Label className="text-xs text-muted-foreground">Grade</Label>
                        <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center">
                          <div className="flex-1">
                            {gradeModalForm.year && gradeModalForm.term ? (
                              <Select value={gradeModalForm.grade || undefined} onValueChange={handleGradeModalGradeChange}>
                                <SelectTrigger className="h-9 text-sm">
                                  <SelectValue placeholder="Choose" />
                                </SelectTrigger>
                                <SelectContent className="z-[15000]" position="popper">
                                  {gradeModalGradeOptions.map((option) => (
                                    <SelectItem key={`modal-grade-${option.value}`} value={option.value}>
                                      {option.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              <div className="text-xs text-muted-foreground">Select a year and term first.</div>
                            )}
                          </div>
                          <Button
                            type="button"
                            onClick={handleAddGradeAttempt}
                            disabled={
                              !gradeModalForm.year ||
                              !gradeModalForm.term ||
                              !gradeModalForm.grade ||
                              gradeModalIsDuplicateSelection
                            }
                            className="w-full sm:w-auto"
                          >
                            Add Attempt
                          </Button>
                        </div>
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          {gradeModalIsBeforeLatestPass && gradeModalLatestPassingAttempt
                            ? `Passed on Year ${gradeModalLatestPassingAttempt.year} • ${gradeModalLatestPassingAttempt.term}. Earlier attempts can only be logged as failed outcomes.`
                            : `Valid grades: 0.0, 0.5, 1.0–4.0, 7.0, 8.0, 9.0. Adding a later passing grade will convert older passes to ${DOWNGRADE_FAIL_GRADE} — ${GRADE_LABELS[DOWNGRADE_FAIL_GRADE]} and back-dating a pass clears later term attempts.`}
                        </p>
                        {gradeModalIsDuplicateSelection && (
                          <p className="mt-1 text-[10px] text-amber-600 dark:text-amber-400">
                            Grade already matches the current record for this attempt.
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Update the current year and term to start logging attempts for this course.
                    </p>
                  )}
                  {gradeModalError && <p className="text-xs text-red-500">{gradeModalError}</p>}
                </div>

                <div>
                  <p className="text-sm font-medium mb-2">Grade History</p>
                  {gradeModalAttempts.length > 0 ? (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {gradeModalAttempts.map((attempt) => (
                        <div
                          key={attempt.id}
                          className={cn(
                            "flex items-center justify-between rounded border p-2 text-sm",
                            gradeModalCourse.lastTaken &&
                              attempt.year === gradeModalCourse.lastTaken.year &&
                              attempt.term === gradeModalCourse.lastTaken.term
                              ? "border-emerald-300 bg-emerald-50 dark:border-emerald-800/70 dark:bg-emerald-900/20"
                              : "border-slate-200 dark:border-slate-800",
                          )}
                        >
                          <div>
                            <p className="font-medium">
                              Year {attempt.year} • {attempt.term}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Recorded {new Date(attempt.recordedAt).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-base font-semibold">{attempt.grade || "N/A"}</p>
                            <p className="text-[10px] text-muted-foreground">
                              {GRADE_LABELS[attempt.grade] || ""}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No grades recorded for this course yet.</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Select a course from the table to manage grades.</p>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={closeGradeModal}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={Boolean(pendingGradeReplacement)} onOpenChange={(open) => (!open ? cancelGradeReplacement() : null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Replace Recorded Grade?</DialogTitle>
              <DialogDescription>
                {pendingReplacementCourse
                  ? `${pendingReplacementCourse.code} — ${pendingReplacementCourse.name}`
                  : "This attempt already has a grade."}
              </DialogDescription>
            </DialogHeader>
            {pendingGradeReplacement && (
              <div className="space-y-3 text-sm">
                <p>
                  Year {pendingGradeReplacement.year} • {pendingGradeReplacement.term}
                </p>
                <div className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">Existing Grade</p>
                  <p className="text-base font-semibold">
                    {pendingGradeReplacement.previousGrade || "N/A"}
                  </p>
                </div>
                <div className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">New Grade</p>
                  <p className="text-base font-semibold">{pendingGradeReplacement.grade}</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  Continuing will overwrite the previous grade with the new value.
                </p>
              </div>
            )}
            <DialogFooter className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={cancelGradeReplacement} className="w-full sm:w-auto">
                Cancel
              </Button>
              <Button onClick={confirmGradeReplacement} className="w-full sm:w-auto" variant="destructive">
                Replace Grade
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={Boolean(pendingPassDowngrade)} onOpenChange={(open) => (!open ? cancelPassDowngrade() : null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Resolve Grade Attempt Conflicts?</DialogTitle>
              <DialogDescription>
                {pendingPassDowngradeCourse
                  ? `${pendingPassDowngradeCourse.code} — ${pendingPassDowngradeCourse.name}`
                  : "Logging a new passing grade can alter existing attempts."}
              </DialogDescription>
            </DialogHeader>
            {pendingPassDowngrade && (
              <div className="space-y-4 text-sm">
                <div className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">New Attempt</p>
                  <p className="font-semibold">
                    Year {pendingPassDowngrade.targetAttempt.year} • {pendingPassDowngrade.targetAttempt.term}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Grade {pendingPassDowngrade.targetAttempt.grade} — {GRADE_LABELS[pendingPassDowngrade.targetAttempt.grade] || ""}
                  </p>
                </div>

                {pendingPassDowngrade.downgradeAttempts.length > 0 && (
                  <div>
                    <p className="text-sm font-medium mb-2">
                      Will be changed to {DOWNGRADE_FAIL_GRADE} — {GRADE_LABELS[DOWNGRADE_FAIL_GRADE]}
                    </p>
                    <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                      {pendingPassDowngrade.downgradeAttempts.map((attempt: GradeAttempt) => (
                        <div key={`${attempt.year}-${attempt.term}`} className="rounded border p-2 text-sm">
                          <p className="font-semibold">
                            Year {attempt.year} • {attempt.term}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Current grade {attempt.grade} — {GRADE_LABELS[attempt.grade] || ""}
                          </p>
                        </div>
                      ))}
                    </div>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      This keeps only the newest passing record. Earlier passes are preserved as failed outcomes for audit trails.
                    </p>
                  </div>
                )}

                {pendingPassDowngrade.futureRemovals.length > 0 && (
                  <div>
                    <p className="text-sm font-medium mb-2">Later attempts will be removed</p>
                    <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                      {pendingPassDowngrade.futureRemovals.map((attempt: GradeAttempt) => (
                        <div key={`future-${attempt.year}-${attempt.term}`} className="rounded border p-2 text-sm">
                          <p className="font-semibold">
                            Year {attempt.year} • {attempt.term}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Current grade {attempt.grade || "—"} {attempt.grade ? `— ${GRADE_LABELS[attempt.grade] || ""}` : ""}
                          </p>
                        </div>
                      ))}
                    </div>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      Moving the "Last Taken" back means later term attempts are cleared so your transcript remains chronological.
                    </p>
                  </div>
                )}
              </div>
            )}
            <DialogFooter className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={cancelPassDowngrade} className="w-full sm:w-auto">
                Cancel
              </Button>
              <Button onClick={confirmPassDowngrade} className="w-full sm:w-auto" variant="destructive">
                Apply Changes
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={transcriptModalOpen} onOpenChange={(open) => (!open ? closeTranscriptModal() : null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Save Grades as PDF</DialogTitle>
              <DialogDescription>
                {transcriptStep === "details"
                  ? "Enter your student details so we can stamp them on the transcript."
                  : "Review everything before we generate the PDF."
                }
              </DialogDescription>
            </DialogHeader>

            {transcriptStep === "details" ? (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="transcript-name" className="text-sm font-medium">Student Name</Label>
                  <Input
                    id="transcript-name"
                    defaultValue={transcriptForm.studentName}
                    ref={transcriptNameInputRef}
                    placeholder="Jane Doe"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="transcript-number" className="text-sm font-medium">Student Number</Label>
                  <Input
                    id="transcript-number"
                    defaultValue={transcriptForm.studentNumber}
                    ref={transcriptNumberInputRef}
                    placeholder="2025-123456"
                    className="mt-1"
                  />
                </div>
                {transcriptError && <p className="text-xs text-red-500">{transcriptError}</p>}
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="transcript-export-mode" className="text-sm font-medium">Export format</Label>
                  <Select
                    value={transcriptExportMode}
                    onValueChange={(value: TranscriptExportMode) => setTranscriptExportMode(value)}
                  >
                    <SelectTrigger id="transcript-export-mode" className="mt-1">
                      <SelectValue placeholder="Choose export format" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="chronological">Current format (all attempts)</SelectItem>
                      <SelectItem value="latestByCurriculum">Latest grades only, grouped by curriculum</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {transcriptExportMode === "chronological"
                      ? "Includes every recorded attempt in chronological order."
                      : "Includes only each course's latest recorded grade, grouped by curriculum year."
                    }
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-md border p-3">
                    <p className="text-xs text-muted-foreground">Student</p>
                    <p className="font-medium">{transcriptForm.studentName || "—"}</p>
                  </div>
                  <div className="rounded-md border p-3">
                    <p className="text-xs text-muted-foreground">Student No.</p>
                    <p className="font-medium">{transcriptForm.studentNumber || "—"}</p>
                  </div>
                  <div className="rounded-md border p-3">
                    <p className="text-xs text-muted-foreground">Starting Year</p>
                    <p className="font-medium">S.Y. {startYear}-{startYear + 1}</p>
                  </div>
                  <div className="rounded-md border p-3">
                    <p className="text-xs text-muted-foreground">Current Standing</p>
                    <p className="font-medium">Year {currentYearLevel} • {currentTerm}</p>
                  </div>
                  <div className="rounded-md border p-3">
                    <p className="text-xs text-muted-foreground">Date Generated</p>
                    <p className="font-medium">{new Date().toLocaleString()}</p>
                  </div>
                  <div className="rounded-md border p-3">
                    <p className="text-xs text-muted-foreground">App Version</p>
                    <p className="font-medium">v{APP_VERSION}</p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium">Recorded Grades ({transcriptEntries.length})</p>
                    {transcriptEntries.length > 0 && (
                      <span className="text-xs text-muted-foreground">
                        {transcriptExportMode === "chronological"
                          ? "Showing chronological order"
                          : "Preview still shows attempts list (PDF will include latest per course)"
                        }
                      </span>
                    )}
                  </div>
                  {transcriptEntries.length > 0 ? (
                    <div className="max-h-48 overflow-y-auto rounded border">
                      <table className="min-w-full text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-900/40">
                          <tr>
                            <th className="px-3 py-2 text-left font-semibold">Code</th>
                            <th className="px-3 py-2 text-left font-semibold">Title</th>
                            <th className="px-3 py-2 text-left font-semibold">Units</th>
                            <th className="px-3 py-2 text-left font-semibold">Year & Term</th>
                            <th className="px-3 py-2 text-left font-semibold">Grade</th>
                          </tr>
                        </thead>
                        <tbody>
                          {transcriptEntries.slice(0, 8).map((entry) => (
                            <tr key={entry.id} className="border-t text-[11px]">
                              <td className="px-3 py-1">{entry.courseCode}</td>
                              <td className="px-3 py-1">{entry.courseName}</td>
                              <td className="px-3 py-1">{entry.units}</td>
                              <td className="px-3 py-1">Year {entry.year} • {entry.term}</td>
                              <td className="px-3 py-1">{entry.grade || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {transcriptEntries.length > 8 && (
                        <p className="px-3 py-2 text-xs text-muted-foreground">+{transcriptEntries.length - 8} more entries will be included.</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No grade attempts recorded yet. You can still generate the PDF.</p>
                  )}
                </div>
                {transcriptError && <p className="text-xs text-red-500">{transcriptError}</p>}
              </div>
            )}

            <DialogFooter className="flex flex-col sm:flex-row sm:justify-between">
              {transcriptStep === "review" ? (
                <Button variant="outline" onClick={() => setTranscriptStep("details")} className="w-full sm:w-auto">
                  Back
                </Button>
              ) : (
                <Button variant="outline" onClick={closeTranscriptModal} className="w-full sm:w-auto">
                  Cancel
                </Button>
              )}
              {transcriptStep === "details" ? (
                <Button onClick={goToTranscriptReview} className="w-full sm:w-auto">
                  Review Details
                </Button>
              ) : (
                <Button onClick={handleGenerateTranscriptPdf} className="w-full sm:w-auto">
                  Generate PDF
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={noGradesDialogOpen} onOpenChange={setNoGradesDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add a Grade First</DialogTitle>
              <DialogDescription>
                Record at least one course grade before generating the transcript PDF.
              </DialogDescription>
            </DialogHeader>
            <div className="text-sm text-muted-foreground">
              Use the Final Grade column or grade modal to log your first attempt, then try exporting again.
            </div>
            <DialogFooter>
              <Button onClick={() => setNoGradesDialogOpen(false)}>Okay</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {mounted &&
          createPortal(
            <AnimatePresence>
              {showJumpButton && !isBottomNavVisible && (
                <motion.div
                  key="course-tracker-floating-back-to-top"
                  initial={{ opacity: 0, y: 12, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 12, scale: 0.95 }}
                  transition={{ duration: 0.2, ease: "easeInOut" }}
                  className="pointer-events-none fixed bottom-24 right-4 z-[10000] sm:bottom-16 sm:right-8 md:bottom-6 md:right-[5.5rem] hidden md:block"
                >
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="pointer-events-auto shadow-lg shadow-slate-500/30"
                    onClick={scrollToPageTop}
                    aria-label="Back to top"
                  >
                    <ArrowUp className="h-4 w-4" />
                    Back to top
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>,
            document.body,
          )}

        <div className="hidden md:block mt-10 mb-6" ref={bottomNavigationRef}>
          <QuickNavigation showBackToTop />
        </div>

      </div>
      </div>
      </TooltipProvider>
    </>
  )
}
