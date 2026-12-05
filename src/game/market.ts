import { ensureBusinessEntities, recordCashLedgerTransaction } from './economy';
import { clampStat, formatIdr } from './engine';
import { buildRegionState, ensureNationalWorld, pushWorldNewsItem } from './nation';
import type {
  AICompany,
  AICompanyStrategy,
  CharacterState,
  ContractRecord,
  DomicileRegionId,
  IndustrySectorId,
  ProductListing,
  ProjectTender,
  SupplierSpec,
} from './types';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, Math.round(v)));
}

export interface IndustrySpec {
  sector: IndustrySectorId;
  label: string;
  baseFixedCostIdr: number;
  baseHppPct: number;
  laborIntensity: number;
  spoilageRiskPct: number;
  regOverheadIdr: number;
  baseUnitPriceIdr: number;
  baseMonthlyDemandUnits: number;
}

export const INDUSTRY_SPECS: Record<IndustrySectorId, IndustrySpec> = {
  RETAIL: { sector: 'RETAIL', label: 'Ritel & Perdagangan', baseFixedCostIdr: 1_200_000, baseHppPct: 62, laborIntensity: 0.6, spoilageRiskPct: 2, regOverheadIdr: 150_000, baseUnitPriceIdr: 45_000, baseMonthlyDemandUnits: 380 },
  FNB: { sector: 'FNB', label: 'Kuliner & Boga', baseFixedCostIdr: 1_450_000, baseHppPct: 48, laborIntensity: 0.85, spoilageRiskPct: 8, regOverheadIdr: 220_000, baseUnitPriceIdr: 32_000, baseMonthlyDemandUnits: 520 },
  MANUFACTURING: { sector: 'MANUFACTURING', label: 'Manufaktur & Pabrik', baseFixedCostIdr: 4_800_000, baseHppPct: 58, laborIntensity: 0.9, spoilageRiskPct: 1, regOverheadIdr: 650_000, baseUnitPriceIdr: 220_000, baseMonthlyDemandUnits: 210 },
  LOGISTICS: { sector: 'LOGISTICS', label: 'Logistik & Distribusi', baseFixedCostIdr: 3_200_000, baseHppPct: 54, laborIntensity: 0.75, spoilageRiskPct: 1, regOverheadIdr: 480_000, baseUnitPriceIdr: 185_000, baseMonthlyDemandUnits: 240 },
  PROFESSIONAL_SERVICES: { sector: 'PROFESSIONAL_SERVICES', label: 'Jasa Profesional & Konsultan', baseFixedCostIdr: 1_800_000, baseHppPct: 28, laborIntensity: 0.95, spoilageRiskPct: 0, regOverheadIdr: 320_000, baseUnitPriceIdr: 1_250_000, baseMonthlyDemandUnits: 42 },
  EDUCATION: { sector: 'EDUCATION', label: 'Lembaga Pendidikan & Kursus', baseFixedCostIdr: 2_100_000, baseHppPct: 32, laborIntensity: 0.9, spoilageRiskPct: 0, regOverheadIdr: 280_000, baseUnitPriceIdr: 450_000, baseMonthlyDemandUnits: 90 },
  TECH: { sector: 'TECH', label: 'Teknologi & Sistem Digital', baseFixedCostIdr: 2_800_000, baseHppPct: 24, laborIntensity: 0.85, spoilageRiskPct: 0, regOverheadIdr: 420_000, baseUnitPriceIdr: 950_000, baseMonthlyDemandUnits: 68 },
  CONSTRUCTION: { sector: 'CONSTRUCTION', label: 'Konstruksi & Kontraktor', baseFixedCostIdr: 5_200_000, baseHppPct: 64, laborIntensity: 0.9, spoilageRiskPct: 2, regOverheadIdr: 820_000, baseUnitPriceIdr: 2_500_000, baseMonthlyDemandUnits: 26 },
  PROPERTY: { sector: 'PROPERTY', label: 'Pengelolaan Properti', baseFixedCostIdr: 2_400_000, baseHppPct: 26, laborIntensity: 0.4, spoilageRiskPct: 0, regOverheadIdr: 550_000, baseUnitPriceIdr: 1_800_000, baseMonthlyDemandUnits: 34 },
  AGRICULTURE: { sector: 'AGRICULTURE', label: 'Agribisnis & Pangan', baseFixedCostIdr: 1_500_000, baseHppPct: 52, laborIntensity: 0.8, spoilageRiskPct: 10, regOverheadIdr: 180_000, baseUnitPriceIdr: 38_000, baseMonthlyDemandUnits: 460 },
};

