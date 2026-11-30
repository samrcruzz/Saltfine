import ModelVersionsCard from '../../components/dev/ModelVersionsCard'
import { useDevConsoleData } from '../../hooks/useDevConsoleData'

export default function DevModelsPage() {
  const { models, refreshAll } = useDevConsoleData()
  return <ModelVersionsCard models={models} onRefresh={refreshAll} />
}
