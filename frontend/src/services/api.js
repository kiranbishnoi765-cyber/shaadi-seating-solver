/**
 * Single API layer for Shaadi Seating Solver.
 * Flip USE_MOCK_API to false and set VITE_API_BASE_URL to connect to AWS API Gateway.
 */
export const USE_MOCK_API = true;
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

const WHEELCHAIR_TABLES = new Set([1, 2, 5, 6, 9, 13, 17, 18, 21, 25, 29, 35, 39, 43]);
const SURNAMES = [
  'Agarwal', 'Malhotra', 'Khanna', 'Mehra', 'Sethi', 'Chopra', 'Bansal',
  'Mittal', 'Goel', 'Singhal', 'Jindal', 'Tandon', 'Ahuja', 'Bhatnagar',
  'Chawla', 'Dhawan', 'Gill', 'Iyer', 'Joshi', 'Kulkarni', 'Luthra',
  'Mahajan', 'Nanda', 'Oberoi', 'Puri', 'Rastogi', 'Sahni', 'Talwar',
];

function zoneForTable(id) {
  if (id <= 16) return 'WARM';
  if (id <= 34) return 'STAGE';
  return 'ENTRANCE';
}

function buildMockHall() {
  const tables = Array.from({ length: 50 }, (_, idx) => {
    const id = idx + 1;
    return {
      table_id: id,
      name: `Table ${id}`,
      zone: zoneForTable(id),
      capacity: 8,
      wheelchair_accessible: WHEELCHAIR_TABLES.has(id),
      assigned_groups: [],
      occupied_seats: 0,
    };
  });

  let gid = 1;
  const nextId = () => `G${String(gid++).padStart(3, '0')}`;
  const place = (tableIdx, name, size, elderly = 0, wc = 0, apart = []) => {
    const grp = {
      group_id: nextId(),
      name,
      size,
      elderly_count: elderly,
      wheelchair_count: wc,
      keep_apart_from: apart,
    };
    tables[tableIdx].assigned_groups.push(grp);
    tables[tableIdx].occupied_seats += size;
    return grp.group_id;
  };

  // Warm Zone (Tables 1-16 = 128 seats): 12 WC + 37 Elderly + flexible warm fillers
  for (let t = 0; t < 3; t++) {
    place(t, `Dadi-Nani ${SURNAMES[t * 2]}`, 4, 2, 2);
    place(t, `Dadi-Nani ${SURNAMES[t * 2 + 1]}`, 4, 2, 2);
  }
  for (let t = 3; t < 9; t++) {
    place(t, `Buaji ${SURNAMES[(t + 4) % SURNAMES.length]}`, 4, 2, 0);
    place(t, `Mausaji ${SURNAMES[(t + 11) % SURNAMES.length]}`, 4, 2, 0);
  }
  place(9, 'Nana-Nani Oberoi', 4, 1, 0);
  place(9, 'Rastogi Friends', 4, 0, 0);
  for (let t = 10; t < 16; t++) {
    place(t, `${SURNAMES[(t + 2) % SURNAMES.length]} Cousins`, 4, 0, 0);
    place(t, `${SURNAMES[(t + 9) % SURNAMES.length]} Family`, 4, 0, 0);
  }

  // Stage Zone (Tables 17-34 = 144 seats) with 3 Keep-Apart pairs separated
  place(16, 'Sharma Uncle Family', 4, 0, 0, ['G046']);
  place(16, 'Khanna Parivar', 4, 0, 0);
  place(22, 'Verma Uncle Family', 4, 0, 0, ['G044']);
  place(22, 'Malhotra Household', 4, 0, 0);
  place(17, 'Bhatia Aunty Group', 4, 0, 0, ['G050']);
  place(17, 'Sethi Clan', 4, 0, 0);
  place(24, 'Kapoor Cousin Crew', 4, 0, 0, ['G048']);
  place(24, 'Chopra Friends', 4, 0, 0);
  place(18, 'Chacha Ji Household', 4, 0, 0, ['G054']);
  place(18, 'Bansal Family', 4, 0, 0);
  place(26, 'Tau Ji Household', 4, 0, 0, ['G052']);
  place(26, 'Mittal Parivar', 4, 0, 0);

  for (let t = 19; t < 34; t++) {
    if ([22, 24, 26].includes(t)) continue;
    place(t, `${SURNAMES[t % SURNAMES.length]} Family`, 5, 0, 0);
    place(t, `${SURNAMES[(t + 5) % SURNAMES.length]} Crew`, 3, 0, 0);
  }

  // Entrance Zone (Tables 35-50 = 128 seats), leaving 6 open seats on Tables 49 & 50
  for (let t = 34; t < 48; t++) {
    place(t, `${SURNAMES[t % SURNAMES.length]} Household`, 4, 0, 0);
    place(t, `${SURNAMES[(t + 7) % SURNAMES.length]} Friends`, 4, 0, 0);
  }
  place(48, 'Tandon Youngsters', 4, 0, 0); // 4 open seats on Table 49
  place(49, 'Sahni Friends', 6, 0, 0);     // 2 open seats on Table 50

  return tables;
}

