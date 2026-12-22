// Daily Roundup — auto-generates from DB, refreshed every request
import pool from '@/lib/db.js';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

const SITE_URL = 'https://sarkarisuccess.com';

export async function generateMetadata() {
  const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  return {
    title: `Today's Sarkari Jobs — ${today} | Sarkari Success`,
    description: `All government job notifications added or updated today (${today}). Latest vacancies, last dates, and official links — updated automatically.`,
    alternates: { canonical: `${SITE_URL}/today` },
    openGraph: {
      title: `Today's Sarkari Jobs — ${today}`,
      description: `All government job notifications updated today. Fresh vacancies from Railways, Banks, SSC, UPSC and more.`,
      url: `${SITE_URL}/today`,
      siteName: 'Sarkari Success',
    },
  };
}

const STATUS_CONFIG = {
  NEW:          { label: '🟢 New',          bg: '#dcfce7', color: '#15803d', border: '#86efac' },
  OPEN:         { label: '🔵 Open',         bg: '#dbeafe', color: '#1d4ed8', border: '#93c5fd' },
  CLOSING_SOON: { label: '⚠️ Closing Soon', bg: '#fef9c3', color: '#a16207', border: '#fde68a' },
  CLOSED:       { label: '🔴 Closed',       bg: '#fee2e2', color: '#b91c1c', border: '#fca5a5' },
  RESULT_OUT:   { label: '🏆 Result Out',   bg: '#f3e8ff', color: '#7e22ce', border: '#d8b4fe' },
};

async function getTodayJobs() {
  try {
    // Jobs created today OR updated today
    const result = await pool.query(`
      SELECT slug, title, org, category, vacancies, last_date, salary, lifecycle_status, created_at, updated_at
      FROM jobs
      WHERE is_active = TRUE
        AND (
          DATE(created_at AT TIME ZONE 'Asia/Kolkata') = CURRENT_DATE AT TIME ZONE 'Asia/Kolkata'
          OR DATE(updated_at AT TIME ZONE 'Asia/Kolkata') = CURRENT_DATE AT TIME ZONE 'Asia/Kolkata'
        )
      ORDER BY created_at DESC
      LIMIT 100
    `);
    return result.rows;
  } catch (err) {
    console.error('Today jobs fetch error:', err);
    return [];
  }
}

async function getRecentJobs() {
  // Fallback: last 7 days if no jobs today
  try {
    const result = await pool.query(`
      SELECT slug, title, org, category, vacancies, last_date, salary, lifecycle_status, created_at, updated_at
      FROM jobs
      WHERE is_active = TRUE
        AND created_at >= NOW() - INTERVAL '7 days'
      ORDER BY created_at DESC
      LIMIT 30
    `);
    return result.rows;
  } catch {
    return [];
  }
}