export const SUPPLIER_CATALOG: SupplierSpec[] = [
  { id: 'sup_hemat', name: 'Pemasok Grosir Hemat', unitCostMult: 0.88, reliabilityPct: 76, deliveryDays: 5, qualityBonus: -3, paymentTerms: 'TUNAI' },
  { id: 'sup_nusantara', name: 'Distributor Resmi Nusantara', unitCostMult: 1.0, reliabilityPct: 92, deliveryDays: 3, qualityBonus: 2, paymentTerms: 'TUNAI' },
  { id: 'sup_prima', name: 'Mitra Rantai Pasok Prima', unitCostMult: 1.08, reliabilityPct: 97, deliveryDays: 2, qualityBonus: 6, paymentTerms: 'TEMPO_30H' },
  { id: 'sup_ekspor', name: 'Importir Mutu Standar Ekspor', unitCostMult: 1.18, reliabilityPct: 98, deliveryDays: 4, qualityBonus: 11, paymentTerms: 'TEMPO_30H' },
];

export function mapAssetCatalogToIndustry(catalogId: string): IndustrySectorId {
  if (catalogId.includes('warung') || catalogId.includes('kafe') || catalogId.includes('boga')) return 'FNB';
  if (catalogId.includes('kontraktor')) return 'CONSTRUCTION';
  if (catalogId.includes('ruko')) return 'PROPERTY';
  if (catalogId.includes('logistik') || catalogId.includes('armada')) return 'LOGISTICS';
  return 'RETAIL';
}

const COMP_NAMES: Record<IndustrySectorId, string[]> = {
  RETAIL: ['Toko Sentral Nusantara', 'Mini Market Merdeka'],
  FNB: ['Kedai Kopi Rempah', 'Dapur Karya Rasa'],
  MANUFACTURING: ['PT Baja Mandiri', 'Pabrik Komponen Jaya'],
  LOGISTICS: ['CV Ekspres Pantura', 'Armada Cepat Timur'],
  PROFESSIONAL_SERVICES: ['Konsultan Strategi Prima', 'Kantor Akuntan Publik Budi'],
  EDUCATION: ['Akademi Bintang Belajar', 'Lembaga Kursus Cendekia'],
  TECH: ['Nusantara Digital Labs', 'Sistem Integrasi Mandiri'],
  CONSTRUCTION: ['PT Karya Infrastruktur', 'CV Bangun Perkasa'],
  PROPERTY: ['Graha Sejahtera Realty', 'Manajemen Aset Utama'],
  AGRICULTURE: ['Koperasi Agro Subur', 'PT Pangan Lestari'],
};

const COMP_STRATEGIES: AICompanyStrategy[] = [
  'LOW_COST',
  'PREMIUM',
  'INNOVATION',
  'REGIONAL_SPECIALIST',
  'EXPANSION',
  'CONSERVATIVE',
];

export function ensureAICompanies(
  state: CharacterState,
  rng: () => number = Math.random
): AICompany[] {
  if (Array.isArray(state.aiCompanies) && state.aiCompanies.length >= 6) {
    return state.aiCompanies;
  }
  const dom = state.locationProfile?.currentLocation ?? state.domicile ?? 'Magelang';
  const sectors: IndustrySectorId[] = ['RETAIL', 'FNB', 'LOGISTICS', 'CONSTRUCTION', 'TECH', 'PROFESSIONAL_SERVICES'];
  const regions: DomicileRegionId[] = [dom, 'Jakarta', 'Surabaya', 'Bandung', 'Magelang', 'Balikpapan'];

  return sectors.map((sector, idx) => {
    const strategy = COMP_STRATEGIES[idx % COMP_STRATEGIES.length]!;
    const regionId = regions[idx % regions.length]!;
    const spec = INDUSTRY_SPECS[sector];
    const priceIndex = strategy === 'LOW_COST' ? 0.85 : strategy === 'PREMIUM' ? 1.24 : 1.0;
    const cap = Math.max(20, Math.round(spec.baseMonthlyDemandUnits * 0.45));
    return {
      id: `aicomp_${sector}_${idx}`,
      name: COMP_NAMES[sector][idx % 2]!,
      sector,
      regionId,
      size: idx % 3 === 0 ? 'BESAR' : 'MENENGAH',
      capitalIdr: 85_000_000 + idx * 35_000_000,
      cashIdr: 28_000_000 + idx * 12_000_000,
      debtIdr: idx % 2 === 0 ? 10_000_000 : 0,
      monthlyRevenueIdr: Math.round(cap * spec.baseUnitPriceIdr * 0.7),
      monthlyExpenseIdr: Math.round(cap * spec.baseUnitPriceIdr * 0.52),
      productionCapacity: cap,
      productQuality: strategy === 'PREMIUM' ? 84 : 68 + (idx % 12),
      priceIndex,
      marketingStrength: 55 + (idx * 5),
      reputation: 64 + (idx * 4),
      managementEfficiency: 68 + (idx * 3),
      marketSharePct: 16,
      strategy,
      bankrupt: false,
      monthsActive: 12 + idx * 6,
    };
  });
}

