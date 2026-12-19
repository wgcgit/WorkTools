import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { subscribeJobs } from './api'

const JobContext = createContext({ jobs: {}, list: [] })

export function JobProvider({ children }) {
  const [jobs, setJobs] = useState({})

  useEffect(() => {
    const unsub = subscribeJobs((job) => {
      setJobs((prev) => ({ ...prev, [job.id]: job }))
    })
    return unsub
  }, [])

  const value = useMemo(() => ({ jobs, list: Object.values(jobs) }), [jobs])
  return <JobContext.Provider value={value}>{children}</JobContext.Provider>
}

export function useJobs() {
  return useContext(JobContext)
}

/** 当前正在跑的任务（跨应用只会有一个） */
export function useActiveJob() {
  const { list } = useJobs()
  return (
    list.find((j) => j.status === 'running' || j.status === 'validating') ||
    list.find((j) => j.status === 'queued') ||
    null
  )
}
