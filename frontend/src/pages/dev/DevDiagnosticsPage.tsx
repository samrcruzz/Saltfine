import DevDiagnosticsCards from '../../components/dev/DevDiagnosticsCards'
import { useDevConsoleData } from '../../hooks/useDevConsoleData'

export default function DevDiagnosticsPage() {
  const { status, refreshAll } = useDevConsoleData()
  return <DevDiagnosticsCards status={status} onRefresh={refreshAll} />
}
