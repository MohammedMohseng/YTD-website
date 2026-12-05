import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowUpRightFromSquare,
  ChevronRight,
  CircleDollarSign,
  Download,
  FileCheck2,
  FileClock,
  Filter,
  Layers3,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  UsersRound,
  WalletCards,
  Wrench,
} from "lucide-react";
import {
  Button,
  PageHeading,
  Panel,
  SectionTitle,
  StatCard,
  StatusBadge,
} from "@/src/components/ui";
import { ApplicationsAdmin } from "@/src/components/applications-admin";
import type { AdminApplication } from "@/src/shared/applications";
import type { PlatformCode } from "@prisma/client";

const receipts = [
  [
    "Nadia Okafor",
    "nadia@pixelcraft.co",
    "Pro Pack · 2,500 pts",
    "Bank transfer",
    "$19.00",
    "Pending",
  ],
  [
    "Marcus Chen",
    "m.chen@linuxmail.org",
    "Studio Pack · 6,000 pts",
    "USDT transfer",
    "$39.00",
    "Pending",
  ],
  [
    "Elena Rostova",
    "elena@rostova.dev",
    "Starter Pack · 500 pts",
    "Bank transfer",
    "$5.00",
    "Approved",
  ],
  [
    "Tariq Al-Mansoor",
    "tariq@mediaflow.ae",
    "Pro Pack · 2,500 pts",
    "Bank transfer",
    "$19.00",
    "Pending",
  ],
];

const users = [
  [
    "NO",
    "Nadia Okafor",
    "nadia@pixelcraft.co",
    "Creator",
    "1,420 pts",
    "6",
    "Oct 14, 2026",
    "Active",
  ],
  [
    "MC",
    "Marcus Chen",
    "m.chen@linuxmail.org",
    "Developer",
    "385 pts",
    "2",
    "Nov 02, 2026",
    "Active",
  ],
  [
    "ER",
    "Elena Rostova",
    "elena@rostova.dev",
    "Member",
    "520 pts",
    "1",
    "Nov 19, 2026",
    "Active",
  ],
  [
    "TM",
    "Tariq Al-Mansoor",
    "tariq@mediaflow.ae",
    "Member",
    "0 pts",
    "0",
    "Nov 28, 2026",
    "Suspended",
  ],
];

const packages = [
  {
    name: "Starter Pack",
    points: "500",
    price: "$5",
    purchases: "1,240",
    color: "blue",
  },
  {
    name: "Pro Pack",
    points: "2,500",
    price: "$19",
    purchases: "3,810",
    color: "purple",
    popular: true,
  },
  {
    name: "Studio Pack",
    points: "6,000",
    price: "$39",
    purchases: "915",
    color: "green",
  },
  {
    name: "Enterprise Pack",
    points: "15,000",
    price: "$89",
    purchases: "210",
    color: "amber",
  },
];

