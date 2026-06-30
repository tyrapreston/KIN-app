/**
 * Collab opportunity storage and update helpers.
 *
 * Fixes:
 * 1. compensation_type and pay stay in sync when switching paid/trade/volunteer
 * 2. Edits merge with the existing record so untouched sections are preserved
 */
(function (global) {
  const SUPABASE_URL = 'https://qhygthzvtlhhaluzmsjt.supabase.co';
  const SUPABASE_ANON_KEY =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFoeWd0aHp2dGxoaGFsdXptc2p0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU1MTEwODUsImV4cCI6MjA5MTA4NzA4NX0.4sU_3lIxkP1qgMlKD1Ju7aLoLoOgp8H46nNhttKZovM';

  const STORAGE_KEY = 'kin_collab_opportunities';
  const USER_KEY = 'kin_demo_user_id';

  const COMP_LABELS = {
    paid: 'Paid',
    trade: 'Trade',
    volunteer: 'Volunteer',
  };

  const COMP_PAY_DEFAULTS = {
    paid: '',
    trade: 'Skills Trade',
    volunteer: 'Portfolio Credit',
  };

  const SEED_OPPORTUNITIES = [
    {
      id: 'seed-1',
      user_id: 'demo-other',
      title: 'Album Cover & Merch Design',
      description:
        'Houston-based rapper releasing debut LP. Need a graphic designer for full visual identity — cover, promo, merch.',
      compensation_type: 'paid',
      location: 'Houston or Remote',
      pay: '$1,500 flat',
      deadline: 'June 30',
      skills: ['Graphic Design', 'Brand Identity', 'Merch'],
      applicants_count: 52,
      created_at: daysAgo(1),
    },
    {
      id: 'seed-2',
      user_id: 'demo-other',
      title: 'Independent Film — "Entre Mundos"',
      description:
        'Feature film by a Latina director. Seeking cinematographer, costume designer, and PA for 3-week shoot in East LA.',
      compensation_type: 'paid',
      location: 'Los Angeles',
      pay: '$800–$1,200/wk',
      deadline: 'July 10',
      skills: ['Cinematography', 'Costume Design', 'Production'],
      applicants_count: 34,
      created_at: daysAgo(2),
    },
    {
      id: 'seed-3',
      user_id: 'demo-other',
      title: 'Fashion Brand Lookbook Shoot',
      description:
        'Black-owned streetwear brand. Needs photographer, stylist, and makeup artist for 1-day lookbook in Miami.',
      compensation_type: 'paid',
      location: 'Miami, FL',
      pay: '$300–$600/role',
      deadline: 'May 18',
      skills: ['Photography', 'Styling', 'Makeup'],
      applicants_count: 41,
      created_at: daysAgo(3),
    },
    {
      id: 'seed-4',
      user_id: 'demo-other',
      title: 'Pop-up Exhibition — Collective Show',
      description:
        'Multi-discipline pop-up in Atlanta this fall. Looking for visual artists, a DJ, and an installation artist.',
      compensation_type: 'trade',
      location: 'Atlanta, GA',
      pay: 'Skills Trade',
      deadline: 'September',
      skills: ['Visual Art', 'Installation', 'DJ'],
      applicants_count: 18,
      created_at: daysAgo(4),
    },
    {
      id: 'seed-5',
      user_id: 'demo-other',
      title: 'Youth Mural Project — Community Wall',
      description:
        'Nonprofit needs mural artists for a neighborhood beautification project in South Chicago.',
      compensation_type: 'volunteer',
      location: 'Chicago, IL',
      pay: 'Portfolio Credit',
      deadline: 'August weekends',
      skills: ['Mural Art', 'Community Arts'],
      applicants_count: 9,
      created_at: daysAgo(6),
    },
  ];

  function daysAgo(n) {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d.toISOString();
  }

  function normalizeCompType(value) {
    if (value == null || value === '') return null;
    const v = String(value).toLowerCase().trim();
    if (v === 'paid' || v.includes('$')) return 'paid';
    if (v === 'trade' || v.includes('trade') || v.includes('skills')) return 'trade';
    if (v === 'volunteer' || v.includes('volunteer') || v.includes('portfolio')) return 'volunteer';
    return v;
  }

  function getCompensationType(post) {
    if (post?.compensation_type) return normalizeCompType(post.compensation_type);
    return normalizeCompType(post?.pay);
  }

  function buildCompensationFields(type, payDetails) {
    const compensation_type = normalizeCompType(type);
    let pay = (payDetails ?? '').trim();

    if (!compensation_type) {
      return { compensation_type: null, pay: pay || null };
    }

    if (!pay) {
      pay = COMP_PAY_DEFAULTS[compensation_type] || '';
    }

    if (compensation_type === 'paid' && pay && !pay.includes('$') && !/^\d/.test(pay)) {
      pay = '$' + pay;
    }

    return { compensation_type, pay: pay || null };
  }

  function mergeOpportunityUpdate(existing, changes) {
    const merged = { ...existing };

    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined) continue;
      merged[key] = value;
    }

    const compChanged =
      changes.compensation_type !== undefined || changes.pay !== undefined;

    if (compChanged) {
      const nextType =
        changes.compensation_type !== undefined
          ? changes.compensation_type
          : getCompensationType(merged);
      let nextPay =
        changes.pay !== undefined ? changes.pay : merged.pay;

      const previousType = getCompensationType(existing);
      if (
        changes.pay === undefined &&
        previousType &&
        nextType &&
        previousType !== nextType
      ) {
        nextPay = COMP_PAY_DEFAULTS[nextType] || nextPay;
      }

      Object.assign(merged, buildCompensationFields(nextType, nextPay));
    }

    return merged;
  }

  function getDemoUserId() {
    let id = localStorage.getItem(USER_KEY);
    if (!id) {
      id = 'demo-user-' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem(USER_KEY, id);
    }
    return id;
  }

  function readLocalStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function writeLocalStore(map) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  }

  function getSupabaseClient() {
    if (!global.supabase?.createClient) return null;
    return global.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }

  async function fetchSupabasePosts() {
    const client = getSupabaseClient();
    if (!client) return [];

    const { data, error } = await client
      .from('collab_posts')
      .select('*')
      .is('completed_at', null)
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Supabase fetch failed, using local data:', error.message);
      return [];
    }

    return (data || []).map(normalizeRemotePost);
  }

  function normalizeRemotePost(row) {
    const compensation_type = getCompensationType(row);
    const synced = buildCompensationFields(compensation_type, row.pay);
    return {
      ...row,
      ...synced,
      skills: row.skills || [],
      applicants_count: row.applicants_count ?? 0,
    };
  }

  async function listOpportunities() {
    const localMap = readLocalStore();
    const localPosts = Object.values(localMap);
    const remotePosts = await fetchSupabasePosts();

    const byId = new Map();
    SEED_OPPORTUNITIES.forEach((post) => byId.set(post.id, { ...post }));
    remotePosts.forEach((post) => byId.set(post.id, post));
    localPosts.forEach((post) => byId.set(post.id, post));

    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    );
  }

  async function getOpportunity(id) {
    const posts = await listOpportunities();
    return posts.find((p) => p.id === id) || null;
  }

  async function saveOpportunity(existing, changes) {
    const userId = getDemoUserId();
    const now = new Date().toISOString();
    const isEdit = Boolean(existing?.id);

    let record;
    if (isEdit) {
      record = mergeOpportunityUpdate(existing, changes);
      record.updated_at = now;
    } else {
      record = mergeOpportunityUpdate(
        {
          id: 'local-' + crypto.randomUUID(),
          user_id: userId,
          applicants_count: 0,
          created_at: now,
        },
        changes
      );
    }

    const localMap = readLocalStore();
    localMap[record.id] = record;
    writeLocalStore(localMap);

    const client = getSupabaseClient();
    if (client && isEdit && !record.id.startsWith('seed-') && !record.id.startsWith('local-')) {
      const payload = buildSupabasePayload(record);
      const { data, error } = await client
        .from('collab_posts')
        .update(payload)
        .eq('id', record.id)
        .select()
        .maybeSingle();

      if (!error && data) {
        const normalized = normalizeRemotePost(data);
        localMap[normalized.id] = normalized;
        writeLocalStore(localMap);
        return normalized;
      }
    }

    if (client && !isEdit) {
      const payload = {
        ...buildSupabasePayload(record),
        user_id: userId,
      };
      const { data, error } = await client
        .from('collab_posts')
        .insert(payload)
        .select()
        .maybeSingle();

      if (!error && data) {
        delete localMap[record.id];
        const normalized = normalizeRemotePost(data);
        localMap[normalized.id] = normalized;
        writeLocalStore(localMap);
        return normalized;
      }
    }

    return record;
  }

  function buildSupabasePayload(record) {
    const synced = buildCompensationFields(
      getCompensationType(record),
      record.pay
    );

    return {
      title: record.title,
      description: record.description,
      location: record.location,
      deadline: record.deadline,
      skills: record.skills || [],
      compensation_type: synced.compensation_type,
      pay: synced.pay,
    };
  }

  function formatDaysAgo(isoDate) {
    const diff = Date.now() - new Date(isoDate).getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days <= 0) return 'Today';
    if (days === 1) return '1 day ago';
    return `${days} days ago`;
  }

  function isOwnPost(post) {
    return post.user_id === getDemoUserId();
  }

  global.KINCollab = {
    COMP_LABELS,
    COMP_PAY_DEFAULTS,
    normalizeCompType,
    getCompensationType,
    buildCompensationFields,
    mergeOpportunityUpdate,
    listOpportunities,
    getOpportunity,
    saveOpportunity,
    formatDaysAgo,
    isOwnPost,
    getDemoUserId,
  };
})(window);