export function ensureProductCatalog(state: CharacterState): ProductListing[] {
  const businessAssets = (state.assets ?? []).filter((a) => a.category === 'usaha');
  const existing = state.productCatalog ?? [];
  const entities = ensureBusinessEntities(state);

  const next: ProductListing[] = [];
  for (const asset of businessAssets) {
    const found = existing.find((p) => p.assetId === asset.id);
    if (found) {
      next.push(found);
      continue;
    }
    const industry = mapAssetCatalogToIndustry(asset.catalogId);
    const spec = INDUSTRY_SPECS[industry];
    const ent = entities[asset.id];
    const unitPriceIdr = ent?.unitPriceIdr ?? spec.baseUnitPriceIdr;
    const hppIdr = ent?.unitCostIdr ?? Math.round(unitPriceIdr * (spec.baseHppPct / 100));
    const cap = ent?.capacityUnits ?? Math.max(20, Math.round(spec.baseMonthlyDemandUnits * 0.35));
    next.push({
      id: `prod_${asset.id}`,
      assetId: asset.id,
      name: `${asset.name} (${spec.label})`,
      industry,
      unitPriceIdr,
      hppIdr,
      stockUnits: Math.max(10, Math.round(cap * 0.7)),
      productionCapacity: cap,
      demandUnits: Math.round(cap * 0.8),
      soldLastMonthUnits: 0,
      productReputation: ent?.qualityScore ?? 72,
      defectRatePct: spec.spoilageRiskPct,
      lastSupplierId: 'sup_nusantara',
    });
  }
  return next;
}

