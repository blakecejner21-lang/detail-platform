
import { useParams } from 'react-router'

import ExistingJobEditorPage from './ExistingJobEditorPage'
import NewJobPage from './NewJobPage'

type Props = {
  companyId?: string
  demo?: boolean
}

export default function JobEditorPage({
  companyId,
  demo = false
}: Props) {

  const { jobId } = useParams()

  if (jobId) {
    return (
      <ExistingJobEditorPage
        companyId={companyId}
        demo={demo}
      />
    )
  }

  return (
    <NewJobPage
      key={demo ? 'demo' : companyId}
      companyId={companyId}
      demo={demo}
    />
  )
}
