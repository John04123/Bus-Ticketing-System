import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, setToken, RecordData } from './api';
import './style.css';

const money = (value: any) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(
    Number(value),
  );
const date = (value: string) =>
  new Date(value).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
const ids: Record<string, string> = {
  users: 'userId',
  buses: 'busId',
  routes: 'routeId',
  trips: 'tripId',
  bookings: 'bookingId',
};
const fields: Record<string, string[]> = {
  users: ['fullName', 'email'],
  buses: ['busNumber', 'busType', 'capacity'],
  routes: ['origin', 'destination', 'distanceKm'],
  trips: ['busId', 'routeId', 'departureDatetime', 'arrivalDatetime', 'fare'],
  bookings: ['seatNumber'],
};
const label = (s: string) =>
  s.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
function App() {
  const [user, setUser] = useState<RecordData | null>(null);
  const [page, setPage] = useState('trips');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [rows, setRows] = useState<RecordData[]>([]);
  const [total, setTotal] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [filters, setFilters] = useState<RecordData>({});
  const [trip, setTrip] = useState<RecordData | null>(null);
  const [seats, setSeats] = useState<RecordData[]>([]);
  const [seat, setSeat] = useState('');
  const [ticket, setTicket] = useState<RecordData | null>(null);
  const [editing, setEditing] = useState<RecordData | null>(null);
  const [totals, setTotals] = useState<RecordData>({});
  const [revision, setRevision] = useState(0);
  const [lookups, setLookups] = useState<Record<string, RecordData[]>>({});
  const admin = user?.role === 'administrator';
  const navigate = (next: string) => {
    setPage(next);
    setPageNumber(1);
    setFilters({});
    setTrip(null);
    setTicket(null);
    setEditing(null);
    setError('');
    setNotice('');
  };
  async function action(work: () => Promise<void>) {
    setLoading(true);
    setError('');
    setNotice('');
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    const expire = () => {
      setUser(null);
      setTrip(null);
      setTicket(null);
      setRows([]);
      setEditing(null);
      setPage('login');
      setError('Your session expired. Please log in again.');
    };
    window.addEventListener('session-expired', expire);
    if (sessionStorage.getItem('bus-token')) {
      api('auth/me')
        .then(setUser)
        .catch(() => {})
        .finally(() => setReady(true));
    }
    else {
      setReady(true);
    }
    return () => window.removeEventListener('session-expired', expire);
  }, []);
  useEffect(() => {
    if (!ready) {
      return;
    }
    let active = true;
    setRows([]);
    setError('');
    setLoading(true);
    const load = async () => {
      if (page === 'dashboard') {
        const values = await Promise.all(
          Object.keys(ids).map(async (k) => [k, (await api(`${k}?limit=1`)).total]),
        );
        if (active) {
          setTotals(Object.fromEntries(values));
        }
      } else if (
        [
          'trips',
          'my-bookings',
          'users',
          'buses',
          'routes',
          'admin-trips',
          'bookings',
        ].includes(page)
      ) {
        const resource =
          page === 'my-bookings' ? 'bookings' : page === 'admin-trips' ? 'trips' : page;
        const q = new URLSearchParams({
          page: String(pageNumber),
          limit: '10',
          ...(page === 'my-bookings' ? { mine: 'true' } : {}),
          ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '')),
        });
        const result = await api(`${resource}?${q}`);
        if (active) {
          setRows(result.data);
          setTotal(result.total);
        }
      }
    };
    load()
      .catch((e) => {
        if (active) {
          setError(e.message);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [page, pageNumber, filters, revision, ready]);
  async function selectTrip(id: number) {
    await action(async () => {
      const [t, s] = await Promise.all([api(`trips/${id}`), api(`trips/${id}/seats`)]);
      setTrip(t);
      setSeats(s.seats);
      setSeat('');
      setTicket(null);
    });
  }
  async function showTicket(id: number) {
    await action(async () => {
      setTicket(await api(`bookings/${id}`));
      setTrip(null);
    });
  }
  async function cancel(id: number) {
    if (!confirm('Cancel this booking and release its seat?')) {
      return;
    }
    await action(async () => {
      await api(`bookings/${id}`, 'PATCH', { bookingStatus: 'cancelled' });
      if (ticket?.bookingId === id) {
        setTicket(await api(`bookings/${id}`));
      }
      setRevision((r) => r + 1);
      setNotice('Booking cancelled. The seat is available again.');
    });
  }
  const resource = page === 'admin-trips' ? 'trips' : page;
  async function startEdit(row: RecordData) {
    await action(async () => {
      if (resource === 'trips') {
        const all = async (k: string) => {
          let result: RecordData[] = [];
          for (let p = 1; ; p++) {
            const batch = await api(`${k}?limit=100&page=${p}`);
            result.push(...batch.data);
            if (result.length >= batch.total) {
              return result;
            }
          }
        };
        setLookups({ buses: await all('buses'), routes: await all('routes') });
      }
      setEditing(row);
    });
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    await action(async () => {
      const body: RecordData = { ...form };
      for (const key of ['capacity', 'distanceKm', 'busId', 'routeId', 'fare']) {
        if (key in body) {
          body[key] = Number(body[key]);
        }
      }
      for (const key of ['departureDatetime', 'arrivalDatetime']) {
        if (key in body) {
          body[key] = new Date(body[key]).toISOString();
        }
      }
      const id = editing?.[ids[resource]];
      await api(resource + (id ? `/${id}` : ''), id ? 'PATCH' : 'POST', body);
      setEditing(null);
      setRevision((r) => r + 1);
      setNotice('Changes saved.');
    });
  }
  async function remove(row: RecordData) {
    if (
      !confirm(
        'Permanently delete this record? Records with dependencies cannot be deleted.',
      )
    ) {
      return;
    }
    await action(async () => {
      await api(`${resource}/${row[ids[resource]]}`, 'DELETE');
      setRevision((r) => r + 1);
      setNotice('Record deleted.');
    });
  }
  function input(key: string, value: any = '') {
    let type = ['capacity', 'distanceKm', 'busId', 'routeId', 'fare'].includes(key)
      ? 'number'
      : key.includes('Datetime')
        ? 'datetime-local'
        : key === 'email'
          ? 'email'
          : 'text';
    if (type === 'datetime-local' && value) {
      const d = new Date(value);
      value = new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }
    return (
      <label key={key}>
        {label(key)}
        {resource === 'trips' && ['busId', 'routeId'].includes(key) ? (
          <select name={key} defaultValue={value} required>
            <option value="">Select {key === 'busId' ? 'bus' : 'route'}</option>
            {(lookups[key === 'busId' ? 'buses' : 'routes'] || []).map((r) => (
              <option key={r[key]} value={r[key]}>
                {key === 'busId'
                  ? `${r.busNumber} (${r.capacity} seats)`
                  : `${r.origin} → ${r.destination}`}
              </option>
            ))}
          </select>
        ) : (
          <input
            name={key}
            type={type}
            defaultValue={value}
            required
            step={['distanceKm', 'fare'].includes(key) ? '0.01' : undefined}
            min={key === 'fare' ? 0 : type === 'number' ? 1 : undefined}
            maxLength={key === 'busNumber' ? 20 : 100}
          />
        )}
      </label>
    );
  }
  if (!ready) {
    return <main>Restoring your session…</main>;
  }
  return (
    <>
      <header className="site-header">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate('trips');
          }}
        >
          PoruExpress
        </a>
        <nav aria-label="Main navigation">
          <button
            onClick={() => navigate('trips')}
            className={page === 'trips' ? 'selected' : ''}
          >
            Find a trip
          </button>
          {user ? (
            <>
              <button onClick={() => navigate('my-bookings')}>My bookings</button>
              <button onClick={() => navigate('profile')}>My profile</button>
              {admin && (
                <button onClick={() => navigate('dashboard')}>Administration</button>
              )}
              <button
                onClick={() => {
                  setToken('');
                  setUser(null);
                  setRows([]);
                  navigate('trips');
                }}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <button onClick={() => navigate('login')}>Log in</button>
              <button className="primary" onClick={() => navigate('register')}>
                Create account
              </button>
            </>
          )}
        </nav>
      </header>
      <main>
        {admin && (
          <aside className="admin-nav" aria-label="Administration">
            {['dashboard', 'users', 'buses', 'routes', 'admin-trips', 'bookings'].map(
              (p) => (
                <button
                  key={p}
                  className={page === p ? 'selected' : ''}
                  onClick={() => navigate(p)}
                >
                  {label(p.replace('admin-', ''))}
                </button>
              ),
            )}
          </aside>
        )}
        {error && (
          <div className="alert error" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="alert success" role="status">
            {notice}
          </div>
        )}
        {loading && (
          <div className="loading" role="status">
            Loading…
          </div>
        )}
        {['login', 'register'].includes(page) && (
          <section className="auth panel">
            <h1>{page === 'login' ? 'Log in' : 'Create an account'}</h1>
            <p className="muted">
              {page === 'login'
                ? 'Log in to book your seat and manage your journeys.'
                : 'Create your passenger account in a few simple steps.'}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const body = Object.fromEntries(new FormData(e.currentTarget));
                action(async () => {
                  if (page === 'register') {
                    await api('users', 'POST', body);
                  }
                  const result = await api('auth/login', 'POST', {
                    email: body.email,
                    password: body.password,
                  });
                  setToken(result.accessToken);
                  setUser(result.user);
                  navigate('trips');
                });
              }}
            >
              {page === 'register' && (
                <label>
                  Full name
                  <input
                    name="fullName"
                    required
                    minLength={2}
                    maxLength={100}
                    autoComplete="name"
                  />
                </label>
              )}
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={100}
                  autoComplete="email"
                />
              </label>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  required
                  minLength={page === 'register' ? 10 : 1}
                  maxLength={72}
                  autoComplete={page === 'register' ? 'new-password' : 'current-password'}
                />
              </label>
              <button className="primary" disabled={loading}>
                {page === 'login' ? 'Log in' : 'Create account'}
              </button>
            </form>
          </section>
        )}
        {page === 'profile' && user && (
          <section className="panel auth">
            <h1>My profile</h1>
            <p className="muted">Account type: {user.role}</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const body: RecordData = Object.fromEntries(
                  new FormData(e.currentTarget),
                );
                if (!body.password) {
                  delete body.password;
                }
                action(async () => {
                  setUser(await api(`users/${user.userId}`, 'PATCH', body));
                  setNotice('Profile updated.');
                });
              }}
            >
              {input('fullName', user.fullName)}
              {input('email', user.email)}
              <label>
                New password (optional)
                <input
                  type="password"
                  name="password"
                  minLength={10}
                  maxLength={72}
                  autoComplete="new-password"
                />
              </label>
              <button className="primary" disabled={loading}>
                Save profile
              </button>
            </form>
          </section>
        )}
        {page === 'trips' && !trip && !ticket && (
          <>
            <section className="page-heading">
              <h1>Bus trips</h1>
              <p>Find a trip and book your seat.</p>
            </section>
            <section className="panel">
              <form
                className="filters"
                onSubmit={(e) => {
                  e.preventDefault();
                  setFilters(Object.fromEntries(new FormData(e.currentTarget)));
                  setPageNumber(1);
                }}
              >
                <label>
                  Route ID
                  <input name="routeId" type="number" min="1" placeholder="All routes" />
                </label>
                <label>
                  Departure date (UTC)
                  <input name="departureDate" type="date" />
                </label>
                <button className="primary" disabled={loading}>
                  Search trips
                </button>
              </form>
              <p className="hint">
                Route IDs are shown on each trip. Times below use your device’s local
                timezone.
              </p>
            </section>
            <div className="section-heading">
              <h2>Available trips</h2>
              <span>{total} scheduled trips</span>
            </div>
            <div className="trip-list">
              {rows.map((t) => (
                <article className="trip-card" key={t.tripId}>
                  <div>
                    <span className="badge">{t.bus.busType}</span>
                    <h3>
                      {t.route.origin} <span className="arrow">→</span>{' '}
                      {t.route.destination}
                    </h3>
                    <p>{date(t.departureDatetime)}</p>
                    <p className="muted">
                      Arrives {date(t.arrivalDatetime)} · Route {t.routeId} ·{' '}
                      {t.bus.busNumber}
                    </p>
                  </div>
                  <div className="trip-price">
                    <small>Fare per passenger</small>
                    <strong>{money(t.fare)}</strong>
                    <button
                      className="primary"
                      disabled={loading || new Date(t.departureDatetime) <= new Date()}
                      onClick={() => selectTrip(t.tripId)}
                    >
                      {new Date(t.departureDatetime) <= new Date()
                        ? 'Departed'
                        : 'Choose a seat'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
        {trip && page === 'trips' && (
          <section className="panel">
            <button onClick={() => setTrip(null)}>Back to trips</button>
            <h1>
              {trip.route.origin} → {trip.route.destination}
            </h1>
            <p>
              {date(trip.departureDatetime)} – {date(trip.arrivalDatetime)}
            </p>
            <p>
              {trip.bus.busNumber} · {trip.bus.busType} · {money(trip.fare)} per seat
            </p>
            <div className="booking-layout">
              <div>
                <div className="seat-key">
                  Available · <span>Gray = reserved</span> · Blue = selected
                </div>
                <div className="seat-grid">
                  {seats.map((s) => (
                    <button
                      key={s.seatNumber}
                      disabled={!s.available || loading}
                      className={seat === s.seatNumber ? 'seat active' : 'seat'}
                      aria-pressed={seat === s.seatNumber}
                      onClick={() => setSeat(s.seatNumber)}
                    >
                      {s.seatNumber}
                    </button>
                  ))}
                </div>
              </div>
              <form
                className="booking-summary"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!user) {
                    navigate('login');
                    return;
                  }
                  action(async () => {
                    const b = await api('bookings', 'POST', {
                      tripId: trip.tripId,
                      seatNumber: seat,
                    });
                    setTicket(await api(`bookings/${b.bookingId}`));
                    setTrip(null);
                    setNotice('Your seat is confirmed.');
                  }).then(() => {
                    api(`trips/${trip.tripId}/seats`)
                      .then((s) => setSeats(s.seats))
                      .catch(() => {});
                  });
                }}
              >
                <h2>Booking summary</h2>
                <p>Passenger: {user?.fullName || 'Log in to continue'}</p>
                <p>
                  Seat: <strong>{seat || 'Choose a seat'}</strong>
                </p>
                <p>
                  Total: <strong>{money(trip.fare)}</strong>
                </p>
                <p className="muted">Reservation only. No online payment is collected.</p>
                <button className="primary" disabled={loading || (!seat && !!user)}>
                  {user ? 'Confirm booking' : 'Log in to book'}
                </button>
              </form>
            </div>
          </section>
        )}
        {ticket && (
          <section className="panel ticket">
            <h1>
              {ticket.trip.route.origin} → {ticket.trip.route.destination}
            </h1>
            <p className="badge">{ticket.bookingStatus}</p>
            <div className="ticket-grid">
              <div>
                <small>Booking reference</small>
                <h2>PE-{String(ticket.bookingId).padStart(6, '0')}</h2>
              </div>
              <div>
                <small>Seat</small>
                <h2>{ticket.seatNumber}</h2>
              </div>
              <div>
                <small>Departure</small>
                <p>{date(ticket.trip.departureDatetime)}</p>
              </div>
              <div>
                <small>Arrival</small>
                <p>{date(ticket.trip.arrivalDatetime)}</p>
              </div>
              <div>
                <small>Bus / fare</small>
                <p>
                  {ticket.trip.bus.busNumber} / {money(ticket.trip.fare)}
                </p>
              </div>
              <div>
                <small>Account / booked on</small>
                <p>
                  #{ticket.userId} / {date(ticket.bookingDate)}
                </p>
              </div>
            </div>
            <p className="muted">
              This confirms a reservation; it is not a payment receipt.
            </p>
            {ticket.bookingStatus === 'confirmed' &&
              new Date(ticket.trip.departureDatetime) > new Date() && (
                <form
                  className="no-print"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const seatNumber = String(
                      new FormData(e.currentTarget).get('seatNumber'),
                    );
                    action(async () => {
                      await api('bookings/' + ticket.bookingId, 'PATCH', { seatNumber });
                      setTicket(await api('bookings/' + ticket.bookingId));
                      setRevision((r) => r + 1);
                      setNotice('Seat updated.');
                    });
                  }}
                >
                  <label>
                    Change seat (A1 through A{ticket.trip.bus.capacity})
                    <input
                      name="seatNumber"
                      pattern="A[1-9][0-9]{0,2}"
                      defaultValue={ticket.seatNumber}
                      required
                    />
                  </label>
                  <button disabled={loading}>Update seat</button>
                </form>
              )}
            <div className="actions no-print">
              <button className="primary" onClick={() => window.print()}>
                Print confirmation
              </button>
              {ticket.bookingStatus === 'confirmed' && (
                <button disabled={loading} onClick={() => cancel(ticket.bookingId)}>
                  Cancel booking
                </button>
              )}
              <button onClick={() => setTicket(null)}>Close</button>
            </div>
          </section>
        )}
        {page === 'my-bookings' && !ticket && (
          <section>
            <h1>My bookings</h1>
            {rows
              .filter((r) => r.userId === user?.userId)
              .map((b) => (
                <article className="trip-card" key={b.bookingId}>
                  <div>
                    <span className="badge">{b.bookingStatus}</span>
                    <h3>
                      {b.trip.route.origin} → {b.trip.route.destination}
                    </h3>
                    <p>
                      {date(b.trip.departureDatetime)} · Seat {b.seatNumber}
                    </p>
                  </div>
                  <button onClick={() => showTicket(b.bookingId)}>View booking</button>
                </article>
              ))}
          </section>
        )}
        {page === 'dashboard' && admin && (
          <section>
            <h1>Administrator dashboard</h1>
            <p className="muted">
              Current totals from the database, including cancelled bookings and past
              trips.
            </p>
            <div className="stats">
              {Object.entries(totals).map(([k, v]) => (
                <button
                  className="panel"
                  key={k}
                  onClick={() => navigate(k === 'trips' ? 'admin-trips' : k)}
                >
                  <span>{label(k)}</span>
                  <strong>{v}</strong>
                </button>
              ))}
            </div>
          </section>
        )}
        {admin &&
          ['users', 'buses', 'routes', 'admin-trips', 'bookings'].includes(page) &&
          !ticket && (
            <section>
              <div className="section-heading">
                <div>
                  <h1>{label(resource)}</h1>
                </div>
                {['buses', 'routes', 'trips'].includes(resource) && (
                  <button className="primary" onClick={() => startEdit({})}>
                    + Add {resource.slice(0, -1)}
                  </button>
                )}
              </div>
              <form
                className="filters panel"
                onSubmit={(e) => {
                  e.preventDefault();
                  setFilters(Object.fromEntries(new FormData(e.currentTarget)));
                  setPageNumber(1);
                }}
              >
                {(resource === 'buses'
                  ? ['busType']
                  : resource === 'routes'
                    ? ['origin', 'destination']
                    : resource === 'trips'
                      ? ['routeId', 'departureDate']
                      : resource === 'bookings'
                        ? ['tripId', 'bookingStatus']
                        : []
                ).map((k) => (
                  <label key={k}>
                    {label(k)}
                    {k === 'bookingStatus' ? (
                      <select name={k}>
                        <option value="">All</option>
                        <option>confirmed</option>
                        <option>cancelled</option>
                      </select>
                    ) : (
                      <input
                        name={k}
                        type={
                          k === 'departureDate'
                            ? 'date'
                            : k.endsWith('Id')
                              ? 'number'
                              : 'text'
                        }
                      />
                    )}
                  </label>
                ))}
                <button disabled={loading}>Apply filters / refresh</button>
              </form>
              {editing && (
                <form className="panel editor" onSubmit={save}>
                  <h2>
                    {editing[ids[resource]] ? 'Edit' : 'Add'} {resource.slice(0, -1)}
                  </h2>
                  {fields[resource].map((k) => input(k, editing[k]))}
                  <div className="actions">
                    <button className="primary" disabled={loading}>
                      Save
                    </button>
                    <button type="button" onClick={() => setEditing(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ID</th>
                      {fields[resource].map((k) => (
                        <th key={k}>{label(k)}</th>
                      ))}
                      {resource === 'bookings' && (
                        <>
                          <th>User / trip</th>
                          <th>Status</th>
                        </>
                      )}
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row[ids[resource]]}>
                        <td>{row[ids[resource]]}</td>
                        {fields[resource].map((k) => (
                          <td key={k}>
                            {k.includes('Datetime') ? date(row[k]) : row[k]}
                          </td>
                        ))}
                        {resource === 'bookings' && (
                          <>
                            <td>
                              {row.userId} / {row.tripId}
                            </td>
                            <td>{row.bookingStatus}</td>
                          </>
                        )}
                        <td>
                          <div className="actions">
                            <button disabled={loading} onClick={() => startEdit(row)}>
                              Edit
                            </button>
                            {resource === 'bookings' && (
                              <>
                                <button onClick={() => showTicket(row.bookingId)}>
                                  Details
                                </button>
                                {row.bookingStatus === 'confirmed' && (
                                  <button
                                    disabled={loading}
                                    onClick={() => cancel(row.bookingId)}
                                  >
                                    Cancel
                                  </button>
                                )}
                              </>
                            )}
                            {resource !== 'users' && (
                              <button
                                disabled={loading}
                                className="danger"
                                onClick={() => remove(row)}
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        {[
          'trips',
          'my-bookings',
          'users',
          'buses',
          'routes',
          'admin-trips',
          'bookings',
        ].includes(page) &&
          !trip &&
          !ticket && (
            <>
              {!loading && rows.length === 0 && (
                <p className="empty">
                  No records found. Try another filter or add a record.
                </p>
              )}
              <div className="pagination">
                <button
                  disabled={loading || pageNumber === 1}
                  onClick={() => setPageNumber((n) => n - 1)}
                >
                  Previous
                </button>
                <span>
                  Page {pageNumber} of {Math.max(1, Math.ceil(total / 10))}
                </span>
                <button
                  disabled={loading || pageNumber * 10 >= total}
                  onClick={() => setPageNumber((n) => n + 1)}
                >
                  Next
                </button>
              </div>
            </>
          )}
      </main>
      <footer>
        {' '}
        PoruExpress <span>Bus Ticketing System</span>
      </footer>
    </>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