export function orderSupplierInventory(
  state: CharacterState,
  productId: string,
  units: number,
  supplierId: string,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  const catalog = ensureProductCatalog(state);
  const product = catalog.find((p) => p.id === productId);
  if (!product) return { state, ok: false, message: 'Produk usaha tidak ditemukan.' };
  const supplier = SUPPLIER_CATALOG.find((s) => s.id === supplierId) ?? SUPPLIER_CATALOG[1]!;
  const cleanUnits = Math.max(1, Math.round(units));
  const unitCost = Math.round(product.hppIdr * supplier.unitCostMult);
  const totalCostIdr = cleanUnits * unitCost;

  const entities = ensureBusinessEntities(state);
  const ent = entities[product.assetId];
  if (!ent) return { state, ok: false, message: 'Entitas usaha tidak ditemukan.' };
  if (ent.bankrupt) return { state, ok: false, message: 'Usaha pailit; suntik modal terlebih dahulu.' };

  let nextState = state;
  let nextEntCash = ent.companyCashIdr;
  if (nextEntCash >= totalCostIdr) {
    nextEntCash -= totalCostIdr;
  } else {
    const shortfall = totalCostIdr - Math.max(0, nextEntCash);
    if (state.cashIdr < shortfall) {
      return {
        state,
        ok: false,
        message: `Kas perusahaan & pribadi tidak cukup (${formatIdr(totalCostIdr)} dibutuhkan untuk ${cleanUnits} unit).`,
      };
    }
    nextEntCash = 0;
    nextState = recordCashLedgerTransaction(nextState, {
      category: 'BUSINESS',
      fromAccount: 'Kas Pribadi',
      toAccount: `Pengadaan Stok (${supplier.name})`,
      deltaCashIdr: -shortfall,
      note: `Pengadaan ${cleanUnits} unit ${product.name}`,
    });
  }

  // Supplier reliability delivery check
  const deliveredFactor = rng() * 100 <= supplier.reliabilityPct ? 1.0 : 0.85;
  const actualUnits = Math.max(1, Math.round(cleanUnits * deliveredFactor));
  const nextRep = clampStat(product.productReputation + supplier.qualityBonus, 30, 99);

  const nextCatalog = catalog.map((p) =>
    p.id === productId
      ? {
          ...p,
          stockUnits: p.stockUnits + actualUnits,
          hppIdr: unitCost,
          productReputation: nextRep,
          lastSupplierId: supplier.id,
        }
      : p
  );

  const year = nextState.simClock?.year ?? nextState.birthYear + nextState.age;
  const day = nextState.simClock?.totalDaysElapsed ?? 0;
  let nextContracts = nextState.contracts ?? [];
  if (supplier.paymentTerms === 'TEMPO_30H') {
    const c: ContractRecord = {
      id: `ctr_sup_${day}_${Math.floor(rng() * 9999)}`,
      type: 'PEMASOK',
      title: `Pasokan ${product.name} (${actualUnits} unit)`,
      counterparty: supplier.name,
      regionId: nextState.domicile ?? 'Magelang',
      startDay: day,
      expirationDay: day + 30,
      monthlyObligationIdr: 0,
      status: 'SELESAI',
      penaltyClauseIdr: 0,
      notes: `Dikirim ${actualUnits} unit (${supplier.deliveryDays} hari · Reliabilitas ${supplier.reliabilityPct}%).`,
    };
    nextContracts = [c, ...nextContracts].slice(0, 40);
  }

  return {
    ok: true,
    message: `Stok ${product.name} bertambah +${actualUnits} unit dari ${supplier.name} (Total ${formatIdr(totalCostIdr)}).`,
    state: {
      ...nextState,
      productCatalog: nextCatalog,
      contracts: nextContracts,
      businessEntities: {
        ...entities,
        [product.assetId]: {
          ...ent,
          companyCashIdr: nextEntCash,
          inventoryUnits: ent.inventoryUnits + actualUnits,
          qualityScore: nextRep,
          unitCostIdr: unitCost,
        },
      },
      logs: [
        {
          id: `log_sup_${year}_${day}_${Math.floor(rng() * 9999)}`,
          age: nextState.age,
          year,
          category: 'aset',
          text: `Belanja stok ${actualUnits} unit ${product.name} via ${supplier.name} (${formatIdr(totalCostIdr)}).`,
          deltaSummary: `+${actualUnits} Stok`,
        },
        ...nextState.logs,
      ],
    },
  };
}

export function updateProductStrategy(
  state: CharacterState,
  productId: string,
  unitPriceIdr: number,
  productionCapacity: number
): { state: CharacterState; ok: boolean; message: string } {
  const catalog = ensureProductCatalog(state);
  const product = catalog.find((p) => p.id === productId);
  if (!product) return { state, ok: false, message: 'Produk tidak ditemukan.' };
  const cleanPrice = Math.max(5_000, Math.round(unitPriceIdr));
  const cleanCap = Math.max(10, Math.min(2000, Math.round(productionCapacity)));
  const entities = ensureBusinessEntities(state);
  const ent = entities[product.assetId];

  return {
    ok: true,
    message: `Strategi ${product.name} diperbarui: Harga ${formatIdr(cleanPrice)}/unit · Kapasitas ${cleanCap}/bln.`,
    state: {
      ...state,
      productCatalog: catalog.map((p) =>
        p.id === productId ? { ...p, unitPriceIdr: cleanPrice, productionCapacity: cleanCap } : p
      ),
      businessEntities: ent
        ? {
            ...entities,
            [product.assetId]: { ...ent, unitPriceIdr: cleanPrice, capacityUnits: cleanCap },
          }
        : entities,
    },
  };
}

