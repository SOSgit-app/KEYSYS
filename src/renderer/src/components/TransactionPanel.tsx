import { useEffect, useState } from 'react'
import type { ProfileInfo } from '@shared/types'
import { isWebRuntime } from '../web/install'

export function TransactionPanel() {
  const [profile, setProfile] = useState<ProfileInfo | null>(null)
  const webRuntime = isWebRuntime()

  useEffect(() => {
    void window.keysys.getProfileInfo().then(setProfile)
  }, [])

  return (
    <section className="info-panel">
      <h2>Key Control Procedures</h2>
      <ul>
        <li>Verify holder identity and unit before issuing any key.</li>
        <li>Record purpose of issue for all checkouts.</li>
        <li>Return keys promptly — update the system upon receipt.</li>
        <li>Report lost or unaccounted keys to the Key Control Officer immediately.</li>
        {webRuntime ? (
          <>
            <li>
              Use <strong>Save Backup</strong> (Ctrl+S) to download a JSON snapshot of this
              browser&apos;s data.
            </li>
            <li>
              Use <strong>Restore Backup</strong> (Ctrl+O) to recover from a saved snapshot if data
              is lost or you are moving between machines.
            </li>
          </>
        ) : (
          <>
            <li>
              Use <strong>File → Save Backup</strong> (Ctrl+S) to snapshot your data. Backups are
              stored in your profile folder.
            </li>
            <li>
              Use <strong>File → Restore Backup</strong> (Ctrl+O) to recover from a saved snapshot if
              data is lost or erased.
            </li>
          </>
        )}
      </ul>
      {profile && (
        <p className="profile-path muted">
          {webRuntime ? 'Storage' : 'Profile'}: {profile.profilePath}
          {profile.backupCount > 0 && ` · ${profile.backupCount} backup(s) on file`}
        </p>
      )}
    </section>
  )
}
