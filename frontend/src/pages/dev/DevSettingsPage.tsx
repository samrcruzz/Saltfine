import { useAuth } from '../../auth/AuthProvider'
import InferenceConfigCard from '../../components/dev/InferenceConfigCard'
import UserAccountsCard from '../../components/dev/UserAccountsCard'
import { useDevConsoleData } from '../../hooks/useDevConsoleData'

export default function DevSettingsPage() {
  const { user } = useAuth()
  const { status, users, refreshAll } = useDevConsoleData()
  return (
    <div className="grid gap-5 xl:grid-cols-12">
      <div className="xl:col-span-5">
        <InferenceConfigCard initialConfig={status?.config} />
      </div>
      <div className="xl:col-span-7">
        <UserAccountsCard users={users} currentUsername={user?.username ?? ''} onRefresh={refreshAll} />
      </div>
    </div>
  )
}
