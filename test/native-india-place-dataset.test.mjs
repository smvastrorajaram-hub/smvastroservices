import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIndiaPlaceShards,
  chooseIndiaPlaceShardKey
} from '../scripts/build-native-india-places.mjs';

const yamuna = [
  '1252797', 'Yamuna Nagar', 'State of Haryāna', 'Yamunanagar',
  30.12796, 77.28371, 'Asia/Kolkata', 217071,
  ['Yamuna Nagar', 'Abdullahpur', 'Abdullapur']
];
const querimWest = [
  '1259096', 'Querim', 'Goa', 'North Goa',
  15.60385, 74.07353, 'Asia/Kolkata', 0, ['Querim']
];
const querimEast = [
  '1259097', 'Querim', 'Goa', 'North Goa',
  15.45, 74.0, 'Asia/Kolkata', 0, ['Querim']
];

function findMaster(masterShards, id) {
  for (const [key, rows] of masterShards) {
    const index = rows.findIndex(row => row[0] === id);
    if (index >= 0) return {key, index, row:rows[index]};
  }
  return null;
}

function findNameReference(indexShards, initial, term) {
  return (indexShards.get(initial) || []).find(row => row[4].includes(term));
}

function findAdminGroup(adminShards, initial, term) {
  return (adminShards.get(initial) || []).find(row => row[0] === term);
}

test('India native master store removes exact alias-shard repeats by GeoNames ID', () => {
  const result = buildIndiaPlaceShards([
    {shard:'a', rows:[yamuna, querimWest, querimEast]},
    {shard:'y', rows:[yamuna]},
    {shard:'q', rows:[querimWest, querimEast]}
  ]);

  assert.equal(result.sourceRowAppearances, 6);
  assert.equal(result.records.length, 3);
  assert.equal(result.duplicateRecordAppearances, 3);
  const masters = [...result.masterShards.values()].flat();
  assert.equal(masters.length, 3);
  assert.equal(new Set(masters.map(row => row[0])).size, 3);
});

test('India canonical name and cross-letter aliases point to the same one master record', () => {
  const result = buildIndiaPlaceShards([
    {shard:'a', rows:[yamuna]},
    {shard:'y', rows:[yamuna]}
  ]);
  const master = findMaster(result.masterShards, '1252797');
  assert.ok(master);
  assert.equal(master.key, 'y');
  const aliasRef = findNameReference(result.indexShards, 'a', 'abdullahpur');
  const canonicalRef = findNameReference(result.indexShards, 'y', 'yamuna nagar');
  assert.ok(aliasRef);
  assert.ok(canonicalRef);
  assert.equal(aliasRef[0], master.key);
  assert.equal(aliasRef[1], master.index);
  assert.equal(canonicalRef[0], master.key);
  assert.equal(canonicalRef[1], master.index);
  assert.equal(master.row.length, 8, 'master record stores location fields but not the repeated alias array');
  assert.equal(master.row[4], 30.12796);
  assert.equal(master.row[5], 77.28371);
});

test('India places with the same display name but distinct GeoNames IDs and coordinates remain separate', () => {
  const result = buildIndiaPlaceShards([
    {shard:'q', rows:[querimWest, querimEast]}
  ]);
  const masters = [...result.masterShards.values()].flat();
  assert.equal(masters.length, 2);
  assert.deepEqual(
    masters.map(row => [row[0], row[1], row[4], row[5]]).sort((a,b) => a[0].localeCompare(b[0])),
    [
      ['1259096', 'Querim', 15.60385, 74.07353],
      ['1259097', 'Querim', 15.45, 74.0]
    ]
  );
  assert.equal((result.indexShards.get('q') || []).filter(row => row[4].includes('querim')).length, 2);
});

test('India grouped district and state indexes retain lower-priority offline search references', () => {
  const result = buildIndiaPlaceShards([{shard:'a', rows:[yamuna]}]);
  const district = findAdminGroup(result.adminShards, 'y', 'yamunanagar');
  assert.ok(district);
  assert.equal(district[1], 3);
  assert.equal(district[2], false);
  assert.equal(district[3][0][0], 'y');
  const state = findAdminGroup(result.adminShards, 'h', 'haryana');
  assert.ok(state, 'a state name remains searchable without its GeoNames "State of" prefix');
  assert.equal(state[1], 4);
  assert.equal(state[2], true);
  assert.equal(state[3][0][1], 0);
});

test('India Tamil aliases retain the dedicated Tamil offline search shard', () => {
  const row = [
    '1264527', 'Chennai', 'State of Tamil Nādu', 'Chennai',
    13.08784, 80.27847, 'Asia/Kolkata', 4681087,
    ['Chennai', 'சென்னை']
  ];
  const result = buildIndiaPlaceShards([{shard:'c', rows:[row]}]);
  assert.equal(chooseIndiaPlaceShardKey('சென்னை'), 'ta');
  assert.ok(findNameReference(result.indexShards, 'ta', 'சென்னை'.normalize('NFKD')));
});

test('India optimizer rejects conflicting rows for the same GeoNames ID instead of dropping one', () => {
  const changed = [...yamuna];
  changed[4] = 30.2;
  assert.throws(() => buildIndiaPlaceShards([
    {shard:'a', rows:[yamuna]},
    {shard:'y', rows:[changed]}
  ]), /Conflicting data for India GeoNames ID 1252797/);
});