export function simulateCompetitiveMarketMonthly(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; notes: string[] } {
  const aiCompanies = ensureAICompanies(state, rng);
  const world = ensureNationalWorld(state);
  const activeRegionId = state.locationProfile?.currentLocation ?? state.domicile ?? 'Magelang';
  const region = world.regions[activeRegionId] ?? buildRegionState(activeRegionId);
  const demandMultiplier = region.businessDemandIndex / 100;
  const catalog = ensureProductCatalog(state);
  const entities = ensureBusinessEntities(state);
  const notes: string[] = [];

  // 1. Update AI Competitors
  const updatedAi = aiCompanies.map((comp) => {
    if (comp.bankrupt) return comp;
    const spec = INDUSTRY_SPECS[comp.sector];
    const regDemand = (world.regions[comp.regionId]?.businessDemandIndex ?? 100) / 100;
    const priceAppeal = clamp(Math.round((1.35 - comp.priceIndex) * 70), 35, 95);
    const attrScore = comp.productQuality * 0.45 + priceAppeal * 0.3 + comp.reputation * 0.25;
    const estShare = clamp(Math.round(attrScore * 0.28), 6, 42);
    const capUnits = Math.min(comp.productionCapacity, Math.round(spec.baseMonthlyDemandUnits * regDemand * (estShare / 100)));
    const unitPrice = Math.round(spec.baseUnitPriceIdr * comp.priceIndex);
    const rev = capUnits * unitPrice;
    const exp = Math.round(rev * (spec.baseHppPct / 100) + spec.baseFixedCostIdr * 0.75);
    const profit = rev - exp;
    const nextCash = comp.cashIdr + profit;
    const bankrupt = nextCash < -Math.round(comp.capitalIdr * 0.45);
    if (bankrupt) {
      notes.push(`Kompetitor ${comp.name} (${comp.regionId}) dinyatakan bangkrut!`);
    }
    return {
      ...comp,
      cashIdr: nextCash,
      monthlyRevenueIdr: rev,
      monthlyExpenseIdr: exp,
      marketSharePct: estShare,
      reputation: clampStat(comp.reputation + (profit > 0 ? 1 : -1), 20, 98),
      bankrupt,
      monthsActive: comp.monthsActive + 1,
    };
  });

  // 2. Compute Player Product Sales strictly bounded by BOTH stockUnits and market demand
  const updatedCatalog: ProductListing[] = [];
  const nextEntities = { ...entities };

  for (const prod of catalog) {
    const spec = INDUSTRY_SPECS[prod.industry];
    const ent = nextEntities[prod.assetId];
    const regionPeers = updatedAi.filter((a) => !a.bankrupt && a.sector === prod.industry);
    const peerScoreSum = regionPeers.reduce(
      (s, a) => s + a.productQuality * 0.5 + (1.3 - a.priceIndex) * 40 + a.reputation * 0.25,
      0
    );
    const relPrice = prod.unitPriceIdr / Math.max(1000, spec.baseUnitPriceIdr);
    const playerAppeal = Math.max(
      12,
      prod.productReputation * 0.5 + (1.35 - Math.min(1.3, relPrice)) * 45 + (state.reputation * 0.2)
    );
    const totalMarketDemand = Math.max(
      12,
      Math.round(spec.baseMonthlyDemandUnits * demandMultiplier * (0.9 + rng() * 0.2))
    );
    const playerShare = playerAppeal / Math.max(1, playerAppeal + peerScoreSum);
    const demandForPlayer = Math.max(1, Math.round(totalMarketDemand * playerShare));

    // Auto-replenish minimal baseline production if not bankrupt, capped by capacity, else strictly limited by stockUnits
    const producedUnits = ent && !ent.bankrupt ? Math.min(prod.productionCapacity, Math.max(0, prod.productionCapacity - prod.stockUnits)) : 0;
    const availableStock = prod.stockUnits + producedUnits;
    const soldUnits = ent?.bankrupt ? 0 : Math.min(availableStock, demandForPlayer);
    const remainingStock = Math.max(0, availableStock - soldUnits);

    // Spoilage deduction
    const spoiledUnits = Math.round(remainingStock * (prod.defectRatePct / 100) * 0.25);
    const finalStock = Math.max(0, remainingStock - spoiledUnits);

    if (ent && !ent.bankrupt) {
      const revenue = soldUnits * prod.unitPriceIdr;
      const cogs = soldUnits * prod.hppIdr;
      const fixedAndReg = Math.round((spec.baseFixedCostIdr + spec.regOverheadIdr) * 0.45);
      const staffPayroll = ent.managerHired ? 2_800_000 : 0;
      const net = revenue - cogs - fixedAndReg - staffPayroll;
      const nextCash = ent.companyCashIdr + net;
      const assetObj = (state.assets ?? []).find((a) => a.id === prod.assetId);
      const bankruptLimit = -Math.round((assetObj?.valueIdr ?? 25_000_000) * 0.45);
      const isBankrupt = nextCash < bankruptLimit;
      if (isBankrupt) {
        notes.push(`PERINGATAN BISNIS: ${ent.name} dinyatakan PAILIT akibat defisit kas operasional!`);
      }
      nextEntities[prod.assetId] = {
        ...ent,
        inventoryUnits: finalStock,
        revenueLastMonthIdr: revenue,
        profitLastMonthIdr: net,
        companyCashIdr: nextCash,
        bankrupt: isBankrupt,
        cumulativeLossIdr: net < 0 ? ent.cumulativeLossIdr + Math.abs(net) : Math.max(0, ent.cumulativeLossIdr - Math.round(net * 0.5)),
      };
    }

    updatedCatalog.push({
      ...prod,
      stockUnits: finalStock,
      demandUnits: demandForPlayer,
      soldLastMonthUnits: soldUnits,
    });
  }

  return {
    state: {
      ...state,
      aiCompanies: updatedAi,
      productCatalog: updatedCatalog,
      businessEntities: nextEntities,
    },
    notes,
  };
}

