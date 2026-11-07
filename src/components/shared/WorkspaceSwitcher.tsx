import { useState } from 'react'

export interface Workspace {
  id: string
  name: string
  type: 'customer' | 'broker' | 'supplier' | 'managed'
  icon: string
}

const defaultWorkspaces: Workspace[] = [
  { id: 'customer', name: 'Personal Shopping', type: 'customer', icon: '🛍️' },
  { id: 'broker', name: 'Kampala Deals Broker', type: 'broker', icon: '🤝' },
  { id: 'supplier', name: 'Élair Parfumerie', type: 'supplier', icon: '🏪' },
]

interface WorkspaceSwitcherProps {
  workspaces?: Workspace[]
  currentWorkspace?: string
  onSwitch?: (workspaceId: string) => void
}

export default function WorkspaceSwitcher({
  workspaces = defaultWorkspaces,
  currentWorkspace,
  onSwitch,
}: WorkspaceSwitcherProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [internalWorkspace, setInternalWorkspace] = useState(workspaces[0]?.id || 'customer')

  const activeId = currentWorkspace ?? internalWorkspace
  const current = workspaces.find((w) => w.id === activeId) || workspaces[0]

  const handleSelect = (workspaceId: string) => {
    setInternalWorkspace(workspaceId)
    onSwitch?.(workspaceId)
    setIsOpen(false)
  }

  return (
    <div className="relative inline-block w-full sm:w-auto">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full sm:w-auto flex items-center justify-between sm:justify-start gap-2 px-3 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-lg shrink-0">{current?.icon}</span>
          <span className="text-sm font-medium text-gray-900 truncate">{current?.name}</span>
        </div>
        <svg className="w-4 h-4 text-gray-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <>
          {/* Backdrop */}
          <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />

          {/* Dropdown */}
          <div className="absolute top-full left-0 mt-2 w-full sm:w-64 max-w-[calc(100vw-2rem)] bg-white border border-gray-200 rounded-lg shadow-lg z-20">
            <div className="p-2">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide px-3 py-2">
                Switch Workspace
              </p>
              {workspaces.map((workspace) => (
                <button
                  key={workspace.id}
                  type="button"
                  onClick={() => handleSelect(workspace.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                    workspace.id === activeId
                      ? 'bg-primary-light text-primary'
                      : 'hover:bg-gray-50 text-gray-700'
                  }`}
                >
                  <span className="text-lg shrink-0">{workspace.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{workspace.name}</p>
                    <p className="text-xs text-gray-500 capitalize">{workspace.type}</p>
                  </div>
                  {workspace.id === activeId && (
                    <svg className="w-5 h-5 text-primary shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