export function AdminDashboard({
  applicationCount,
  activePlatformCount,
}: {
  applicationCount: number;
  activePlatformCount: number;
}) {
  return (
    <>
      <PageHeading
        eyebrow="SATURDAY, DECEMBER 5, 2026"
        title="Good morning, Alex"
        description="Here’s what’s happening across your platform today."
        action={
          <Button variant="secondary">
            <Download size={16} /> Export report
          </Button>
        }
      />
      <div className="stats-grid stats-grid-four">
        <StatCard
          label="Total users"
          value="14,820"
          detail="+312 this week"
          icon={UsersRound}
          tone="blue"
        />
        <StatCard
          label="Apps & software"
          value={String(applicationCount)}
          detail={`Across ${activePlatformCount} active platforms`}
          icon={Layers3}
          tone="purple"
        />
        <StatCard
          label="Points circulating"
          value="482,500"
          detail="18 active tool services"
          icon={WalletCards}
          tone="green"
        />
        <StatCard
          label="Pending receipts"
          value="7"
          detail="$142.00 awaiting review"
          icon={FileClock}
          tone="amber"
        />
      </div>
      <div className="dashboard-grid">
        <Panel className="dashboard-chart">
          <SectionTitle
            title="Platform activity"
            detail="User growth and services · Last 30 days"
            action={
              <button className="select-control">
                Last 30 days <ChevronRight size={14} />
              </button>
            }
          />
          <div className="chart-legend">
            <span>
              <i className="legend-dot legend-indigo" />
              New users
            </span>
            <span>
              <i className="legend-dot legend-cyan" />
              Jobs completed
            </span>
          </div>
          <div className="chart-bars" aria-label="Activity chart">
            {[
              42, 56, 49, 67, 55, 74, 62, 82, 70, 91, 77, 69, 88, 63, 76, 96,
              73, 84, 66, 94, 78, 89, 72, 100, 82, 92, 75, 96,
            ].map((height, index) => (
              <div className="chart-bar-group" key={index}>
                <i style={{ height: `${height}%` }} />
                <i style={{ height: `${Math.max(14, height * 0.62)}%` }} />
              </div>
            ))}
          </div>
          <div className="chart-axis">
            <span>Nov 06</span>
            <span>Nov 13</span>
            <span>Nov 20</span>
            <span>Nov 27</span>
            <span>Dec 05</span>
          </div>
        </Panel>
        <Panel className="quick-stats">
          <SectionTitle
            title="Quick snapshot"
            detail="A live look at your platform"
          />
          <div className="snapshot-row">
            <span className="snapshot-icon snapshot-blue">
              <UsersRound size={17} />
            </span>
            <span>
              <strong>4,281</strong>
              <small>Active this month</small>
            </span>
            <span className="snapshot-change">+12.8%</span>
          </div>
          <div className="snapshot-row">
            <span className="snapshot-icon snapshot-purple">
              <Wrench size={17} />
            </span>
            <span>
              <strong>18,402</strong>
              <small>Jobs completed</small>
            </span>
            <span className="snapshot-change">+8.2%</span>
          </div>
          <div className="snapshot-row">
            <span className="snapshot-icon snapshot-green">
              <CircleDollarSign size={17} />
            </span>
            <span>
              <strong>$8,240</strong>
              <small>Revenue this month</small>
            </span>
            <span className="snapshot-change">+16.4%</span>
          </div>
          <Link
            className="text-link snapshot-link"
            href="/admin/users-referrals"
          >
            View platform analytics <ArrowRight size={15} />
          </Link>
        </Panel>
      </div>
      <Panel className="table-panel">
        <SectionTitle
          title="Payment receipt review"
          detail="Verify manual transfer receipts to credit user points wallets."
          action={
            <Link className="text-link" href="/admin/payments-receipts">
              Manage all <ArrowRight size={15} />
            </Link>
          }
        />
        <ReceiptTable compact />
      </Panel>
    </>
  );
}

export function AdminSection({
  section,
  applicationData,
}: {
  section: string;
  applicationData?: {
    applications: AdminApplication[];
    platforms: Array<{ code: PlatformCode; name: string }>;
    downloadsConfigured: boolean;
    uploadsConfigured: boolean;
  };
}) {
  switch (section) {
    case "payments-receipts":
      return <PaymentsPage />;
    case "apps-software":
      if (!applicationData) throw new Error("Application management data was not loaded.");
      return <ApplicationsAdmin {...applicationData} />;
    case "plans-points":
      return <PlansPage />;
    case "services-features":
      return <ServicesPage />;
    case "users-referrals":
      return <UsersPage />;
    default:
      return <NotFoundSection section={section} />;
  }
}

function PaymentsPage() {
  return (
    <>
      <PageHeading
        eyebrow="USERS & ECONOMY"
        title="Payments & receipts"
        description="Review manual payments and keep your transaction ledger in sync."
        action={
          <Button variant="secondary">
            <Download size={16} /> Export ledger
          </Button>
        }
      />
      <div className="stats-grid stats-grid-three">
        <StatCard
          label="Awaiting review"
          value="7 receipts"
          detail="$142.00 in pending payments"
          icon={FileClock}
          tone="amber"
        />
        <StatCard
          label="Approved this month"
          value="128 receipts"
          detail="$2,840.00 processed"
          icon={FileCheck2}
          tone="green"
        />
        <StatCard
          label="Needs attention"
          value="2 receipts"
          detail="Submitted more than 24h ago"
          icon={ShieldCheck}
          tone="purple"
        />
      </div>
      <Panel className="table-panel">
        <div className="table-toolbar">
          <div className="tab-list">
            <button className="tab-active">
              Pending <span>7</span>
            </button>
            <button>Approved</button>
            <button>Rejected</button>
          </div>
          <div className="table-tools">
            <label className="table-search">
              <Search size={16} />
              <input placeholder="Search reference or user" />
            </label>
            <button className="icon-button bordered">
              <Filter size={16} />
            </button>
          </div>
        </div>
        <ReceiptTable />
      </Panel>
    </>
  );
}