export default async function TodayPage() {
  const todayJobs = await getTodayJobs();
  const isToday = todayJobs.length > 0;
  const jobs = isToday ? todayJobs : await getRecentJobs();

  const todayStr = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const newJobs = jobs.filter(j => j.lifecycle_status === 'NEW');
  const openJobs = jobs.filter(j => j.lifecycle_status === 'OPEN');
  const closingSoon = jobs.filter(j => j.lifecycle_status === 'CLOSING_SOON');
  const otherJobs = jobs.filter(j => !['NEW','OPEN','CLOSING_SOON'].includes(j.lifecycle_status));

  // JSON-LD for this page
  const roundupSchema = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    "headline": `Today's Sarkari Jobs — ${todayStr}`,
    "description": `${jobs.length} government job notifications updated today on Sarkari Success.`,
    "datePublished": new Date().toISOString().split('T')[0],
    "dateModified": new Date().toISOString(),
    "publisher": {
      "@type": "Organization",
      "name": "Sarkari Success",
      "url": "https://sarkarisuccess.com"
    },
    "url": `${SITE_URL}/today`
  };

  return (
    <main style={{ minHeight: '100vh', backgroundColor: '#f4f6f9', fontFamily: 'Arial, sans-serif' }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(roundupSchema) }}
      />

      {/* Header */}
      <div style={{ backgroundColor: '#1e3a8a', padding: '16px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <a href="/" style={{ color: 'white', fontSize: '20px', fontWeight: 'bold', textDecoration: 'none' }}>
          Sarkari <span style={{ color: '#fca5a5' }}>Success</span>
        </a>
        <a href="/" style={{ color: 'white', fontSize: '13px', textDecoration: 'none' }}>← Back to Home</a>
      </div>

      <div style={{ maxWidth: '900px', margin: '30px auto', padding: '0 20px' }}>

        {/* Page heading */}
        <div style={{ marginBottom: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 style={{ color: '#1e3a8a', fontSize: '26px', margin: 0 }}>
              {isToday ? "📋 Today's Sarkari Jobs" : "📋 Latest Sarkari Jobs"}
            </h1>
            <span style={{ backgroundColor: '#dbeafe', color: '#1e40af', borderRadius: '20px', padding: '4px 14px', fontSize: '13px', fontWeight: '700' }}>
              {jobs.length} notifications
            </span>
          </div>
          <p style={{ color: '#6b7280', margin: '6px 0 0', fontSize: '14px' }}>
            {isToday
              ? `Updated for ${todayStr} · Auto-refreshes from official notifications`
              : `Showing last 7 days · Last updated ${todayStr}`}
          </p>
        </div>

        {jobs.length === 0 ? (
          <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '60px', textAlign: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.06)' }}>
            <div style={{ fontSize: '48px', marginBottom: '12px' }}>📭</div>
            <h3 style={{ color: '#1e3a8a', margin: '0 0 8px' }}>No new jobs today yet</h3>
            <p style={{ color: '#6b7280', margin: '0 0 20px', fontSize: '14px' }}>Check back later — we update throughout the day as notifications are released.</p>
            <a href="/" style={{ backgroundColor: '#1e3a8a', color: 'white', padding: '10px 24px', borderRadius: '8px', textDecoration: 'none', fontWeight: 'bold', fontSize: '14px' }}>
              Browse All Jobs →
            </a>
          </div>
        ) : (
          <>
            {/* Stats row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginBottom: '28px' }}>
              {[
                { label: 'New Today', value: newJobs.length, color: '#15803d', bg: '#f0fdf4' },
                { label: 'Open', value: openJobs.length, color: '#1d4ed8', bg: '#eff6ff' },
                { label: 'Closing Soon', value: closingSoon.length, color: '#a16207', bg: '#fefce8' },
                { label: 'Total', value: jobs.length, color: '#1e3a8a', bg: '#f8faff' },
              ].map((s, i) => (
                <div key={i} style={{ backgroundColor: s.bg, borderRadius: '10px', padding: '16px', textAlign: 'center' }}>
                  <div style={{ fontSize: '24px', fontWeight: '800', color: s.color }}>{s.value}</div>
                  <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '2px' }}>{s.label}</div>
                </div>
              ))}
            </div>

            {/* New jobs section */}
            {newJobs.length > 0 && (
              <JobSection title="🟢 New Notifications" jobs={newJobs} />
            )}

            {/* Closing soon */}
            {closingSoon.length > 0 && (
              <JobSection title="⚠️ Closing Soon — Apply Now" jobs={closingSoon} urgent />
            )}

            {/* Open jobs */}
            {openJobs.length > 0 && (
              <JobSection title="🔵 Open for Applications" jobs={openJobs} />
            )}

            {/* Other */}
            {otherJobs.length > 0 && (
              <JobSection title="📂 Other Updates" jobs={otherJobs} />
            )}
          </>
        )}

        {/* CTA */}
        <div style={{ marginTop: '32px', backgroundColor: '#1e3a8a', borderRadius: '12px', padding: '28px', textAlign: 'center', color: 'white' }}>
          <h3 style={{ margin: '0 0 8px', fontSize: '18px' }}>🔔 Get Instant Alerts</h3>
          <p style={{ margin: '0 0 16px', opacity: 0.85, fontSize: '14px' }}>Never miss a notification — subscribe for free and get updates the moment they go live.</p>
          <a href="/#subscribe" style={{ backgroundColor: 'white', color: '#1e3a8a', padding: '10px 28px', borderRadius: '8px', textDecoration: 'none', fontWeight: 'bold', fontSize: '14px', display: 'inline-block' }}>
            Subscribe Free →
          </a>
        </div>
      </div>

      <footer style={{ backgroundColor: '#1e3a8a', color: 'white', textAlign: 'center', padding: '16px', fontSize: '13px', marginTop: '40px' }}>
        © 2026 Sarkari Success. All rights reserved. | sarkarisuccess.com
      </footer>
    </main>
  );
}

function JobSection({ title, jobs, urgent = false }) {
  return (
    <div style={{ marginBottom: '28px' }}>
      <h2 style={{ color: urgent ? '#92400e' : '#1e3a8a', fontSize: '16px', fontWeight: '800', margin: '0 0 12px' }}>
        {title} ({jobs.length})
      </h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {jobs.map(job => <JobCard key={job.slug} job={job} />)}
      </div>
    </div>
  );
}

function JobCard({ job }) {
  const s = STATUS_CONFIG[job.lifecycle_status || 'OPEN'] || STATUS_CONFIG.OPEN;
  const addedTime = new Date(job.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const isNew = job.lifecycle_status === 'NEW';

  return (
    <div style={{
      backgroundColor: 'white',
      borderRadius: '10px',
      padding: '16px 20px',
      boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: '12px',
      flexWrap: 'wrap',
      borderLeft: isNew ? '4px solid #22c55e' : '4px solid transparent',
    }}>
      <div style={{ flex: 1, minWidth: '220px' }}>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '5px', flexWrap: 'wrap' }}>
          <a href={`/jobs/${job.slug}`} style={{ color: '#1e3a8a', fontWeight: '700', fontSize: '15px', textDecoration: 'none' }}>
            {job.title}
          </a>
          <span style={{ backgroundColor: s.bg, color: s.color, border: `1px solid ${s.border}`, padding: '2px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: '700' }}>
            {s.label}
          </span>
        </div>
        <p style={{ margin: '0 0 6px', color: '#6b7280', fontSize: '13px' }}>{job.org} · {job.category}</p>
        <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
          {job.vacancies && <span style={{ fontSize: '12px', color: '#374151' }}>👥 {job.vacancies} posts</span>}
          {job.last_date && (
            <span style={{ fontSize: '12px', color: job.lifecycle_status === 'CLOSING_SOON' ? '#b45309' : '#374151', fontWeight: job.lifecycle_status === 'CLOSING_SOON' ? '700' : '400' }}>
              📅 Last date: {job.last_date}
            </span>
          )}
          {job.salary && <span style={{ fontSize: '12px', color: '#374151' }}>💰 {job.salary}</span>}
          <span style={{ fontSize: '11px', color: '#9ca3af' }}>Added {addedTime}</span>
        </div>
      </div>
      <a
        href={`/jobs/${job.slug}`}
        style={{ backgroundColor: '#1e3a8a', color: 'white', padding: '8px 18px', borderRadius: '6px', textDecoration: 'none', fontSize: '12px', fontWeight: 'bold', flexShrink: 0, whiteSpace: 'nowrap' }}
      >
        View Details →
      </a>
    </div>
  );
}
