import type { ReportInfo } from '@shared/types'

interface HeaderProps {
  reportInfo: ReportInfo | null
}

export function Header({ reportInfo }: HeaderProps) {
  return (
    <header className="app-header">
      <div className="header-brand">
        <img
          src={`${import.meta.env.BASE_URL}icon.png`}
          alt=""
          className="header-logo"
          aria-hidden="true"
        />
        <div>
          <p className="header-eyebrow">United States Air Force</p>
          <h1>KEYSYS</h1>
          <p className="header-subtitle">Key Checkout &amp; Tracking System</p>
        </div>
      </div>
      {reportInfo && (
        <div className="header-meta">
          <span className="meta-label">Inventory Report</span>
          <span className="meta-value">{reportInfo.reportDate}</span>
        </div>
      )}
    </header>
  )
}