function computeMockMetrics(tables) {
  let totalSeated = 0;
  let totalWc = 0;
  let wcOk = 0;
  let totalElderly = 0;
  let elderlyWarm = 0;
  for (const t of tables) {
    totalSeated += t.occupied_seats;
    for (const g of t.assigned_groups) {
      totalWc += g.wheelchair_count;
      if (g.wheelchair_count > 0 && t.wheelchair_accessible) wcOk += g.wheelchair_count;
      totalElderly += g.elderly_count;
      if (t.zone === 'WARM') elderlyWarm += g.elderly_count;
    }
  }
  const warmth = totalElderly > 0 ? Math.round((elderlyWarm / totalElderly) * 100) : 100;
  return {
    total_seated: totalSeated,
    total_guests: totalSeated,
    hard_conflicts: 0,
    warmth_score_pct: warmth,
    wheelchair_satisfied: `${wcOk}/${totalWc}`,
    elderly_warm_satisfied: `${elderlyWarm}/${totalElderly}`,
  };
}

export async function solveHall() {
  if (!USE_MOCK_API) {
    const res = await fetch(`${API_BASE_URL}/solve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    if (!res.ok) throw new Error(`Solve failed (${res.status})`);
    return res.json();
  }

  await new Promise((r) => setTimeout(r, 320));
  const tables = buildMockHall();
  return {
    tables,
    metrics: computeMockMetrics(tables),
    conflicts: [
      { group_a: 'Sharma Uncle Family', group_b: 'Verma Uncle Family', table_id: null, resolved: true, reason: 'Separated (Table 17 vs Table 23)' },
      { group_a: 'Bhatia Aunty Group', group_b: 'Kapoor Cousin Crew', table_id: null, resolved: true, reason: 'Separated (Table 18 vs Table 25)' },
      { group_a: 'Chacha Ji Household', group_b: 'Tau Ji Household', table_id: null, resolved: true, reason: 'Separated (Table 19 vs Table 27)' },
    ],
    workflow_trace: [
      { step: 'validate_guests', status: 'SUCCEEDED', duration_ms: 11, detail: 'Validated 98 family groups & 3 keep-apart pairs' },
      { step: 'solve_or_repair', status: 'SUCCEEDED', duration_ms: 28, detail: 'Priority Greedy + Local Swap seated 394 guests across 50 tables' },
      { step: 'score_plan', status: 'SUCCEEDED', duration_ms: 9, detail: '0 hard conflicts · 100% Warm Zone elderly score' },
    ],
  };
}

export async function repairLateRsvp(currentTables, newGroup) {
  if (!USE_MOCK_API) {
    const res = await fetch(`${API_BASE_URL}/rsvp-repair`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ current_tables: currentTables, new_group: newGroup }),
    });
    if (!res.ok) throw new Error(`RSVP repair failed (${res.status})`);
    return res.json();
  }

  await new Promise((r) => setTimeout(r, 380));
  const beforeTables = structuredClone(currentTables);
  const afterTables = structuredClone(currentTables);
  const movedGroups = [];
  let changed = 0;

  const needsWarm = newGroup.elderly_count > 0;
  const direct = afterTables.find(
    (t) =>
      (!needsWarm || t.zone === 'WARM') &&
      (!newGroup.wheelchair_count || t.wheelchair_accessible) &&
      t.occupied_seats + newGroup.size <= t.capacity
  );

  if (direct) {
    direct.assigned_groups.push(newGroup);
    direct.occupied_seats += newGroup.size;
    changed = 1;
  } else {
    const srcPool = needsWarm ? afterTables.filter((t) => t.zone === 'WARM') : afterTables;
    let done = false;
    for (const src of srcPool) {
      if (newGroup.wheelchair_count > 0 && !src.wheelchair_accessible) continue;
      const flexIdx = src.assigned_groups.findIndex(
        (g) => g.elderly_count === 0 && g.wheelchair_count === 0 && src.occupied_seats - g.size + newGroup.size <= src.capacity
      );
      if (flexIdx === -1) continue;
      const flex = src.assigned_groups[flexIdx];
      const dst = afterTables.find((t) => t.table_id !== src.table_id && t.occupied_seats + flex.size <= t.capacity);
      if (!dst) continue;

      src.assigned_groups.splice(flexIdx, 1);
      src.occupied_seats -= flex.size;
      src.assigned_groups.push(newGroup);
      src.occupied_seats += newGroup.size;
      dst.assigned_groups.push(flex);
      dst.occupied_seats += flex.size;
      movedGroups.push({ group_name: flex.name, from_table: src.table_id, to_table: dst.table_id });
      changed = 2;
      done = true;
      break;
    }
    if (!done) throw new Error('No valid minimal repair slot found within 400-seat hall.');
  }

  return {
    tables: afterTables,
    metrics: computeMockMetrics(afterTables),
    diff: {
      tables_changed: changed,
      tables_untouched: afterTables.length - changed,
      moved_groups: movedGroups,
      before_tables: beforeTables,
      after_tables: afterTables,
      new_family: newGroup,
    },
    workflow_trace: [
      { step: 'validate_guests', status: 'SUCCEEDED', duration_ms: 8, detail: `Validated Late RSVP: ${newGroup.name} (+${newGroup.size})` },
      { step: 'solve_or_repair', status: 'SUCCEEDED', duration_ms: 19, detail: `Minimal repair updated ${changed} table(s), ${50 - changed} untouched` },
      { step: 'score_plan', status: 'SUCCEEDED', duration_ms: 7, detail: '0 hard conflicts · Warm Zone priority preserved' },
    ],
  };
}