function ReceiptTable({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`table-scroll ${compact ? "table-compact" : ""}`}>
      <table>
        <thead>
          <tr>
            <th>Reference</th>
            <th>User</th>
            <th>Package</th>
            <th>Method</th>
            <th>Amount</th>
            <th>Status</th>
            <th>{compact ? "Review" : "Action"}</th>
          </tr>
        </thead>
        <tbody>
          {receipts.slice(0, compact ? 3 : undefined).map((row, i) => (
            <tr key={row[0]}>
              <td>
                <span className="mono-text">PAY-90{42 - i}</span>
                <small className="cell-caption">Dec {5 - i}, 2026</small>
              </td>
              <td>
                <div className="person-cell">
                  <span className={`avatar avatar-${i % 3}`}>
                    {row[0]
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </span>
                  <span>
                    <strong>{row[0]}</strong>
                    <small>{row[1]}</small>
                  </span>
                </div>
              </td>
              <td>{row[2]}</td>
              <td>{row[3]}</td>
              <td>
                <strong>{row[4]}</strong>
              </td>
              <td>
                <StatusBadge
                  tone={row[5] === "Approved" ? "success" : "warning"}
                >
                  {row[5]}
                </StatusBadge>
              </td>
              <td>
                <button className="table-action">
                  {row[5] === "Pending" ? "Review" : "View"}{" "}
                  <ArrowUpRightFromSquare size={13} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!compact && (
        <div className="table-footer">
          <span>Showing 1–4 of 7 receipts</span>
          <div>
            <button className="pagination-button" disabled>
              Previous
            </button>
            <button className="pagination-button">
              Next <ArrowRight size={13} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PlansPage() {
  return (
    <>
      <PageHeading
        eyebrow="USERS & ECONOMY"
        title="Plans & points"
        description="Configure points packages and the rewards that bring your community back."
        action={
          <Button>
            <Plus size={16} /> Create package
          </Button>
        }
      />
      <div className="package-grid">
        {packages.map((item) => (
          <Panel className="package-card" key={item.name}>
            {item.popular && (
              <span className="popular-label">MOST POPULAR</span>
            )}
            <div className={`package-mark package-${item.color}`}>
              <WalletCards size={19} />
            </div>
            <h2>{item.name}</h2>
            <p className="package-points">
              {item.points} <span>points</span>
            </p>
            <div className="package-price">
              <strong>{item.price}</strong>
              <span>USD</span>
            </div>
            <div className="package-purchases">{item.purchases} purchases</div>
            <Button variant="secondary" className="full-button">
              Edit package
            </Button>
          </Panel>
        ))}
      </div>
      <div className="dashboard-grid">
        <Panel>
          <SectionTitle
            title="Points economy rules"
            detail="Reward members for growing the community."
            action={<Button variant="secondary">Update rules</Button>}
          />
          <div className="rule-row">
            <div className="rule-symbol">✦</div>
            <div>
              <strong>Welcome bonus</strong>
              <small>New user account verified</small>
            </div>
            <strong className="rule-value">50 pts</strong>
          </div>
          <div className="rule-row">
            <div className="rule-symbol">↗</div>
            <div>
              <strong>Referral reward</strong>
              <small>Per qualified signup</small>
            </div>
            <strong className="rule-value">100 pts</strong>
          </div>
        </Panel>
        <Panel className="economy-summary">
          <div className="economy-orb">
            <WalletCards size={23} />
          </div>
          <span className="eyebrow">TOTAL POINTS ISSUED</span>
          <strong>2.48M</strong>
          <p>Points distributed across 14,820 members</p>
          <div className="mini-progress">
            <i />
          </div>
          <small>Wallet activity is up 8.2% this month</small>
        </Panel>
      </div>
    </>
  );
}

function ServicesPage() {
  const rows = [
    ["4K Video Compressor", "Video tools", "25 pts", "2 GB", "Active"],
    ["PDF Merge & OCR", "PDF tools", "15 pts", "250 MB", "Active"],
    ["LUT & Preset Packs", "Downloads", "40 pts", "ZIP archive", "Active"],
    ["AI Audio Stem Splitter", "Future tools", "35 pts", "500 MB", "Beta"],
  ];
  return (
    <>
      <PageHeading
        eyebrow="CATALOG & TOOLS"
        title="Services & features"
        description="Configure points pricing, upload limits, and availability for each cloud tool."
        action={
          <Button>
            <Plus size={16} /> Add service
          </Button>
        }
      />
      <Panel className="table-panel">
        <SectionTitle
          title="Marketplace services"
          detail="Cloud tools available to your members"
          action={
            <button className="select-control">
              <Settings2 size={15} /> Service settings
            </button>
          }
        />
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Service name</th>
                <th>Category</th>
                <th>Points cost</th>
                <th>Input limit</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row[0]}>
                  <td>
                    <div className="service-name">
                      <span className="service-icon">
                        <Wrench size={16} />
                      </span>
                      <strong>{row[0]}</strong>
                    </div>
                  </td>
                  <td>{row[1]}</td>
                  <td>
                    <strong>{row[2]}</strong>
                  </td>
                  <td>{row[3]}</td>
                  <td>
                    <StatusBadge
                      tone={row[4] === "Beta" ? "purple" : "success"}
                    >
                      {row[4]}
                    </StatusBadge>
                  </td>
                  <td>
                    <button className="table-action">
                      Configure <ChevronRight size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel className="feature-flags">
        <SectionTitle
          title="System feature flags"
          detail="Enable or pause platform-wide capabilities."
        />
        <div className="feature-row">
          <span className="feature-flag-icon">
            <UsersRound size={17} />
          </span>
          <div>
            <strong>Referral bonus program</strong>
            <small>Credit 100 points on verified friend signup</small>
          </div>
          <StatusBadge>Enabled</StatusBadge>
        </div>
        <div className="feature-row">
          <span className="feature-flag-icon">
            <FileCheck2 size={17} />
          </span>
          <div>
            <strong>Manual receipt upload</strong>
            <small>Allow bank & USDT transfer proofs</small>
          </div>
          <StatusBadge>Enabled</StatusBadge>
        </div>
      </Panel>
    </>
  );
}

function UsersPage() {
  return (
    <>
      <PageHeading
        eyebrow="USERS & ECONOMY"
        title="Users & referrals"
        description="Understand your community, manage accounts, and track referral growth."
        action={
          <Button>
            <Plus size={16} /> Invite user
          </Button>
        }
      />
      <div className="stats-grid stats-grid-three">
        <StatCard
          label="Registered accounts"
          value="14,820"
          detail="98.4% verified emails"
          icon={UsersRound}
          tone="blue"
        />
        <StatCard
          label="Active referrers"
          value="1,940"
          detail="3,410 referred signups"
          icon={ArrowUpRight}
          tone="purple"
        />
        <StatCard
          label="Referral rewards issued"
          value="341,000 pts"
          detail="100 pts per qualified invite"
          icon={WalletCards}
          tone="green"
        />
      </div>
      <Panel className="table-panel">
        <div className="table-toolbar">
          <div className="tab-list">
            <button className="tab-active">
              All users <span>14,820</span>
            </button>
            <button>Active</button>
            <button>Suspended</button>
          </div>
          <div className="table-tools">
            <label className="table-search">
              <Search size={16} />
              <input placeholder="Search users" />
            </label>
            <button className="icon-button bordered">
              <Filter size={16} />
            </button>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Wallet balance</th>
                <th>Referrals</th>
                <th>Joined</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((row, i) => (
                <tr key={row[1]}>
                  <td>
                    <div className="person-cell">
                      <span className={`avatar avatar-${i}`}>{row[0]}</span>
                      <span>
                        <strong>{row[1]}</strong>
                        <small>{row[2]}</small>
                      </span>
                    </div>
                  </td>
                  <td>{row[3]}</td>
                  <td>{row[4]}</td>
                  <td>{row[5]}</td>
                  <td>{row[6]}</td>
                  <td>
                    <StatusBadge
                      tone={row[7] === "Active" ? "success" : "danger"}
                    >
                      {row[7]}
                    </StatusBadge>
                  </td>
                  <td>
                    <button className="table-action">
                      Manage <ChevronRight size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-footer">
          <span>Showing 4 of 14,820 users</span>
          <div>
            <button className="pagination-button" disabled>
              Previous
            </button>
            <button className="pagination-button">
              Next <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </Panel>
    </>
  );
}

function NotFoundSection({ section }: { section: string }) {
  return (
    <div className="not-found">
      <span className="empty-icon">
        <Settings2 size={24} />
      </span>
      <h1>Section not found</h1>
      <p>“{section}” is not a Digital Hub admin page.</p>
      <Link className="text-link" href="/admin">
        Back to overview <ArrowRight size={15} />
      </Link>
    </div>
  );
}
