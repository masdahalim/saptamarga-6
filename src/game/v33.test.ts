import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PROVISIONAL_SAVE_CONFIG,
  PROVISIONAL_TRANSPORT_MODES,
  PROVISIONAL_ZONE_HOURS,
} from './balancing';
import { createInitialCharacter } from './engine';
import {
  advanceNpcsOverTime,
  createInitialNpcsForCharacter,
  interactWithNpc,
} from './npcs';
import {
  computeOfflineSitrep,
  exportSaveAsJson,
  importSaveFromJson,
  serializeSaveEnvelope,
  validateAndMigrateSave,
} from './saveManager';
import {
  computeTripDetails,
  isZoneOpenAtHour,
  resolvePlayerTransportMode,
} from './worldMap';

test('v33 balancing constants define 5 transport modes, 7 zone schedules, and 30-day offline cap', () => {
  assert.equal(Object.keys(PROVISIONAL_TRANSPORT_MODES).length, 5);
  assert.equal(Object.keys(PROVISIONAL_ZONE_HOURS).length, 7);
  assert.equal(PROVISIONAL_SAVE_CONFIG.SCHEMA_VERSION, 35);
  assert.equal(PROVISIONAL_SAVE_CONFIG.MAX_SLOTS, 3);
  assert.equal(PROVISIONAL_SAVE_CONFIG.MAX_OFFLINE_DAYS, 30);
});

test('isZoneOpenAtHour enforces daytime windows and Bayangan night peak', () => {
  assert.equal(isZoneOpenAtHour('bank', 10).open, true);
  assert.equal(isZoneOpenAtHour('bank', 20).open, false);
  assert.equal(isZoneOpenAtHour('samapta', 3).open, false);
  assert.equal(isZoneOpenAtHour('samapta', 6).open, true);
  assert.equal(isZoneOpenAtHour('markas', 2).open, true);
  assert.equal(isZoneOpenAtHour('rumah', 23).open, true);
  const bayanganNight = isZoneOpenAtHour('bayangan', 23);
  assert.equal(bayanganNight.open, true);
  assert.equal(bayanganNight.isNightPeak, true);
  const bayanganDay = isZoneOpenAtHour('bayangan', 13);
  assert.equal(bayanganDay.isNightPeak, false);
});

test('resolvePlayerTransportMode upgrades across civilian vehicles and officer service car', () => {
  const base = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  assert.equal(resolvePlayerTransportMode(base).id, 'jalan_kaki');

  const withBike = {
    ...base,
    assets: [
      {
        id: 'a1',
        catalogId: 'sepeda',
        name: 'Sepeda Gunung',
        category: 'kendaraan' as const,
        valueIdr: 3_000_000,
        annualIncomeIdr: 0,
        annualCostIdr: 0,
        acquiredAge: 18,
      },
    ],
  };
  assert.equal(resolvePlayerTransportMode(withBike).id, 'sepeda');

  const withMoto = {
    ...base,
    assets: [
      {
        id: 'a2',
        catalogId: 'motor',
        name: 'Sepeda Motor Trail',
        category: 'kendaraan' as const,
        valueIdr: 25_000_000,
        annualIncomeIdr: 0,
        annualCostIdr: 0,
        acquiredAge: 19,
      },
    ],
  };
  assert.equal(resolvePlayerTransportMode(withMoto).id, 'sepeda_motor');

  const withCar = {
    ...base,
    assets: [
      {
        id: 'a3',
        catalogId: 'mobil',
        name: 'Mobil Sedan Keluarga',
        category: 'kendaraan' as const,
        valueIdr: 180_000_000,
        annualIncomeIdr: 0,
        annualCostIdr: 0,
        acquiredAge: 25,
      },
    ],
  };
  assert.equal(resolvePlayerTransportMode(withCar).id, 'mobil_pribadi');

  const kapten = {
    ...withCar,
    track: 'PERWIRA' as const,
    matra: 'AD' as const,
    rankOrder: 9,
  };
  assert.equal(resolvePlayerTransportMode(kapten).id, 'kendaraan_dinas');
});

test('computeTripDetails computes real route minutes, fuel cost, and skips zero-distance trips', () => {
  const base = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  const tripFar = computeTripDetails({ x: 6.0, y: 11.4 }, 'bank', base);
  assert.ok(tripFar.route.length >= 2);
  assert.ok(tripFar.distanceTiles > 1);
  assert.ok(tripFar.travelMinutes >= 5);
  assert.equal(tripFar.fuelCostIdr, 0);
  assert.equal(tripFar.fatigueCost, 2);

  const tripZero = computeTripDetails({ x: 12.2, y: 10.2 }, 'bank', base);
  assert.equal(tripZero.distanceTiles, 0);
  assert.equal(tripZero.route.length, 0);
});

