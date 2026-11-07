interface TimelineStep {
  status: string
  date?: string
  completed: boolean
  current?: boolean
}

interface StatusTimelineProps {
  steps: TimelineStep[]
}

export default function StatusTimeline({ steps }: StatusTimelineProps) {
  return (
    <div className="relative">
      {steps.map((step, index) => (
        <div key={index} className="flex gap-4 pb-8 last:pb-0">
          {/* Line */}
          <div className="flex flex-col items-center">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center border-2 ${
                step.current
                  ? 'bg-primary border-primary text-white'
                  : step.completed
                  ? 'bg-green-500 border-green-500 text-white'
                  : 'bg-white border-gray-300 text-gray-400'
              }`}
            >
              {step.completed && !step.current ? (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : step.current ? (
                <div className="w-2 h-2 bg-white rounded-full" />
              ) : (
                <div className="w-2 h-2 bg-gray-300 rounded-full" />
              )}
            </div>
            {index < steps.length - 1 && (
              <div
                className={`w-0.5 flex-1 mt-2 ${
                  step.completed ? 'bg-green-500' : 'bg-gray-300'
                }`}
              />
            )}
          </div>

          {/* Content */}
          <div className="flex-1 pt-1">
            <p
              className={`font-medium ${
                step.current ? 'text-primary' : step.completed ? 'text-gray-900' : 'text-gray-500'
              }`}
            >
              {step.status}
            </p>
            {step.date && <p className="text-sm text-gray-500 mt-1">{step.date}</p>}
          </div>
        </div>
      ))}
    </div>
  )
}