export function acquireAICompany(
  state: CharacterState,
  aiCompanyId: string,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  const list = ensureAICompanies(state, rng);
  const target = list.find((c) => c.id === aiCompanyId);
  if (!target) return { state, ok: false, message: 'Perusahaan tidak ditemukan.' };
  const buyoutPrice = target.bankrupt
    ? Math.max(15_000_000, Math.round(target.capitalIdr * 0.35))
    : Math.max(25_000_000, Math.round(target.capitalIdr * 1.15));

  if (state.cashIdr < buyoutPrice) {
    return { state, ok: false, message: `Kas pribadi butuh ${formatIdr(buyoutPrice)} untuk akuisisi ${target.name}.` };
  }

  let nextState = recordCashLedgerTransaction(state, {
    category: 'BUSINESS',
    fromAccount: 'Kas Pribadi',
    toAccount: `Akuisisi ${target.name}`,
    deltaCashIdr: -buyoutPrice,
    note: `Akuisisi perusahaan pesaing ${target.name} (${target.regionId})`,
  });

  const spec = INDUSTRY_SPECS[target.sector];
  const newAssetId = `asset_acq_${Date.now()}_${Math.floor(rng() * 999)}`;
  const nextAsset = {
    id: newAssetId,
    catalogId: 'kontraktor_pertahanan',
    name: `${target.name} (${target.regionId})`,
    category: 'usaha' as const,
    valueIdr: buyoutPrice,
    annualIncomeIdr: Math.max(12_000_000, target.monthlyRevenueIdr * 4),
    annualCostIdr: Math.round(spec.baseFixedCostIdr * 12),
    acquiredAge: nextState.age,
  };

  nextState = {
    ...nextState,
    assets: [...nextState.assets, nextAsset],
    aiCompanies: list.filter((c) => c.id !== aiCompanyId),
  };

  return {
    ok: true,
    state: nextState,
    message: `Berhasil mengakuisisi ${target.name} senilai ${formatIdr(buyoutPrice)}!`,
  };
}

