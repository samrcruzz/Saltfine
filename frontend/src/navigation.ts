import { lazy } from 'react'
import {
  Activity,
  ChartColumn,
  ClipboardList,
  Cpu,
  FlaskConical,
  FolderGit2,
  History,
  Play,
  Sliders,
} from 'lucide-react'
import LiveResult from './pages/LiveResult'
import SaltRecordLog from './pages/SaltRecordLog'
import type { NavigationPage } from './types/saltfine'

// User Dashboard pages (lazy loaded)
const Reports = lazy(() => import('./pages/Reports'))
const LabAnalysis = lazy(() => import('./pages/LabAnalysis'))

// Dedicated Dev Dashboard pages (lazy loaded only inside #/dev)
const DevDiagnosticsPage = lazy(() => import('./pages/dev/DevDiagnosticsPage'))
const DevTrainingPage = lazy(() => import('./pages/dev/DevTrainingPage'))
const DevDatasetPage = lazy(() => import('./pages/dev/DevDatasetPage'))
const DevModelsPage = lazy(() => import('./pages/dev/DevModelsPage'))
const DevSettingsPage = lazy(() => import('./pages/dev/DevSettingsPage'))

export const PAGES: NavigationPage[] = [
  {
    id: 'live',
    label: 'Live Classification Result',
    shortLabel: 'Live Result',
    status: 'Vision module connected',
    icon: Activity,
    component: LiveResult,
  },
  {
    id: 'analysis',
    label: 'Lab & Image Analysis',
    shortLabel: 'Lab Analysis',
    status: 'Analysis engine ready',
    icon: FlaskConical,
    component: LabAnalysis,
  },
  {
    id: 'records',
    label: 'Salt-Record Log',
    shortLabel: 'Salt Records',
    status: 'Database connected',
    icon: ClipboardList,
    component: SaltRecordLog,
  },
  {
    id: 'reports',
    label: 'Reports',
    shortLabel: 'Reports',
    status: 'Database connected',
    icon: ChartColumn,
    component: Reports,
  },
]

export const PAGE_IDS: string[] = PAGES.map((page) => page.id)
export const DEFAULT_PAGE_ID = 'live'

export const DEV_PAGES: NavigationPage[] = [
  {
    id: 'dev/diagnostics',
    label: 'Environment & Diagnostics',
    shortLabel: 'Diagnostics',
    status: 'Developer runtime ready',
    icon: Cpu,
    component: DevDiagnosticsPage,
    minRole: 'dev',
  },
  {
    id: 'dev/training',
    label: 'Model Training & Fine-Tuning',
    shortLabel: 'Training',
    status: 'YOLOv8 trainer ready',
    icon: Play,
    component: DevTrainingPage,
    minRole: 'dev',
  },
  {
    id: 'dev/dataset',
    label: 'Dataset & Review Pipeline',
    shortLabel: 'Dataset',
    status: 'Dataset pipeline ready',
    icon: FolderGit2,
    component: DevDatasetPage,
    minRole: 'dev',
  },
  {
    id: 'dev/models',
    label: 'Model Versions & Runs',
    shortLabel: 'Versions',
    status: 'Model registry ready',
    icon: History,
    component: DevModelsPage,
    minRole: 'dev',
  },
  {
    id: 'dev/settings',
    label: 'Config & Users',
    shortLabel: 'Settings',
    status: 'Configuration ready',
    icon: Sliders,
    component: DevSettingsPage,
    minRole: 'dev',
  },
]

export const DEV_PAGE_IDS: string[] = DEV_PAGES.map((page) => page.id)
export const DEFAULT_DEV_PAGE_ID = 'dev/diagnostics'
