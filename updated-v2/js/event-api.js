/**
 * Event storage helpers (local prototype).
 */
(function (global) {
  const STORAGE_KEY = 'kin_events';
  const USER_KEY = 'kin_demo_user_id';

  const EVENT_TYPES = [
    'Networking',
    'Workshop',
    'Exhibition',
    'Market',
    'Panel',
    'Showcase',
    'Performance',
  ];

  function getUserId() {
    let id = localStorage.getItem(USER_KEY);
    if (!id) {
      id = 'demo-user-' + Math.random().toString(36).slice(2, 9);
      localStorage.setItem(USER_KEY, id);
    }
    return id;
  }

  function readAll() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function writeAll(events) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  }

  function parseRsvpLimit(value) {
    if (value == null || value === '') return null;
    const n = parseInt(String(value), 10);
    if (!Number.isFinite(n) || n < 1) return null;
    return n;
  }

  function saveEvent(existing, changes) {
    const events = readAll();
    const now = new Date().toISOString();

    if (existing?.id) {
      const idx = events.findIndex((e) => e.id === existing.id);
      if (idx === -1) throw new Error('Event not found.');
      const merged = { ...events[idx], ...changes, updated_at: now };
      merged.rsvp_limit = parseRsvpLimit(merged.rsvp_limit);
      events[idx] = merged;
      writeAll(events);
      return merged;
    }

    const record = {
      id: 'evt-' + Date.now().toString(36),
      user_id: getUserId(),
      rsvp_count: 0,
      created_at: now,
      ...changes,
    };
    record.rsvp_limit = parseRsvpLimit(record.rsvp_limit);
    events.unshift(record);
    writeAll(events);
    return record;
  }

  function getEvent(id) {
    return readAll().find((e) => e.id === id) || null;
  }

  function isOwnEvent(event) {
    return event?.user_id === getUserId();
  }

  global.KINEvents = {
    EVENT_TYPES,
    parseRsvpLimit,
    saveEvent,
    getEvent,
    isOwnEvent,
    readAll,
  };
})(window);