export function generateRegionalTenders(
  state: CharacterState,
  rng: () => number = Math.random
): ProjectTender[] {
  const existing = (state.tenders ?? []).filter((t) => t.status === 'WON' || t.status === 'SUBMITTED');
  const openCount = (state.tenders ?? []).filter((t) => t.status === 'OPEN').length;
  if (openCount >= 3) {
    return state.tenders ?? [];
  }

  const dom = state.locationProfile?.currentLocation ?? state.domicile ?? 'Magelang';
  const templates: { institution: string; project: string; sector: IndustrySectorId; val: number; cost: number; rep: number; cap: number }[] = [
    { institution: `Pemda ${dom}`, project: `Pengadaan Logistik Pangan & Perlengkapan ${dom}`, sector: 'LOGISTICS', val: 85_000_000, cost: 58_000_000, rep: 50, cap: 15 },
    { institution: 'Kemenhan / Kodam Wilayah', project: 'Renovasi Fasilitas Barak & Infrastruktur Latihan', sector: 'CONSTRUCTION', val: 165_000_000, cost: 118_000_000, rep: 62, cap: 18 },
    { institution: 'Dinas Pendidikan Daerah', project: 'Digitalisasi Sistem Administrasi Sekolah & Kampus', sector: 'TECH', val: 95_000_000, cost: 55_000_000, rep: 58, cap: 12 },
    { institution: 'RSUD Regional Nusantara', project: 'Kontrak Katering Nutrisi & Pasokan Medis 6 Bulan', sector: 'FNB', val: 72_000_000, cost: 48_000_000, rep: 48, cap: 20 },
  ];

  const fresh: ProjectTender[] = [];
  for (let i = 0; i < 3; i++) {
    const t = templates[(Math.floor(rng() * templates.length) + i) % templates.length]!;
    fresh.push({
      id: `tnd_${dom}_${Date.now()}_${i}_${Math.floor(rng() * 999)}`,
      procuringInstitution: t.institution,
      projectName: t.project,
      sector: t.sector,
      regionId: dom,
      contractValueIdr: t.val,
      estimatedCostIdr: t.cost,
      minReputation: t.rep,
      minCapacityUnits: t.cap,
      submissionDeadlineDays: 14 + i * 7,
      completionDurationDays: 90,
      daysElapsedInExecution: 0,
      milestonesPaid: 0,
      totalMilestones: 3,
      status: 'OPEN',
    });
  }

  return [...existing, ...fresh].slice(0, 12);
}

export function submitTenderBid(
  state: CharacterState,
  tenderId: string,
  bidPriceIdr: number,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; won: boolean; message: string } {
  const list = state.tenders?.length ? state.tenders : generateRegionalTenders(state, rng);
  const tender = list.find((t) => t.id === tenderId);
  if (!tender) return { state, ok: false, won: false, message: 'Tender tidak ditemukan.' };
  if (tender.status !== 'OPEN') return { state, ok: false, won: false, message: 'Tender sudah ditutup.' };

  const ownedBiz = (state.assets ?? []).filter((a) => a.category === 'usaha');
  if (ownedBiz.length === 0) {
    return { state, ok: false, won: false, message: 'Anda wajib memiliki minimal 1 unit usaha aktif untuk mengikuti tender proyek.' };
  }
  if (state.reputation < tender.minReputation) {
    return {
      state,
      ok: true,
      won: false,
      message: `Penawaran gugur administrasi: Reputasi minimal ${tender.minReputation} (saat ini ${state.reputation}).`,
    };
  }

  const cleanBid = Math.max(Math.round(tender.estimatedCostIdr * 0.85), Math.round(bidPriceIdr));
  const priceCompetitiveness = Math.max(0, (tender.contractValueIdr * 1.05 - cleanBid) / tender.contractValueIdr) * 100;
  const repBonus = (state.reputation - tender.minReputation) * 0.9;
  const score = 48 + priceCompetitiveness * 1.4 + repBonus + (rng() - 0.5) * 18;
  const won = score >= 58;

  const day = state.simClock?.totalDaysElapsed ?? 0;
  const year = state.simClock?.year ?? state.birthYear + state.age;
  const updatedTender: ProjectTender = {
    ...tender,
    bidPriceIdr: cleanBid,
    contractValueIdr: won ? cleanBid : tender.contractValueIdr,
    status: won ? 'WON' : 'LOST',
    evaluationNote: won
      ? `Menang tender dengan nilai kontrak ${formatIdr(cleanBid)} (3 termin pembayaran).`
      : `Kalah penawaran harga/kualifikasi (Skor ${Math.round(score)}).`,
  };

  let nextContracts = state.contracts ?? [];
  if (won) {
    const c: ContractRecord = {
      id: `ctr_tnd_${tender.id}`,
      type: 'TENDER_PROYEK',
      title: tender.projectName,
      counterparty: tender.procuringInstitution,
      regionId: tender.regionId,
      startDay: day,
      expirationDay: day + tender.completionDurationDays,
      monthlyObligationIdr: Math.round((cleanBid - tender.estimatedCostIdr) / 3),
      status: 'AKTIF',
      penaltyClauseIdr: Math.round(cleanBid * 0.12),
      notes: 'Kontrak proyek 3 termin. Denda wanprestasi 12% jika gagal diselesaikan.',
    };
    nextContracts = [c, ...nextContracts].slice(0, 40);
  }

  return {
    ok: true,
    won,
    message: updatedTender.evaluationNote!,
    state: {
      ...state,
      tenders: list.map((t) => (t.id === tenderId ? updatedTender : t)),
      contracts: nextContracts,
      logs: [
        {
          id: `log_tnd_${year}_${day}_${Math.floor(rng() * 999)}`,
          age: state.age,
          year,
          category: 'aset',
          text: won
            ? `MENANG TENDER: ${tender.projectName} dari ${tender.procuringInstitution} senilai ${formatIdr(cleanBid)}.`
            : `Penawaran tender ${tender.projectName} belum terpilih.`,
          deltaSummary: won ? formatIdr(cleanBid) : undefined,
          major: won,
        },
        ...state.logs,
      ],
    },
  };
}