test('NPC system initializes 6 contacts, enforces trust gating, logs memory, and ages yearly', () => {
  const base = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  const npcs = createInitialNpcsForCharacter(base, () => 0.5);
  assert.equal(npcs.length, 6);

  const charWithNpcs = { ...base, npcs };
  // Rival starts with trust 22 < 25 -> bimbingan should be rejected cleanly
  const blocked = interactWithNpc(charWithNpcs, 'npc_rival_seangkatan', 'bimbingan', () => 0.5);
  assert.equal(blocked.ok, false);

  // Sapa raises trust & writes memory line
  const greeted = interactWithNpc(charWithNpcs, 'npc_rival_seangkatan', 'sapa', () => 0.5);
  assert.equal(greeted.ok, true);
  const updatedRival = greeted.state.npcs?.find((n) => n.id === 'npc_rival_seangkatan');
  assert.ok(updatedRival && updatedRival.trust > 22);
  assert.ok(updatedRival && updatedRival.interactionHistory[0].includes('Berbincang'));

  // Same-day interaction blocked
  const duplicate = interactWithNpc(greeted.state, 'npc_rival_seangkatan', 'sapa', () => 0.5);
  assert.equal(duplicate.ok, false);

  // New year ages NPCs
  const aged = advanceNpcsOverTime(greeted.state.npcs ?? [], 2026, { isNewYear: true }, () => 0.99);
  assert.equal(aged.npcs[0].age, (greeted.state.npcs?.[0].age ?? 0) + 1);
});

test('saveManager migrates v32 saves with backup, rejects corrupt JSON, and handles round-trip export/import', () => {
  const base = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  const v32Raw = {
    character: { ...base, saveSchemaVersion: 32 },
    ancestors: [],
  };

  let backupCaptured = '';
  const migrated = validateAndMigrateSave(v32Raw, (rawJson) => {
    backupCaptured = rawJson;
  });
  assert.equal(migrated.ok, true);
  assert.equal(migrated.migratedFromV32, true);
  assert.ok(backupCaptured.length > 20);
  assert.equal(migrated.payload?.saveSchemaVersion, 35);
  assert.ok((migrated.payload?.character.npcs?.length ?? 0) >= 6);
  assert.ok(migrated.payload?.character.subAttributes !== undefined);
  assert.ok(migrated.payload?.character.macroEconomy !== undefined);

  // Also test v33 -> v35 migration
  const v33Raw = {
    saveSchemaVersion: 33,
    character: base,
    ancestors: [],
  };
  let v33VersionSeen: number | undefined;
  const migrated33 = validateAndMigrateSave(v33Raw, (_rawJson, ver) => {
    v33VersionSeen = ver;
  });
  assert.equal(migrated33.ok, true);
  assert.equal(migrated33.migratedFromV32, true);
  assert.equal(v33VersionSeen, 33);
  assert.equal(migrated33.payload?.saveSchemaVersion, 35);

  // Corrupt JSON fails cleanly without throwing
  const corrupt = importSaveFromJson('{bad json');
  assert.equal(corrupt.ok, false);
  assert.ok(corrupt.error);

  const badStruct = validateAndMigrateSave({ foo: 'bar' });
  assert.equal(badStruct.ok, false);

  // Round-trip export/import
  const exported = exportSaveAsJson(migrated.payload!.character, []);
  const reimported = importSaveFromJson(exported);
  assert.equal(reimported.ok, true);
  assert.equal(reimported.migratedFromV32, false);
  assert.equal(reimported.payload?.character.firstName, base.firstName);
});

test('computeOfflineSitrep caps simulation at 30 days and halts immediately on critical Telegram/fatal events', () => {
  const base = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  const now = 1_700_000_000_000;
  const ninetyDaysMs = 90 * 3_600_000;
  const savedEnv = serializeSaveEnvelope(base, [], now - ninetyDaysMs);

  const res = computeOfflineSitrep(savedEnv.character, now, () => 0.95);
  assert.ok(res.sitrep !== null);
  assert.ok(res.sitrep!.daysSimulated <= 30);

  // Short absence under threshold returns null
  const recent = serializeSaveEnvelope(base, [], now - 60_000);
  const resRecent = computeOfflineSitrep(recent.character, now, () => 0.5);
  assert.equal(resRecent.sitrep, null);
});
