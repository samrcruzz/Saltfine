import { useState } from 'react'
import { Trash2, UserPlus, Users } from 'lucide-react'
import Button from '../ui/Button'
import Card from '../ui/Card'
import { Field, inputClass } from '../ui/Field'
import { useToast } from '../ui/Toast'
import type { Role } from '../../services/auth'
import { createDevUser, deleteDevUser, updateDevUser, type DevUserAccount } from '../../services/devApi'

export interface UserAccountsCardProps {
  users: DevUserAccount[]
  currentUsername: string
  onRefresh: () => void
}

export default function UserAccountsCard({ users, currentUsername, onRefresh }: UserAccountsCardProps) {
  const showToast = useToast()
  const [newUsername, setNewUsername] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newRole, setNewRole] = useState<Role>('viewer')
  const [busy, setBusy] = useState(false)

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await createDevUser(newUsername, newRole, newPassword)
      showToast(`Added user '${newUsername}' (${newRole})`)
      setNewUsername('')
      setNewPassword('')
      onRefresh()
    } catch (err) {
      showToast((err as Error).message, { tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title="User Accounts & Role Management">
      <div className="space-y-4">
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-left text-xs">
            <thead className="bg-canvas text-ink-500">
              <tr>
                <th className="px-3 py-2 font-semibold">Username</th>
                <th className="px-3 py-2 font-semibold">Role</th>
                <th className="px-3 py-2 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.map((u) => {
                const isSelf = u.username.toLowerCase() === currentUsername.toLowerCase()
                return (
                  <tr key={u.username}>
                    <td className="px-3 py-2 font-mono font-semibold text-ink-900">
                      {u.username} {isSelf && <span className="text-ink-400">(you)</span>}
                    </td>
                    <td className="px-3 py-2">
                      <span className="rounded bg-canvas px-2 py-0.5 font-mono uppercase text-ink-700">{u.role}</span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="inline-flex gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={isSelf}
                          onClick={async () => {
                            const nextRole: Role = u.role === 'dev' ? 'viewer' : 'dev'
                            try {
                              await updateDevUser(u.username, { role: nextRole })
                              showToast(`Changed ${u.username} to ${nextRole}`)
                              onRefresh()
                            } catch (err) {
                              showToast((err as Error).message, { tone: 'error' })
                            }
                          }}
                        >
                          Make {u.role === 'dev' ? 'Viewer' : 'Dev'}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={Trash2}
                          disabled={isSelf}
                          onClick={async () => {
                            try {
                              await deleteDevUser(u.username)
                              showToast(`Removed ${u.username}`)
                              onRefresh()
                            } catch (err) {
                              showToast((err as Error).message, { tone: 'error' })
                            }
                          }}
                        >
                          Remove
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <form
          onSubmit={handleCreateUser}
          className="grid gap-3 rounded-lg border border-line bg-canvas p-3 sm:grid-cols-4 sm:items-end"
        >
          <Field label="New Username">
            {(id) => (
              <input
                id={id}
                className={inputClass}
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="operator1"
                required
              />
            )}
          </Field>
          <Field label="Password (min 8)">
            {(id) => (
              <input
                id={id}
                type="password"
                minLength={8}
                className={inputClass}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            )}
          </Field>
          <Field label="Role">
            {(id) => (
              <select
                id={id}
                className={inputClass}
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as Role)}
              >
                <option value="viewer">Viewer</option>
                <option value="dev">Dev</option>
              </select>
            )}
          </Field>
          <Button type="submit" variant="primary" size="sm" icon={UserPlus} disabled={busy}>
            Add Account
          </Button>
        </form>

        <p className="flex items-center gap-1.5 text-xs text-ink-500">
          <Users className="size-3.5" aria-hidden="true" />
          The User Dashboard stays accessible by default; Dev accounts unlock this dedicated Dev Dashboard.
        </p>
      </div>
    </Card>
  )
}