export function advanceTendersAndContractsMonthly(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; notes: string[] } {
  const tenders = state.tenders?.length ? state.tenders : generateRegionalTenders(state, rng);
  const contracts = state.contracts ?? [];
  const day = state.simClock?.totalDaysElapsed ?? 0;
  const year = state.simClock?.year ?? state.birthYear + state.age;
  const notes: string[] = [];
  let nextState = state;

  const updatedTenders = tenders.map((t) => {
    if (t.status !== 'WON') return t;
    const nextMilestones = t.milestonesPaid + 1;
    const netProfitPerMilestone = Math.round(((t.bidPriceIdr ?? t.contractValueIdr) - t.estimatedCostIdr) / t.totalMilestones);
    const delayPenalty = (nextState.fatigue ?? 0) >= 92 && rng() < 0.35;

    if (delayPenalty) {
      const pen = Math.min(nextState.cashIdr, Math.round((t.bidPriceIdr ?? t.contractValueIdr) * 0.04));
      if (pen > 0) {
        nextState = recordCashLedgerTransaction(nextState, {
          category: 'BUSINESS',
          fromAccount: 'Kas Pribadi',
          toAccount: `Denda Keterlambatan (${t.procuringInstitution})`,
          deltaCashIdr: -pen,
          note: `Denda termin ${t.projectName}`,
        });
      }
      notes.push(`Keterlambatan proyek ${t.projectName}: denda ${formatIdr(pen)}.`);
      return { ...t, daysElapsedInExecution: t.daysElapsedInExecution + 30 };
    }

    if (netProfitPerMilestone > 0) {
      nextState = recordCashLedgerTransaction(nextState, {
        category: 'BUSINESS',
        fromAccount: t.procuringInstitution,
        toAccount: 'Kas Pribadi',
        deltaCashIdr: netProfitPerMilestone,
        note: `Termin ${nextMilestones}/${t.totalMilestones} proyek ${t.projectName}`,
      });
      notes.push(`Termin ${nextMilestones}/${t.totalMilestones} ${t.projectName} cair (+${formatIdr(netProfitPerMilestone)}).`);
    }

    const done = nextMilestones >= t.totalMilestones;
    return {
      ...t,
      milestonesPaid: nextMilestones,
      daysElapsedInExecution: t.daysElapsedInExecution + 30,
      status: done ? ('COMPLETED' as const) : ('WON' as const),
    };
  });

  // Refresh open tenders if depleted
  const openCount = updatedTenders.filter((t) => t.status === 'OPEN').length;
  const finalTenders = openCount < 2
    ? generateRegionalTenders({ ...nextState, tenders: updatedTenders }, rng)
    : updatedTenders;

  const updatedContracts = contracts.map((c) => {
    if (c.status === 'AKTIF' && day >= c.expirationDay) {
      return { ...c, status: 'SELESAI' as const };
    }
    return c;
  });

  if (notes.length > 0) {
    nextState = {
      ...nextState,
      worldNews: pushWorldNewsItem(nextState.worldNews, {
        id: `news_tnd_${year}_${day}`,
        day,
        dateLabel: `${String(nextState.simClock?.day ?? 1).padStart(2, '0')}/${String(nextState.simClock?.month ?? 1).padStart(2, '0')}/${year}`,
        regionId: nextState.domicile ?? 'Magelang',
        category: 'BISNIS',
        headline: notes[0]!,
        summary: 'Progres proyek pengadaan dan realisasi termin berjalan.',
        impactSummary: 'Arus kas usaha & reputasi kontraktor diperbarui.',
      }),
    };
  }

  return {
    state: {
      ...nextState,
      tenders: finalTenders,
      contracts: updatedContracts,
    },
    notes,
  };
}
