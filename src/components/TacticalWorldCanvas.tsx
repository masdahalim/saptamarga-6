import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { REGION_TEMPLATES } from '../game/nation';
import {
  computeMapRoute,
  getZoneSpec,
  resolvePlayerTransportMode,
  WORLD_ZONES,
  type BubbleIconType,
  type GridPoint,
  type TripPlan,
  type WorldZoneSpec,
  type ZoneBubbleState,
} from '../game/worldMap';
import type {
  CharacterState,
  FloatingWorldPopup,
  MapZoneId,
  RegionalCityTemplateId,
  TransportModeId,
  VisualQualityMode,
} from '../game/types';

export interface CanvasTelemetrySnapshot {
  fps: number;
  minFps: number;
  maxFps: number;
  lastFrameMs: number;
  avgFrameMs: number;
  activeVehicles: number;
  activeNpcs: number;
}

export interface TacticalWorldCanvasHandle {
  focusZone: (zoneId: MapZoneId, targetZoom?: number) => void;
  focusOverview: () => void;
  zoomBy: (delta: number) => void;
  getAvatarPosition: () => GridPoint;
  rushTravel: () => void;
  getTelemetry: () => CanvasTelemetrySnapshot;
}

interface TacticalWorldCanvasProps {
  character: CharacterState;
  activeZone: MapZoneId | null;
  avatarTargetZone: MapZoneId;
  travelTrip?: TripPlan | null;
  visualQuality?: VisualQualityMode;
  paused?: boolean;
  bubbles: ZoneBubbleState[];
  floatingPopups: FloatingWorldPopup[];
  onSelectZone: (zoneId: MapZoneId) => void;
  onArriveAtZone?: (zoneId: MapZoneId) => void;
}

const HALF_W = 38;
const HALF_H = 19;

function isoToWorld(tx: number, ty: number): { wx: number; wy: number } {
  return {
    wx: (tx - ty) * HALF_W,
    wy: (tx + ty) * HALF_H,
  };
}

function worldToIso(wx: number, wy: number): { tx: number; ty: number } {
  const a = wx / HALF_W;
  const b = wy / HALF_H;
  return {
    tx: (a + b) * 0.5,
    ty: (b - a) * 0.5,
  };
}

interface CameraState {
  x: number;
  y: number;
  zoom: number;
  targetX: number;
  targetY: number;
  targetZoom: number;
}

interface VehicleActor {
  axis: 'x' | 'y';
  pos: number;
  laneOffset: number;
  dir: 1 | -1;
  speed: number;
  kind: 'tni_jeep' | 'tni_truck' | 'civil_sedan';
}

interface NpcActor {
  x: number;
  y: number;
  waypoints: GridPoint[];
  wpIdx: number;
  speed: number;
  color: string;
  phase: number;
}

interface ActivePopupAnim {
  id: string;
  wx: number;
  wy: number;
  text: string;
  tone: 'gold' | 'green' | 'red';
  age: number;
  duration: number;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

const DEFAULT_CENTER = isoToWorld(10.6, 10.2);
const DEFAULT_ZOOM = 0.88;
const TERRAIN_ORIGIN_X = -760;
const TERRAIN_ORIGIN_Y = -20;
const TERRAIN_W = 1520;
const TERRAIN_H = 800;
const TERRAIN_SCALE = 1.5;

function createLampGlowSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const gctx = c.getContext('2d');
  if (gctx) {
    const grad = gctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(251, 191, 36, 0.85)');
    grad.addColorStop(0.45, 'rgba(212, 175, 55, 0.26)');
    grad.addColorStop(1, 'rgba(212, 175, 55, 0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 64, 64);
  }
  return c;
}

interface TemplatePalette {
  groundA: string;
  groundB: string;
  groundBase: string;
  groundBorder: string;
  gridStroke: string;
  waterFill: string;
  waterStroke: string;
  roadFill: string;
  roadStroke: string;
  dashStroke: string;
  fenceStroke: string;
  treeScale: number;
}

const TEMPLATE_PALETTES: Record<RegionalCityTemplateId, TemplatePalette> = {
  GARRISON: {
    groundA: '#171D17',
    groundB: '#1A201A',
    groundBase: '#161B16',
    groundBorder: '#2A332A',
    gridStroke: 'rgba(212, 175, 55, 0.045)',
    waterFill: '#101C22',
    waterStroke: 'rgba(56, 189, 248, 0.08)',
    roadFill: '#252927',
    roadStroke: '#3D423E',
    dashStroke: 'rgba(212, 175, 55, 0.38)',
    fenceStroke: 'rgba(212, 175, 55, 0.22)',
    treeScale: 0.95,
  },
  METRO_FINANCE: {
    groundA: '#15181E',
    groundB: '#191D24',
    groundBase: '#13161B',
    groundBorder: '#353C49',
    gridStroke: 'rgba(212, 175, 55, 0.08)',
    waterFill: '#0E1B29',
    waterStroke: 'rgba(56, 189, 248, 0.14)',
    roadFill: '#262A33',
    roadStroke: '#4D5566',
    dashStroke: 'rgba(251, 191, 36, 0.52)',
    fenceStroke: 'rgba(251, 191, 36, 0.28)',
    treeScale: 0.78,
  },
  PORT_INDUSTRY: {
    groundA: '#141B20',
    groundB: '#182026',
    groundBase: '#12181C',
    groundBorder: '#2E3D47',
    gridStroke: 'rgba(148, 163, 184, 0.07)',
    waterFill: '#0C1F2B',
    waterStroke: 'rgba(56, 189, 248, 0.18)',
    roadFill: '#282B2E',
    roadStroke: '#4A5157',
    dashStroke: 'rgba(245, 158, 11, 0.45)',
    fenceStroke: 'rgba(148, 163, 184, 0.26)',
    treeScale: 0.72,
  },
  HIGHLAND_TECH: {
    groundA: '#151E1B',
    groundB: '#192420',
    groundBase: '#131B18',
    groundBorder: '#2D413B',
    gridStroke: 'rgba(45, 212, 191, 0.06)',
    waterFill: '#102127',
    waterStroke: 'rgba(45, 212, 191, 0.12)',
    roadFill: '#232B29',
    roadStroke: '#3B4C48',
    dashStroke: 'rgba(94, 234, 212, 0.35)',
    fenceStroke: 'rgba(94, 234, 212, 0.20)',
    treeScale: 1.05,
  },
  HERITAGE_CAMPUS: {
    groundA: '#1C1915',
    groundB: '#211D18',
    groundBase: '#181512',
    groundBorder: '#463C2E',
    gridStroke: 'rgba(217, 119, 6, 0.06)',
    waterFill: '#121C22',
    waterStroke: 'rgba(56, 189, 248, 0.10)',
    roadFill: '#2D2721',
    roadStroke: '#574B3E',
    dashStroke: 'rgba(212, 175, 55, 0.42)',
    fenceStroke: 'rgba(217, 119, 6, 0.25)',
    treeScale: 0.98,
  },
  ENERGY_COAST: {
    groundA: '#141B1E',
    groundB: '#182124',
    groundBase: '#11171A',
    groundBorder: '#31444A',
    gridStroke: 'rgba(251, 146, 60, 0.06)',
    waterFill: '#0B1D26',
    waterStroke: 'rgba(56, 189, 248, 0.18)',
    roadFill: '#262A2D',
    roadStroke: '#464F54',
    dashStroke: 'rgba(251, 146, 60, 0.45)',
    fenceStroke: 'rgba(251, 146, 60, 0.25)',
    treeScale: 0.82,
  },
  FRONTIER: {
    groundA: '#1B1813',
    groundB: '#201C16',
    groundBase: '#171410',
    groundBorder: '#3F3526',
    gridStroke: 'rgba(163, 140, 96, 0.055)',
    waterFill: '#101D20',
    waterStroke: 'rgba(56, 189, 248, 0.12)',
    roadFill: '#2C241C',
    roadStroke: '#4B3E30',
    dashStroke: 'rgba(212, 175, 55, 0.28)',
    fenceStroke: 'rgba(163, 140, 96, 0.24)',
    treeScale: 1.15,
  },
};

function createStaticTerrainCanvas(visualTemplate: RegionalCityTemplateId): HTMLCanvasElement {
  const pal = TEMPLATE_PALETTES[visualTemplate] ?? TEMPLATE_PALETTES.GARRISON;
  const c = document.createElement('canvas');
  c.width = Math.round(TERRAIN_W * TERRAIN_SCALE);
  c.height = Math.round(TERRAIN_H * TERRAIN_SCALE);
  const tctx = c.getContext('2d');
  if (!tctx) return c;

  tctx.scale(TERRAIN_SCALE, TERRAIN_SCALE);
  tctx.translate(-TERRAIN_ORIGIN_X, -TERRAIN_ORIGIN_Y);

  // 1. Base Regional Ground Grid (1..19 x 1..19)
  drawIsoDiamond(tctx, 1.0, 1.0, 18.0, 18.0, pal.groundBase, pal.groundBorder, 1.5);
  for (let gx = 1; gx < 19; gx++) {
    for (let gy = 1; gy < 19; gy++) {
      const isWater =
        visualTemplate === 'PORT_INDUSTRY' || visualTemplate === 'ENERGY_COAST'
          ? (gx >= 13 && gy >= 13) || gy >= 17
          : gx >= 14 && gy >= 14;
      if (isWater) {
        drawIsoDiamond(tctx, gx, gy, 1, 1, pal.waterFill, pal.waterStroke, 0.6);
      } else {
        const checker = (gx + gy) % 2 === 0;
        drawIsoDiamond(
          tctx,
          gx,
          gy,
          1,
          1,
          checker ? pal.groundA : pal.groundB,
          pal.gridStroke,
          0.5
        );
      }
    }
  }

  // Template-specific plaza / industrial apron / heritage courtyard / highland pad
  if (visualTemplate === 'GARRISON') {
    // Magelang highland parade terrace contours around central command & samapta belt
    drawIsoDiamond(tctx, 5.4, 5.4, 3.6, 3.4, '#1B241B', 'rgba(212, 175, 55, 0.35)', 0.9);
    drawIsoDiamond(tctx, 1.4, 1.4, 2.2, 2.2, '#1A241A', '#344734', 0.8);
  } else if (visualTemplate === 'METRO_FINANCE') {
    // Jakarta Monas square & gilded plaza ring
    drawIsoDiamond(tctx, 6.2, 6.2, 3.0, 3.0, '#1D222B', '#D4AF37', 1.1);
    const monas = isoToWorld(7.7, 7.7);
    tctx.fillStyle = '#334155';
    tctx.fillRect(monas.wx - 4, monas.wy - 22, 8, 22);
    tctx.fillStyle = '#D4AF37';
    tctx.beginPath();
    tctx.arc(monas.wx, monas.wy - 25, 3.2, 0, Math.PI * 2);
    tctx.fill();
  } else if (visualTemplate === 'HERITAGE_CAMPUS') {
    drawIsoDiamond(tctx, 5.8, 5.6, 3.4, 3.0, '#28211A', '#8B5A2B', 0.9);
  } else if (visualTemplate === 'PORT_INDUSTRY') {
    // Surabaya container quay + moored cargo hull in harbor basin
    drawIsoDiamond(tctx, 12.8, 12.4, 2.5, 1.5, '#3B2B22', '#7C2D12', 0.9);
    drawIsoDiamond(tctx, 15.4, 12.4, 1.8, 1.5, '#1E3A5F', '#38BDF8', 0.9);
    drawIsoBox(tctx, 13.1, 12.6, 0.7, 0.45, 9, {
      top: '#DC2626',
      left: '#991B1B',
      right: '#7F1D1D',
      stroke: '#FCA5A5',
    });
    drawIsoBox(tctx, 13.9, 12.6, 0.7, 0.45, 9, {
      top: '#0284C7',
      left: '#0369A1',
      right: '#075985',
      stroke: '#7DD3FC',
    });
    // Cargo ship hull in water apron
    drawIsoBox(tctx, 15.8, 15.6, 2.2, 0.9, 8, {
      top: '#475569',
      left: '#1E293B',
      right: '#0F172A',
      stroke: '#F59E0B',
    });
  } else if (visualTemplate === 'ENERGY_COAST') {
    drawIsoDiamond(tctx, 14.5, 15.2, 2.4, 1.2, '#2B2F36', '#FB923C', 0.9);
  }

  // 2. Boulevard (y=9..10) & Avenue (x=9.5..10.5) + Dock Spur
  drawIsoDiamond(tctx, 1.2, 9.0, 17.4, 1.15, pal.roadFill, pal.roadStroke, 1);
  drawIsoDiamond(tctx, 9.45, 1.4, 1.15, 17.0, pal.roadFill, pal.roadStroke, 1);
  drawIsoDiamond(tctx, 13.8, 9.9, 1.0, 6.2, pal.roadFill, pal.roadStroke, 0.9);

  // Tactical lane dashes
  tctx.save();
  tctx.strokeStyle = pal.dashStroke;
  tctx.setLineDash([8, 8]);
  tctx.lineWidth = 1.2;
  const bStart = isoToWorld(1.5, 9.57);
  const bEnd = isoToWorld(18.4, 9.57);
  tctx.beginPath();
  tctx.moveTo(bStart.wx, bStart.wy);
  tctx.lineTo(bEnd.wx, bEnd.wy);
  tctx.stroke();

  const aStart = isoToWorld(10.02, 1.6);
  const aEnd = isoToWorld(10.02, 18.2);
  tctx.beginPath();
  tctx.moveTo(aStart.wx, aStart.wy);
  tctx.lineTo(aEnd.wx, aEnd.wy);
  tctx.stroke();
  tctx.restore();

  // Regional perimeter corners
  tctx.save();
  tctx.strokeStyle = pal.fenceStroke;
  tctx.lineWidth = 1.1;
  const corners: [number, number][] = [
    [1.2, 1.2],
    [18.8, 1.2],
    [18.8, 18.8],
    [1.2, 18.8],
  ];
  tctx.beginPath();
  corners.forEach(([cx, cy], idx) => {
    const p = isoToWorld(cx, cy);
    if (idx === 0) tctx.moveTo(p.wx, p.wy - 4);
    else tctx.lineTo(p.wx, p.wy - 4);
  });
  tctx.closePath();
  tctx.stroke();
  tctx.restore();

  // Perimeter trees
  const treeCoords: [number, number][] = [
    [2.1, 3.0],
    [2.3, 8.2],
    [2.4, 15.2],
    [7.4, 3.2],
    [13.4, 3.0],
    [18.1, 7.6],
    [7.2, 16.9],
    [12.2, 16.2],
    [3.0, 10.6],
    [17.5, 4.2],
  ];
  for (const [tx, ty] of treeCoords) {
    drawTree(tctx, tx, ty, pal.treeScale);
  }

  return c;
}

function createInitialVehicles(): VehicleActor[] {
  return [
    { axis: 'x', pos: 2.5, laneOffset: 9.3, dir: 1, speed: 1.55, kind: 'tni_jeep' },
    { axis: 'x', pos: 16.5, laneOffset: 9.75, dir: -1, speed: 1.2, kind: 'civil_sedan' },
    { axis: 'y', pos: 4.5, laneOffset: 9.75, dir: 1, speed: 1.15, kind: 'tni_truck' },
    { axis: 'x', pos: 9.0, laneOffset: 9.32, dir: 1, speed: 1.35, kind: 'civil_sedan' },
    { axis: 'y', pos: 13.8, laneOffset: 10.15, dir: -1, speed: 1.25, kind: 'tni_jeep' },
  ];
}

function createInitialNpcs(): NpcActor[] {
  return [
    // Jogging cadets on Samapta track
    {
      x: 3.1,
      y: 5.2,
      waypoints: [
        { x: 3.1, y: 5.2 },
        { x: 5.0, y: 5.2 },
        { x: 5.0, y: 7.0 },
        { x: 3.1, y: 7.0 },
      ],
      wpIdx: 1,
      speed: 1.35,
      color: '#4F6D45',
      phase: 0,
    },
    {
      x: 5.0,
      y: 7.0,
      waypoints: [
        { x: 3.1, y: 5.2 },
        { x: 5.0, y: 5.2 },
        { x: 5.0, y: 7.0 },
        { x: 3.1, y: 7.0 },
      ],
      wpIdx: 3,
      speed: 1.25,
      color: '#5C7C4E',
      phase: 2.1,
    },
    // Markas sentry patrol
    {
      x: 8.8,
      y: 6.9,
      waypoints: [
        { x: 8.8, y: 6.9 },
        { x: 11.4, y: 6.9 },
      ],
      wpIdx: 1,
      speed: 0.65,
      color: '#6B7E55',
      phase: 0.7,
    },
    // Commercial / Bank boulevard pedestrians
    {
      x: 7.4,
      y: 10.4,
      waypoints: [
        { x: 7.4, y: 10.4 },
        { x: 13.0, y: 10.4 },
      ],
      wpIdx: 1,
      speed: 0.75,
      color: '#9CA69B',
      phase: 1.5,
    },
    // Dockyard guard / silhouette
    {
      x: 14.3,
      y: 14.8,
      waypoints: [
        { x: 14.3, y: 14.8 },
        { x: 15.8, y: 14.8 },
      ],
      wpIdx: 1,
      speed: 0.55,
      color: '#7A5448',
      phase: 3.1,
    },
  ];
}

function drawIsoDiamond(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  w: number,
  h: number,
  fill: string,
  stroke?: string,
  lineWidth = 1
) {
  const p0 = isoToWorld(tx, ty);
  const p1 = isoToWorld(tx + w, ty);
  const p2 = isoToWorld(tx + w, ty + h);
  const p3 = isoToWorld(tx, ty + h);

  ctx.beginPath();
  ctx.moveTo(p0.wx, p0.wy);
  ctx.lineTo(p1.wx, p1.wy);
  ctx.lineTo(p2.wx, p2.wy);
  ctx.lineTo(p3.wx, p3.wy);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  w: number,
  h: number,
  heightPx: number,
  colors: { top: string; left: string; right: string; stroke?: string }
) {
  const p0 = isoToWorld(tx, ty); // back
  const p1 = isoToWorld(tx + w, ty); // right
  const p2 = isoToWorld(tx + w, ty + h); // front
  const p3 = isoToWorld(tx, ty + h); // left

  // Left (SW) face: p3 -> p2
  ctx.beginPath();
  ctx.moveTo(p3.wx, p3.wy);
  ctx.lineTo(p2.wx, p2.wy);
  ctx.lineTo(p2.wx, p2.wy - heightPx);
  ctx.lineTo(p3.wx, p3.wy - heightPx);
  ctx.closePath();
  ctx.fillStyle = colors.left;
  ctx.fill();
  if (colors.stroke) {
    ctx.strokeStyle = colors.stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Right (SE) face: p2 -> p1
  ctx.beginPath();
  ctx.moveTo(p2.wx, p2.wy);
  ctx.lineTo(p1.wx, p1.wy);
  ctx.lineTo(p1.wx, p1.wy - heightPx);
  ctx.lineTo(p2.wx, p2.wy - heightPx);
  ctx.closePath();
  ctx.fillStyle = colors.right;
  ctx.fill();
  if (colors.stroke) {
    ctx.strokeStyle = colors.stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Roof / top face
  ctx.beginPath();
  ctx.moveTo(p0.wx, p0.wy - heightPx);
  ctx.lineTo(p1.wx, p1.wy - heightPx);
  ctx.lineTo(p2.wx, p2.wy - heightPx);
  ctx.lineTo(p3.wx, p3.wy - heightPx);
  ctx.closePath();
  ctx.fillStyle = colors.top;
  ctx.fill();
  if (colors.stroke) {
    ctx.strokeStyle = colors.stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawPitchedRoof(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  w: number,
  h: number,
  baseH: number,
  peakH: number,
  colors: { frontSlope: string; sideSlope: string; stroke: string }
) {
  const p0 = isoToWorld(tx, ty);
  const p1 = isoToWorld(tx + w, ty);
  const p2 = isoToWorld(tx + w, ty + h);
  const p3 = isoToWorld(tx, ty + h);
  const rA = isoToWorld(tx + w * 0.22, ty + h * 0.5);
  const rB = isoToWorld(tx + w * 0.78, ty + h * 0.5);

  const ridgeAY = rA.wy - baseH - peakH;
  const ridgeBY = rB.wy - baseH - peakH;

  // Front-left slope (p3 -> p2 -> rB -> rA)
  ctx.beginPath();
  ctx.moveTo(p3.wx, p3.wy - baseH);
  ctx.lineTo(p2.wx, p2.wy - baseH);
  ctx.lineTo(rB.wx, ridgeBY);
  ctx.lineTo(rA.wx, ridgeAY);
  ctx.closePath();
  ctx.fillStyle = colors.frontSlope;
  ctx.fill();
  ctx.strokeStyle = colors.stroke;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Front-right gable (p2 -> p1 -> rB)
  ctx.beginPath();
  ctx.moveTo(p2.wx, p2.wy - baseH);
  ctx.lineTo(p1.wx, p1.wy - baseH);
  ctx.lineTo(rB.wx, ridgeBY);
  ctx.closePath();
  ctx.fillStyle = colors.sideSlope;
  ctx.fill();
  ctx.stroke();

  // Back-right slope (p0 -> p1 -> rB -> rA)
  ctx.beginPath();
  ctx.moveTo(p0.wx, p0.wy - baseH);
  ctx.lineTo(p1.wx, p1.wy - baseH);
  ctx.lineTo(rB.wx, ridgeBY);
  ctx.lineTo(rA.wx, ridgeAY);
  ctx.closePath();
  ctx.fillStyle = colors.sideSlope;
  ctx.fill();
  ctx.stroke();
}

function drawLitWindowsOnFaces(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  w: number,
  h: number,
  wallH: number,
  rows: number,
  cols: number,
  nightFactor: number,
  warmTint = '#FBBF24'
) {
  const p1 = isoToWorld(tx + w, ty);
  const p2 = isoToWorld(tx + w, ty + h);
  const p3 = isoToWorld(tx, ty + h);
  const fill =
    nightFactor > 0.35
      ? `rgba(251, 191, 36, ${0.42 + nightFactor * 0.52})`
      : 'rgba(18, 26, 22, 0.72)';

  for (let r = 0; r < rows; r++) {
    const hFrac = 0.25 + (r / Math.max(1, rows)) * 0.52;
    for (let c = 0; c < cols; c++) {
      const tFrac = (c + 0.5) / cols;
      // Left face (p3 -> p2)
      const lx = p3.wx + (p2.wx - p3.wx) * tFrac;
      const ly = p3.wy + (p2.wy - p3.wy) * tFrac - wallH * hFrac;
      ctx.fillStyle = fill;
      ctx.fillRect(lx - 2.5, ly - 3, 5, 5.5);

      // Right face (p2 -> p1)
      const rx = p2.wx + (p1.wx - p2.wx) * tFrac;
      const ry = p2.wy + (p1.wy - p2.wy) * tFrac - wallH * hFrac;
      ctx.fillStyle = fill;
      ctx.fillRect(rx - 2.5, ry - 3, 5, 5.5);
    }
  }
  if (nightFactor > 0.45) {
    ctx.save();
    ctx.strokeStyle = warmTint;
    ctx.globalAlpha = nightFactor * 0.16;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p3.wx, p3.wy - 4);
    ctx.lineTo(p2.wx, p2.wy - 4);
    ctx.lineTo(p1.wx, p1.wy - 4);
    ctx.stroke();
    ctx.restore();
  }
}

function drawTree(ctx: CanvasRenderingContext2D, tx: number, ty: number, scale = 1) {
  const pos = isoToWorld(tx, ty);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(pos.wx + 3, pos.wy + 2, 8 * scale, 4 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#3B2F23';
  ctx.fillRect(pos.wx - 1.8 * scale, pos.wy - 10 * scale, 3.6 * scale, 10 * scale);

  ctx.fillStyle = '#233824';
  ctx.beginPath();
  ctx.arc(pos.wx, pos.wy - 15 * scale, 9 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2F4A2F';
  ctx.beginPath();
  ctx.arc(pos.wx - 2 * scale, pos.wy - 17 * scale, 6.5 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawStreetLamp(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  nightFactor: number,
  lampGlowSprite: HTMLCanvasElement
) {
  const pos = isoToWorld(tx, ty);
  ctx.strokeStyle = '#3A423A';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(pos.wx, pos.wy);
  ctx.lineTo(pos.wx, pos.wy - 18);
  ctx.lineTo(pos.wx + 4, pos.wy - 19);
  ctx.stroke();

  if (nightFactor > 0.2) {
    ctx.save();
    ctx.globalAlpha = nightFactor;
    ctx.drawImage(lampGlowSprite, pos.wx + 4 - 26, pos.wy - 8 - 26, 52, 52);
    ctx.restore();

    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.arc(pos.wx + 4, pos.wy - 19, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#6B746A';
    ctx.beginPath();
    ctx.arc(pos.wx + 4, pos.wy - 19, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawZoneBuilding(
  ctx: CanvasRenderingContext2D,
  zone: WorldZoneSpec,
  character: CharacterState,
  isHovered: boolean,
  isSelected: boolean,
  nightFactor: number,
  timeSec: number,
  visualTemplate: RegionalCityTemplateId
): { anchorWx: number; anchorWy: number } {
  const { tx, ty, footprintW, footprintH } = zone;
  const center = isoToWorld(tx + footprintW * 0.5, ty + footprintH * 0.5);

  // Subtle selection / hover perimeter glow on ground
  if (isHovered || isSelected) {
    drawIsoDiamond(
      ctx,
      tx - 0.15,
      ty - 0.15,
      footprintW + 0.3,
      footprintH + 0.3,
      isSelected ? 'rgba(212, 175, 55, 0.16)' : 'rgba(212, 175, 55, 0.09)',
      '#D4AF37',
      isSelected ? 2 : 1.4
    );
  }

  let roofTopY = center.wy - 42;

  if (zone.id === 'samapta') {
    // Concrete pad + oval running track + gym pavilion
    drawIsoDiamond(ctx, tx, ty, footprintW, footprintH, '#1F2920', '#394639', 1.2);
    drawIsoDiamond(ctx, tx + 0.2, ty + 0.2, footprintW - 0.4, footprintH - 0.4, '#5B3429', '#8A4F3E', 1);
    drawIsoDiamond(ctx, tx + 0.52, ty + 0.52, footprintW - 1.04, footprintH - 1.04, '#274029', '#4A634A', 1);

    // Gym / Armory Block at back edge of field
    drawIsoBox(ctx, tx + 0.15, ty + 0.15, 1.15, 0.9, 26, {
      top: '#3B4539',
      left: '#2A332A',
      right: '#1E251E',
      stroke: '#4B5749',
    });
    drawLitWindowsOnFaces(ctx, tx + 0.15, ty + 0.15, 1.15, 0.9, 26, 1, 2, nightFactor);

    // Pull-up rig bars
    const rigA = isoToWorld(tx + 1.8, ty + 0.45);
    const rigB = isoToWorld(tx + 2.25, ty + 0.45);
    ctx.strokeStyle = '#9CA69B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rigA.wx, rigA.wy);
    ctx.lineTo(rigA.wx, rigA.wy - 13);
    ctx.lineTo(rigB.wx, rigB.wy - 13);
    ctx.lineTo(rigB.wx, rigB.wy);
    ctx.stroke();

    roofTopY = center.wy - 48;
  } else if (zone.id === 'markas') {
    // Command HQ Plaza + Helipad + 2-tier HQ + Flagpole + Rotating Radar
    drawIsoDiamond(ctx, tx - 0.1, ty - 0.1, footprintW + 0.2, footprintH + 0.2, '#202620', '#5E644A', 1.2);

    // Helipad Circle on right tarmac
    const heli = isoToWorld(tx + 2.35, ty + 1.9);
    ctx.save();
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(heli.wx, heli.wy, 16, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#D4AF37';
    ctx.font = 'bold 9px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('H', heli.wx, heli.wy + 3);
    ctx.restore();

    // Main Command Wing
    drawIsoBox(ctx, tx + 0.2, ty + 0.2, 2.2, 1.5, 36, {
      top: '#3B4234',
      left: '#2B3328',
      right: '#1D241C',
      stroke: '#697057',
    });
    drawLitWindowsOnFaces(ctx, tx + 0.2, ty + 0.2, 2.2, 1.5, 36, 2, 4, nightFactor);

    // Second Command Tier
    drawIsoBox(ctx, tx + 0.55, ty + 0.45, 1.35, 0.9, 54, {
      top: '#4A513E',
      left: '#353C2F',
      right: '#252B21',
      stroke: '#D4AF37',
    });
    drawLitWindowsOnFaces(ctx, tx + 0.55, ty + 0.45, 1.35, 0.9, 54, 1, 3, nightFactor);

    // Rotating Radar Dish
    const radPos = isoToWorld(tx + 0.9, ty + 0.75);
    const radBaseY = radPos.wy - 54;
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(radPos.wx, radBaseY);
    ctx.lineTo(radPos.wx, radBaseY - 12);
    ctx.stroke();
    const dishW = Math.cos(timeSec * 1.4) * 7;
    ctx.beginPath();
    ctx.ellipse(radPos.wx, radBaseY - 13, Math.abs(dishW) + 2, 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#C99A2E';
    ctx.fill();

    // Indonesian Flagpole at HQ entrance
    const flagBase = isoToWorld(tx + 1.5, ty + 2.2);
    ctx.strokeStyle = '#E5E3DC';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(flagBase.wx, flagBase.wy);
    ctx.lineTo(flagBase.wx, flagBase.wy - 30);
    ctx.stroke();
    const wave = Math.sin(timeSec * 4) * 1.5;
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(flagBase.wx + 1, flagBase.wy - 30 + wave * 0.2, 11, 3.5);
    ctx.fillStyle = '#F3F1EB';
    ctx.fillRect(flagBase.wx + 1, flagBase.wy - 26.5 + wave * 0.2, 11, 3.5);

    roofTopY = center.wy - 76;
  } else if (zone.id === 'kampus') {
    drawIsoDiamond(ctx, tx, ty, footprintW, footprintH, '#1F2522', '#3F4B45', 1.2);
    drawIsoBox(ctx, tx + 0.25, ty + 0.25, 2.2, 1.7, 32, {
      top: '#4E3931',
      left: '#3B342E',
      right: '#2A2622',
      stroke: '#6B6258',
    });
    drawPitchedRoof(ctx, tx + 0.22, ty + 0.22, 2.26, 1.76, 32, 15, {
      frontSlope: '#6E382D',
      sideSlope: '#512820',
      stroke: '#8B4D3F',
    });
    drawLitWindowsOnFaces(ctx, tx + 0.25, ty + 0.25, 2.2, 1.7, 32, 2, 4, nightFactor);

    // Academic clock spire
    drawIsoBox(ctx, tx + 1.0, ty + 0.75, 0.55, 0.55, 58, {
      top: '#D4AF37',
      left: '#3D443D',
      right: '#2A302A',
      stroke: '#8A7B4F',
    });

    roofTopY = center.wy - 68;
  } else if (zone.id === 'rumah') {
    const lvl = Math.max(0, Math.min(3, character.homeRenovationLevel ?? 0));
    const wallH = 22 + lvl * 5;
    const roofColor = lvl >= 2 ? '#8B5A2B' : '#6A3A2B';
    drawIsoDiamond(ctx, tx, ty, footprintW, footprintH, '#222B21', '#3E4B3B', 1.1);

    drawIsoBox(ctx, tx + 0.3, ty + 0.35, 1.75 + lvl * 0.1, 1.45 + lvl * 0.08, wallH, {
      top: '#EAE5D9',
      left: '#D2CBB9',
      right: '#ADA593',
      stroke: '#7D7768',
    });
    drawPitchedRoof(ctx, tx + 0.25, ty + 0.3, 1.85 + lvl * 0.1, 1.55 + lvl * 0.08, wallH, 13, {
      frontSlope: roofColor,
      sideSlope: '#4A281D',
      stroke: '#965A43',
    });
    drawLitWindowsOnFaces(ctx, tx + 0.3, ty + 0.35, 1.75, 1.45, wallH, 1, 2, nightFactor);

    roofTopY = center.wy - (wallH + 22);
  } else if (zone.id === 'bisnis') {
    const bizCount = (character.assets ?? []).filter((a) => a.category === 'usaha').length;
    drawIsoDiamond(ctx, tx, ty, footprintW, footprintH, '#23241F', '#4E4A39', 1.1);

    // Shop 1 (Warung / Kafe)
    drawIsoBox(ctx, tx + 0.2, ty + 0.3, 1.1, 1.5, 28, {
      top: '#443E32',
      left: '#332E24',
      right: '#242019',
      stroke: '#7C6D46',
    });
    drawLitWindowsOnFaces(ctx, tx + 0.2, ty + 0.3, 1.1, 1.5, 28, 1, 2, nightFactor);

    // Shop 2 (Logistik / Ruko)
    drawIsoBox(ctx, tx + 1.35, ty + 0.25, 1.05, 1.55, 34 + Math.min(12, bizCount * 4), {
      top: '#3D4438',
      left: '#2E342A',
      right: '#1E231C',
      stroke: '#8D7A43',
    });
    drawLitWindowsOnFaces(ctx, tx + 1.35, ty + 0.25, 1.05, 1.55, 34, 2, 2, nightFactor);

    // Brass-gold commercial awning stripe
    const awnA = isoToWorld(tx + 0.2, ty + 1.82);
    const awnB = isoToWorld(tx + 1.3, ty + 1.82);
    ctx.strokeStyle = visualTemplate === 'HIGHLAND_TECH' ? '#2DD4BF' : '#D4AF37';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(awnA.wx, awnA.wy - 12);
    ctx.lineTo(awnB.wx, awnB.wy - 12);
    ctx.stroke();

    roofTopY = center.wy - 48;
  } else if (zone.id === 'bank') {
    const metroTall = visualTemplate === 'METRO_FINANCE' ? 16 : 0;
    drawIsoDiamond(ctx, tx, ty, footprintW, footprintH, '#212523', '#6D613B', 1.2);
    // Classical Bank Nusantara Limestone Tower (taller glass spire in Metro Finance)
    drawIsoBox(ctx, tx + 0.25, ty + 0.25, 2.1, 1.8, 46 + metroTall, {
      top: visualTemplate === 'METRO_FINANCE' ? '#94A3B8' : '#C7B88B',
      left: visualTemplate === 'METRO_FINANCE' ? '#475569' : '#9D937B',
      right: visualTemplate === 'METRO_FINANCE' ? '#334155' : '#766E5B',
      stroke: '#D4AF37',
    });
    drawLitWindowsOnFaces(ctx, tx + 0.25, ty + 0.25, 2.1, 1.8, 46 + metroTall, 3, 3, nightFactor);
    // Upper Vault Crown
    drawIsoBox(ctx, tx + 0.65, ty + 0.6, 1.3, 1.1, 58 + metroTall, {
      top: '#D4AF37',
      left: '#6B634E',
      right: '#4E4838',
      stroke: '#D4AF37',
    });

    roofTopY = center.wy - (68 + metroTall);
  } else if (zone.id === 'bayangan') {
    // Dark Dockyard Warehouse & Harbor Crane
    drawIsoDiamond(ctx, tx, ty, footprintW, footprintH, '#16171A', '#5E2323', 1.2);
    drawIsoBox(ctx, tx + 0.2, ty + 0.2, 1.75, 1.4, 27, {
      top: '#242228',
      left: '#1B1A1F',
      right: '#121215',
      stroke: '#5C3A3A',
    });
    // Dim red/amber underworld lantern
    const lan = isoToWorld(tx + 0.25, ty + 1.65);
    ctx.fillStyle = nightFactor > 0.2 ? '#EF4444' : '#7F1D1D';
    ctx.beginPath();
    ctx.arc(lan.wx, lan.wy - 14, 3, 0, Math.PI * 2);
    ctx.fill();

    // Harbor Crane Silhouette (double gantry boom in PORT_INDUSTRY)
    const crBase = isoToWorld(tx + 2.25, ty + 1.6);
    ctx.strokeStyle = visualTemplate === 'PORT_INDUSTRY' ? '#F59E0B' : '#6B5546';
    ctx.lineWidth = visualTemplate === 'PORT_INDUSTRY' ? 2.4 : 2;
    ctx.beginPath();
    ctx.moveTo(crBase.wx, crBase.wy);
    ctx.lineTo(crBase.wx, crBase.wy - 40);
    ctx.lineTo(crBase.wx + 22, crBase.wy - 48);
    ctx.stroke();

    if (visualTemplate === 'PORT_INDUSTRY') {
      drawIsoBox(ctx, tx + 2.0, ty + 0.35, 0.75, 0.55, 14, {
        top: '#D97706',
        left: '#B45309',
        right: '#92400E',
        stroke: '#FDE68A',
      });
    }

    roofTopY = center.wy - 48;
  }

  return { anchorWx: center.wx, anchorWy: roofTopY };
}

function drawBubbleIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  type: BubbleIconType,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;

  if (type === 'alert') {
    ctx.font = 'bold 12px Oswald, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', x, y + 0.5);
  } else if (type === 'barbell') {
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x + 5, y);
    ctx.stroke();
    ctx.fillRect(x - 7, y - 3, 2.5, 6);
    ctx.fillRect(x + 4.5, y - 3, 2.5, 6);
  } else if (type === 'book') {
    ctx.strokeRect(x - 5, y - 4, 10, 8);
    ctx.beginPath();
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x, y + 4);
    ctx.stroke();
  } else if (type === 'paperwork') {
    ctx.strokeRect(x - 4, y - 5, 8, 10);
    ctx.beginPath();
    ctx.moveTo(x - 2, y - 2);
    ctx.lineTo(x + 2, y - 2);
    ctx.moveTo(x - 2, y + 1);
    ctx.lineTo(x + 2, y + 1);
    ctx.stroke();
  } else if (type === 'home') {
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x, y - 5);
    ctx.lineTo(x + 5, y);
    ctx.lineTo(x + 4, y);
    ctx.lineTo(x + 4, y + 5);
    ctx.lineTo(x - 4, y + 5);
    ctx.lineTo(x - 4, y);
    ctx.closePath();
    ctx.stroke();
  } else if (type === 'coin' || type === 'bank') {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 7px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Rp', x, y + 0.5);
  } else {
    // shadow
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlayerAvatar(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  character: CharacterState,
  isMoving: boolean,
  timeSec: number,
  transportMode: TransportModeId
) {
  const pos = isoToWorld(gx, gy);
  const bob =
    transportMode === 'mobil_pribadi' || transportMode === 'kendaraan_dinas'
      ? isMoving
        ? Math.sin(timeSec * 16) * 0.5
        : 0
      : isMoving
      ? Math.abs(Math.sin(timeSec * 12)) * 3.2
      : Math.sin(timeSec * 2.5) * 0.8;
  const isSoldier = character.rankOrder >= 0 && character.track !== 'SIPIL';
  const isPrisoner = Boolean(character.prisonState);

  const tunicColor = isPrisoner
    ? '#C2410C'
    : character.matra === 'AL'
    ? '#1E3A5F'
    : character.matra === 'AU'
    ? '#253D5B'
    : isSoldier
    ? '#3D5233'
    : '#475569';

  const capColor = isPrisoner
    ? '#7C2D12'
    : isSoldier
    ? '#1B2A1E'
    : '#1E293B';

  ctx.save();
  // Ground shadow & brass beacon ring
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(pos.wx, pos.wy + 1, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(pos.wx, pos.wy + 1, 11, 5.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (isMoving && (transportMode === 'mobil_pribadi' || transportMode === 'kendaraan_dinas')) {
    // Draw personal car or military jeep beneath player marker
    ctx.fillStyle = transportMode === 'kendaraan_dinas' ? '#3F5537' : '#64748B';
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(pos.wx - 9, pos.wy - 9 - bob, 18, 9, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(pos.wx - 5, pos.wy - 8 - bob, 10, 4);
    ctx.restore();
    return;
  }

  if (isMoving && (transportMode === 'sepeda' || transportMode === 'sepeda_motor')) {
    // Sleek two-wheeler silhouette while riding
    ctx.strokeStyle = transportMode === 'sepeda_motor' ? '#D4AF37' : '#9CA69B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(pos.wx - 5, pos.wy - 2, 2.6, 0, Math.PI * 2);
    ctx.arc(pos.wx + 5, pos.wy - 2, 2.6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Legs
  const stride = isMoving ? Math.sin(timeSec * 12) * 2.5 : 0;
  ctx.strokeStyle = '#1C221C';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(pos.wx - 2, pos.wy - 7 - bob);
  ctx.lineTo(pos.wx - 2 - stride * 0.4, pos.wy - bob);
  ctx.moveTo(pos.wx + 2, pos.wy - 7 - bob);
  ctx.lineTo(pos.wx + 2 + stride * 0.4, pos.wy - bob);
  ctx.stroke();

  // Torso
  ctx.fillStyle = tunicColor;
  ctx.fillRect(pos.wx - 4.5, pos.wy - 17 - bob, 9, 10);
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(pos.wx - 4.5, pos.wy - 17 - bob, 9, 10);

  // Head
  ctx.fillStyle = '#D9B18E';
  ctx.beginPath();
  ctx.arc(pos.wx, pos.wy - 21 - bob, 4, 0, Math.PI * 2);
  ctx.fill();

  // Beret / Cap
  ctx.fillStyle = capColor;
  ctx.beginPath();
  ctx.ellipse(pos.wx + 0.5, pos.wy - 24 - bob, 4.6, 2.2, -0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export const TacticalWorldCanvas = forwardRef<TacticalWorldCanvasHandle, TacticalWorldCanvasProps>(
  function TacticalWorldCanvas(
    {
      character,
      activeZone,
      avatarTargetZone,
      travelTrip = null,
      visualQuality = 'TINGGI',
      paused = false,
      bubbles,
      floatingPopups,
      onSelectZone,
      onArriveAtZone,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const bubbleBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

    const camRef = useRef<CameraState>({
      x: DEFAULT_CENTER.wx,
      y: DEFAULT_CENTER.wy,
      zoom: DEFAULT_ZOOM,
      targetX: DEFAULT_CENTER.wx,
      targetY: DEFAULT_CENTER.wy,
      targetZoom: DEFAULT_ZOOM,
    });

    const initialMarkas = getZoneSpec('markas');
    const avatarRef = useRef<{
      x: number;
      y: number;
      route: GridPoint[];
      currentTargetZone: MapZoneId;
      isMoving: boolean;
    }>({
      x: initialMarkas.doorX,
      y: initialMarkas.doorY,
      route: [],
      currentTargetZone: 'markas',
      isMoving: false,
    });

    const vehiclesRef = useRef<VehicleActor[]>(createInitialVehicles());
    const npcsRef = useRef<NpcActor[]>(createInitialNpcs());
    const popupsAnimRef = useRef<ActivePopupAnim[]>([]);
    const seenPopupIdsRef = useRef<Set<string>>(new Set());
    const rainDropsRef = useRef<RainDrop[]>(
      Array.from({ length: 85 }, () => ({
        x: Math.random() * 1400,
        y: Math.random() * 800,
        len: 10 + Math.random() * 12,
        speed: 420 + Math.random() * 220,
      }))
    );

    const hoveredZoneRef = useRef<MapZoneId | null>(null);
    const dragRef = useRef<{
      active: boolean;
      moved: boolean;
      startX: number;
      startY: number;
      camStartX: number;
      camStartY: number;
    }>({
      active: false,
      moved: false,
      startX: 0,
      startY: 0,
      camStartX: DEFAULT_CENTER.wx,
      camStartY: DEFAULT_CENTER.wy,
    });

    const latestPropsRef = useRef({
      character,
      activeZone,
      travelTrip,
      visualQuality,
      paused,
      bubbles,
      onSelectZone,
      onArriveAtZone,
    });
    latestPropsRef.current = {
      character,
      activeZone,
      travelTrip,
      visualQuality,
      paused,
      bubbles,
      onSelectZone,
      onArriveAtZone,
    };

    const pendingArrivalZoneRef = useRef<MapZoneId | null>(null);
    const travelSpeedRef = useRef<number>(6.2);
    const terrainCacheRef = useRef<Partial<Record<RegionalCityTemplateId, HTMLCanvasElement>>>({});
    const telemetryAccRef = useRef<{ minFps: number; maxFps: number; frameMsSum: number; count: number }>({
      minFps: 24,
      maxFps: 24,
      frameMsSum: 0,
      count: 0,
    });
    const telemetryRef = useRef<CanvasTelemetrySnapshot>({
      fps: 24,
      minFps: 24,
      maxFps: 24,
      lastFrameMs: 16,
      avgFrameMs: 16,
      activeVehicles: 0,
      activeNpcs: 0,
    });

    // Route avatar whenever travelTrip or avatarTargetZone changes
    useEffect(() => {
      if (travelTrip && travelTrip.route.length > 0) {
        avatarRef.current.currentTargetZone = travelTrip.toZoneId;
        avatarRef.current.route = [...travelTrip.route];
        avatarRef.current.isMoving = true;
        travelSpeedRef.current = travelTrip.transport.tilesPerSecond;
        pendingArrivalZoneRef.current = travelTrip.toZoneId;
      } else if (avatarRef.current.currentTargetZone !== avatarTargetZone) {
        avatarRef.current.currentTargetZone = avatarTargetZone;
        avatarRef.current.route = computeMapRoute(
          { x: avatarRef.current.x, y: avatarRef.current.y },
          avatarTargetZone
        );
        avatarRef.current.isMoving = avatarRef.current.route.length > 0;
        travelSpeedRef.current = resolvePlayerTransportMode(character).tilesPerSecond;
      }
    }, [avatarTargetZone, travelTrip, character]);

    // Queue newly spawned floating delta numbers
    useEffect(() => {
      floatingPopups.forEach((p, idx) => {
        if (seenPopupIdsRef.current.has(p.id)) return;
        seenPopupIdsRef.current.add(p.id);
        const zone = getZoneSpec(p.zoneId);
        const w = isoToWorld(zone.tx + zone.footprintW * 0.5, zone.ty + zone.footprintH * 0.5);
        popupsAnimRef.current.push({
          id: p.id,
          wx: w.wx + (idx % 2 === 0 ? -12 : 14),
          wy: w.wy - 64 - idx * 14,
          text: p.text,
          tone: p.tone,
          age: 0,
          duration: 1.75,
        });
      });
    }, [floatingPopups]);

    useImperativeHandle(ref, () => ({
      focusZone(zoneId: MapZoneId, targetZoom = 1.18) {
        const spec = getZoneSpec(zoneId);
        const pos = isoToWorld(spec.tx + spec.footprintW * 0.5, spec.ty + spec.footprintH * 0.5);
        camRef.current.targetX = pos.wx;
        camRef.current.targetY = pos.wy - 22;
        camRef.current.targetZoom = Math.max(0.75, Math.min(1.65, targetZoom));
      },
      focusOverview() {
        camRef.current.targetX = DEFAULT_CENTER.wx;
        camRef.current.targetY = DEFAULT_CENTER.wy;
        camRef.current.targetZoom = DEFAULT_ZOOM;
      },
      zoomBy(delta: number) {
        camRef.current.targetZoom = Math.max(
          0.68,
          Math.min(1.75, camRef.current.targetZoom + delta)
        );
      },
      getAvatarPosition() {
        return { x: avatarRef.current.x, y: avatarRef.current.y };
      },
      rushTravel() {
        const av = avatarRef.current;
        if (av.route.length > 0) {
          const dest = av.route[av.route.length - 1]!;
          av.x = dest.x;
          av.y = dest.y;
          av.route = [];
          av.isMoving = false;
        }
        const pendingZone = pendingArrivalZoneRef.current;
        if (pendingZone) {
          pendingArrivalZoneRef.current = null;
          latestPropsRef.current.onArriveAtZone?.(pendingZone);
        }
      },
      getTelemetry() {
        return telemetryRef.current;
      },
    }));

    // Main ResizeObserver + requestAnimationFrame Canvas2D Loop
    useEffect(() => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const lampGlowSprite = createLampGlowSprite();
      const getTerrainForTemplate = (tplId: RegionalCityTemplateId): HTMLCanvasElement => {
        if (!terrainCacheRef.current[tplId]) {
          terrainCacheRef.current[tplId] = createStaticTerrainCanvas(tplId);
        }
        return terrainCacheRef.current[tplId]!;
      };

      let width = container.clientWidth || 1280;
      let height = container.clientHeight || 720;

      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
        width = Math.max(320, container.clientWidth);
        height = Math.max(320, container.clientHeight);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(container);

      let lastTime = performance.now();
      let rafId = 0;
      let timerId = 0;
      let disposed = false;

      const scheduleNext = () => {
        if (disposed) return;
        const {
          visualQuality: q = 'TINGGI',
          paused: isPaused,
          travelTrip: activeTrip,
        } = latestPropsRef.current;
        const camMoving =
          Math.abs(camRef.current.x - camRef.current.targetX) > 0.5 ||
          Math.abs(camRef.current.y - camRef.current.targetY) > 0.5 ||
          Math.abs(camRef.current.zoom - camRef.current.targetZoom) > 0.005;
        const activeAnim =
          Boolean(activeTrip) ||
          avatarRef.current.isMoving ||
          popupsAnimRef.current.length > 0 ||
          camMoving;
        const delayMs =
          typeof document !== 'undefined' && document.hidden
            ? 600
            : isPaused && !activeAnim
            ? 280
            : q === 'HEMAT'
            ? 70
            : 42;
        timerId = window.setTimeout(() => {
          if (!disposed) {
            rafId = requestAnimationFrame(renderFrame);
          }
        }, delayMs);
      };

      const renderFrame = (now: number) => {
        if (disposed) return;
        if (typeof document !== 'undefined' && document.hidden) {
          lastTime = now;
          scheduleNext();
          return;
        }

        const rawDt = (now - lastTime) / 1000;
        lastTime = now;
        const dt = Math.min(Math.max(rawDt, 0.001), 0.08);
        const timeSec = now / 1000;

        const {
          character: char,
          activeZone: selZone,
          bubbles: curBubbles,
          visualQuality: curQuality = 'TINGGI',
        } = latestPropsRef.current;
        const cam = camRef.current;

        // Smooth camera interpolation when not dragging
        if (!dragRef.current.active) {
          const lerpAmt = 1 - Math.exp(-8 * dt);
          cam.x += (cam.targetX - cam.x) * lerpAmt;
          cam.y += (cam.targetY - cam.y) * lerpAmt;
          cam.zoom += (cam.targetZoom - cam.zoom) * lerpAmt;
        }

        // Update player avatar along route
        const av = avatarRef.current;
        if (av.route.length > 0) {
          const nextWp = av.route[0]!;
          const dx = nextWp.x - av.x;
          const dy = nextWp.y - av.y;
          const dist = Math.hypot(dx, dy);
          const moveStep = travelSpeedRef.current * dt;
          if (dist <= moveStep) {
            av.x = nextWp.x;
            av.y = nextWp.y;
            av.route.shift();
            av.isMoving = av.route.length > 0;
            if (!av.isMoving && pendingArrivalZoneRef.current) {
              const arrivedZone = pendingArrivalZoneRef.current;
              pendingArrivalZoneRef.current = null;
              latestPropsRef.current.onArriveAtZone?.(arrivedZone);
            }
          } else {
            av.x += (dx / dist) * moveStep;
            av.y += (dy / dist) * moveStep;
            av.isMoving = true;
          }
        } else {
          av.isMoving = false;
          if (pendingArrivalZoneRef.current) {
            const arrivedZone = pendingArrivalZoneRef.current;
            pendingArrivalZoneRef.current = null;
            latestPropsRef.current.onArriveAtZone?.(arrivedZone);
          }
        }

        // Update vehicles
        for (const v of vehiclesRef.current) {
          v.pos += v.dir * v.speed * dt;
          if (v.pos > 18.8) v.pos = 1.2;
          if (v.pos < 1.2) v.pos = 18.8;
        }

        // Update ambient NPCs
        for (const npc of npcsRef.current) {
          const wp = npc.waypoints[npc.wpIdx]!;
          const dx = wp.x - npc.x;
          const dy = wp.y - npc.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= npc.speed * dt) {
            npc.x = wp.x;
            npc.y = wp.y;
            npc.wpIdx = (npc.wpIdx + 1) % npc.waypoints.length;
          } else {
            npc.x += (dx / dist) * npc.speed * dt;
            npc.y += (dy / dist) * npc.speed * dt;
          }
        }

        // Update floating delta popups
        popupsAnimRef.current = popupsAnimRef.current.filter((p) => {
          p.age += dt;
          return p.age < p.duration;
        });

        // Compute Day/Night Cycle from simClock.hour
        const hour = char.simClock?.hour ?? 8;
        const minute = char.simClock?.minute ?? 0;
        const hFloat = hour + minute / 60;
        let nightFactor = 0;
        if (hFloat >= 19 || hFloat < 5) nightFactor = 1;
        else if (hFloat >= 17 && hFloat < 19) nightFactor = (hFloat - 17) / 2;
        else if (hFloat >= 5 && hFloat < 7) nightFactor = 1 - (hFloat - 5) / 2;

        const duskFactor =
          hFloat >= 16.5 && hFloat <= 18.8
            ? Math.sin(((hFloat - 16.5) / 2.3) * Math.PI)
            : 0;

        const activeRegionId =
          char.locationProfile?.currentLocation ?? char.domicile ?? 'Magelang';
        const activeVisualTemplate: RegionalCityTemplateId =
          REGION_TEMPLATES[activeRegionId]?.visualTemplate ?? 'GARRISON';

        // Clear background with template-tinted radial horizon instead of flat black void
        const bgGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.45,
          40,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.78
        );
        const outerVoid = nightFactor > 0.5 ? '#0B0E0D' : '#0E130F';
        const horizonGlow =
          activeVisualTemplate === 'PORT_INDUSTRY' || activeVisualTemplate === 'ENERGY_COAST'
            ? nightFactor > 0.5
              ? '#111C24'
              : '#16252F'
            : activeVisualTemplate === 'METRO_FINANCE'
            ? nightFactor > 0.5
              ? '#14171F'
              : '#1C222D'
            : activeVisualTemplate === 'HERITAGE_CAMPUS'
            ? nightFactor > 0.5
              ? '#181410'
              : '#221C16'
            : nightFactor > 0.5
            ? '#101612'
            : '#182219';
        bgGrad.addColorStop(0, horizonGlow);
        bgGrad.addColorStop(1, outerVoid);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);

        // Enter world-space camera transform
        ctx.save();
        ctx.translate(width / 2, height / 2);
        ctx.scale(cam.zoom, cam.zoom);
        ctx.translate(-cam.x, -cam.y);

        // Subtle outer topographic contour lines around the district island
        if (curQuality !== 'HEMAT') {
          ctx.save();
          ctx.strokeStyle = 'rgba(212, 175, 55, 0.045)';
          ctx.lineWidth = 1;
          for (const pad of [1.2, 2.4, 3.8]) {
            const c0 = isoToWorld(1 - pad, 1 - pad);
            const c1 = isoToWorld(19 + pad, 1 - pad);
            const c2 = isoToWorld(19 + pad, 19 + pad);
            const c3 = isoToWorld(1 - pad, 19 + pad);
            ctx.beginPath();
            ctx.moveTo(c0.wx, c0.wy);
            ctx.lineTo(c1.wx, c1.wy);
            ctx.lineTo(c2.wx, c2.wy);
            ctx.lineTo(c3.wx, c3.wy);
            ctx.closePath();
            ctx.stroke();
          }
          ctx.restore();
        }

        // 1 & 2. Blit pre-baked static Regional terrain, roads, lane dashes, and perimeter trees
        const terrainCanvas = getTerrainForTemplate(activeVisualTemplate);
        ctx.drawImage(
          terrainCanvas,
          TERRAIN_ORIGIN_X,
          TERRAIN_ORIGIN_Y,
          TERRAIN_W,
          TERRAIN_H
        );

        // Animated water shimmer lines in Dockyard harbor (high quality only)
        if (curQuality !== 'HEMAT') {
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.16)';
          ctx.lineWidth = 1;
          for (let w = 0; w < 5; w++) {
            const shimmer = Math.sin(timeSec * 1.4 + w) * 6;
            const wp = isoToWorld(15.0 + w * 0.7, 16.0 + (w % 2) * 1.3);
            ctx.beginPath();
            ctx.moveTo(wp.wx - 12 + shimmer, wp.wy);
            ctx.lineTo(wp.wx + 12 + shimmer, wp.wy);
            ctx.stroke();
          }
        }

        // Active travel dashed brass route path ahead of player avatar
        if (av.route.length > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(212, 175, 55, 0.75)';
          ctx.setLineDash([5, 5]);
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          const startW = isoToWorld(av.x, av.y);
          ctx.moveTo(startW.wx, startW.wy);
          for (const wp of av.route) {
            const p = isoToWorld(wp.x, wp.y);
            ctx.lineTo(p.wx, p.wy);
          }
          ctx.stroke();
          ctx.restore();
        }

        // 3. Vehicles along Boulevard & Avenue (density reflects Macro Economy phase + Rush Hour)
        const macroPhase = char.macroEconomy?.phase ?? 'EXPANSION';
        const isRushHour = (hour >= 7 && hour <= 9) || (hour >= 16 && hour <= 18);
        const isLateNight = hour >= 0 && hour < 5;
        const baseMacroRatio =
          macroPhase === 'RECESSION'
            ? 0.45
            : macroPhase === 'SLOWDOWN'
            ? 0.65
            : macroPhase === 'PROSPERITY'
            ? 1.0
            : 0.85;
        const timeMultiplier = isLateNight ? 0.3 : isRushHour ? 1.15 : 0.85;
        const activityRatio = Math.min(1, baseMacroRatio * timeMultiplier);
        const maxVehicles = Math.max(1, Math.round(vehiclesRef.current.length * activityRatio));
        for (let vi = 0; vi < maxVehicles; vi++) {
          const v = vehiclesRef.current[vi]!;
          const vx = v.axis === 'x' ? v.pos : v.laneOffset;
          const vy = v.axis === 'x' ? v.laneOffset : v.pos;
          const p = isoToWorld(vx, vy);
          ctx.save();
          ctx.fillStyle =
            v.kind === 'tni_jeep'
              ? '#495D3F'
              : v.kind === 'tni_truck'
              ? '#3A4A33'
              : '#6B7280';
          ctx.strokeStyle = '#111512';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(p.wx - 7, p.wy - 6, 14, 7, 2);
          ctx.fill();
          ctx.stroke();

          if (nightFactor > 0.25 && curQuality !== 'HEMAT') {
            ctx.fillStyle = `rgba(253, 224, 71, ${0.42 * nightFactor})`;
            const beamDx = v.axis === 'x' ? 14 * v.dir : -12 * v.dir;
            const beamDy = v.axis === 'x' ? 7 * v.dir : 6 * v.dir;
            ctx.beginPath();
            ctx.moveTo(p.wx, p.wy - 2);
            ctx.lineTo(p.wx + beamDx - 4, p.wy + beamDy - 3);
            ctx.lineTo(p.wx + beamDx + 4, p.wy + beamDy + 3);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // 4. Depth-sorted 7 Interactive Buildings
        const sortedZones = [...WORLD_ZONES].sort(
          (a, b) => a.tx + a.ty - (b.tx + b.ty)
        );
        const anchors: Record<MapZoneId, { wx: number; wy: number }> = {} as Record<
          MapZoneId,
          { wx: number; wy: number }
        >;

        for (const zone of sortedZones) {
          const { anchorWx, anchorWy } = drawZoneBuilding(
            ctx,
            zone,
            char,
            hoveredZoneRef.current === zone.id,
            selZone === zone.id,
            nightFactor,
            timeSec,
            activeVisualTemplate
          );
          anchors[zone.id] = { wx: anchorWx, wy: anchorWy };
        }

        // 4b. State- & Time-Driven Living Society Micro-Activities (skipped in HEMAT)
        if (curQuality !== 'HEMAT') {
          // Morning Apel Formation at Markas (06:00 - 08:00)
          if (hour >= 6 && hour < 8) {
            const markasZone = getZoneSpec('markas');
            for (let r = 0; r < 2; r++) {
              for (let c = 0; c < 3; c++) {
                const mp = isoToWorld(
                  markasZone.tx + 1.82 + c * 0.24,
                  markasZone.ty + 2.08 + r * 0.24
                );
                ctx.fillStyle = '#4B6342';
                ctx.fillRect(mp.wx - 2, mp.wy - 8, 4, 6);
                ctx.fillStyle = '#D9B18E';
                ctx.beginPath();
                ctx.arc(mp.wx, mp.wy - 10, 1.8, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }

          // Daytime Shoppers in Distrik Bisnis (07:00 - 20:00)
          if (hour >= 7 && hour < 20) {
            const bizZone = getZoneSpec('bisnis');
            for (let s = 0; s < 2; s++) {
              const sway = Math.sin(timeSec * 1.8 + s * 2.2) * 0.12;
              const sp = isoToWorld(bizZone.tx + 0.55 + s * 0.75 + sway, bizZone.ty + 2.02);
              ctx.fillStyle = s === 0 ? '#94A3B8' : '#CBD5E1';
              ctx.fillRect(sp.wx - 2, sp.wy - 8, 4, 6);
              ctx.fillStyle = '#D9B18E';
              ctx.beginPath();
              ctx.arc(sp.wx, sp.wy - 10, 1.8, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Evening Family Porch Warmth at Rumah (17:00 - 21:00) when family > 2
          if (hour >= 17 && hour < 21 && char.family.length > 2) {
            const homeZone = getZoneSpec('rumah');
            const hp = isoToWorld(homeZone.tx + 1.1, homeZone.ty + 2.05);
            ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
            ctx.beginPath();
            ctx.ellipse(hp.wx, hp.wy - 3, 14, 7, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 5. Ambient NPCs (scaled softly with macro activity & routine)
        const activeNpcsList = npcsRef.current;
        const maxNpcs = Math.max(
          isLateNight ? 2 : 3,
          Math.round(activeNpcsList.length * Math.max(0.55, activityRatio))
        );
        for (let ni = 0; ni < maxNpcs; ni++) {
          const npc = activeNpcsList[ni]!;
          const p = isoToWorld(npc.x, npc.y);
          const bob = Math.abs(Math.sin(timeSec * 6 + npc.phase)) * 1.5;
          if (curQuality !== 'HEMAT') {
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.beginPath();
            ctx.ellipse(p.wx, p.wy, 4.5, 2.2, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = npc.color;
          ctx.fillRect(p.wx - 2.5, p.wy - 11 - bob, 5, 8);
          ctx.fillStyle = '#D9B18E';
          ctx.beginPath();
          ctx.arc(p.wx, p.wy - 13 - bob, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // 6. Player Avatar with active transport mode
        const activeTransport = resolvePlayerTransportMode(char).id;
        drawPlayerAvatar(ctx, av.x, av.y, char, av.isMoving, timeSec, activeTransport);

        // 7. Streetlamps along Boulevard & Avenue
        const lampPoints: [number, number][] = [
          [4.2, 8.9],
          [7.4, 8.9],
          [11.4, 8.9],
          [14.8, 8.9],
          [9.3, 5.2],
          [9.3, 12.6],
          [13.6, 13.5],
        ];
        for (const [lx, ly] of lampPoints) {
          drawStreetLamp(
            ctx,
            lx,
            ly,
            curQuality === 'HEMAT' ? 0 : nightFactor,
            lampGlowSprite
          );
        }

        // 8. World-space Floating Action Bubbles & Sync DOM Interactive Hotspots
        for (const zone of WORLD_ZONES) {
          const bubble = curBubbles.find((b) => b.zoneId === zone.id);
          const anchor = anchors[zone.id];
          const btnEl = bubbleBtnRefs.current[zone.id];
          if (!anchor) continue;

          const bobOffset = Math.sin(timeSec * 2.6 + zone.tx) * 2.5;
          const bx = anchor.wx;
          const by = anchor.wy - 12 + bobOffset;

          // Sync lightweight DOM button position right over the bubble/roof for exact clickable accessibility
          if (btnEl) {
            const screenX = Math.round((bx - cam.x) * cam.zoom + width / 2);
            const screenY = Math.round((anchor.wy - 12 - cam.y) * cam.zoom + height / 2);
            const visibleOnCanvas =
              screenX > 28 && screenX < width - 28 && screenY > 18 && screenY < height - 56;
            const posKey = `${screenX},${screenY},${visibleOnCanvas ? 1 : 0}`;
            if (btnEl.dataset.posKey !== posKey) {
              btnEl.dataset.posKey = posKey;
              btnEl.style.transform = `translate3d(${screenX}px, ${screenY}px, 0) translate(-50%, -50%)`;
              btnEl.style.opacity = visibleOnCanvas ? '1' : '0';
              btnEl.style.pointerEvents = visibleOnCanvas ? 'auto' : 'none';
            }
          }

          if (!bubble || !bubble.visible) continue;

          const isClosed = bubble.isOpen === false;
          const baseBadge = bubble.badgeText ?? zone.shortLabel;
          const labelText = isClosed ? `${baseBadge} (Tutup)` : baseBadge;
          ctx.save();
          ctx.font = 'bold 10px JetBrains Mono, monospace';
          const textW = ctx.measureText(labelText).width;
          const pillW = Math.max(66, textW + 28);
          const pillH = 22;

          // Connector stem
          ctx.strokeStyle = bubble.urgent ? '#EF4444' : isClosed ? '#6B726A' : '#D4AF37';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(bx, by + pillH * 0.5);
          ctx.lineTo(bx, by + pillH * 0.5 + 8);
          ctx.stroke();

          // Dark-charcoal + Brass-Gold / Alert-Red Crisp Frame
          ctx.fillStyle = bubble.urgent ? '#261111' : isClosed ? '#171917' : '#111512';
          ctx.strokeStyle = bubble.urgent
            ? '#EF4444'
            : selZone === zone.id
            ? '#FDE047'
            : isClosed
            ? '#6B726A'
            : '#D4AF37';
          ctx.lineWidth = selZone === zone.id || bubble.urgent ? 1.8 : 1.3;
          ctx.beginPath();
          ctx.roundRect(bx - pillW / 2, by - pillH / 2, pillW, pillH, 4);
          ctx.fill();
          ctx.stroke();

          drawBubbleIcon(
            ctx,
            bx - pillW / 2 + 11,
            by,
            bubble.iconType,
            bubble.urgent ? '#F87171' : isClosed ? '#9CA69B' : '#D4AF37'
          );

          ctx.fillStyle = bubble.urgent ? '#FCA5A5' : isClosed ? '#9CA69B' : '#EAE5D9';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(labelText, bx - pillW / 2 + 21, by + 0.5);
          ctx.restore();
        }

        // 9. Animated Floating Delta Popups (+Rp / +Fisik / -Lelah)
        for (const p of popupsAnimRef.current) {
          const progress = p.age / p.duration;
          const alpha = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;
          const yRise = p.wy - progress * 34;

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          ctx.font = 'bold 11px JetBrains Mono, monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#0D100D';
          ctx.fillText(p.text, p.wx + 1, yRise + 1);
          ctx.fillStyle =
            p.tone === 'green' ? '#4ADE80' : p.tone === 'red' ? '#F87171' : '#FBBF24';
          ctx.fillText(p.text, p.wx, yRise);
          ctx.restore();
        }

        ctx.restore(); // Exit world-space transform

        // 10. Screen-space Atmospheric Day/Night & Weather Overlay
        if (duskFactor > 0.05) {
          ctx.fillStyle = `rgba(180, 95, 25, ${duskFactor * 0.14})`;
          ctx.fillRect(0, 0, width, height);
        }
        if (nightFactor > 0.05) {
          ctx.fillStyle = `rgba(7, 11, 18, ${nightFactor * 0.34})`;
          ctx.fillRect(0, 0, width, height);
        }

        const weather = char.simClock?.weather ?? 'Cerah';
        if (curQuality !== 'HEMAT' && (weather === 'Hujan Lebat' || weather === 'Badai')) {
          ctx.save();
          ctx.strokeStyle =
            weather === 'Badai'
              ? 'rgba(186, 230, 253, 0.28)'
              : 'rgba(186, 230, 253, 0.18)';
          ctx.lineWidth = 1;
          for (const drop of rainDropsRef.current) {
            drop.x -= drop.speed * 0.18 * dt;
            drop.y += drop.speed * dt;
            if (drop.y > height) {
              drop.y = -20;
              drop.x = Math.random() * (width + 120);
            }
            ctx.beginPath();
            ctx.moveTo(drop.x, drop.y);
            ctx.lineTo(drop.x - 3, drop.y + drop.len);
            ctx.stroke();
          }
          ctx.restore();
        } else if (weather === 'Kabut Pagi') {
          ctx.fillStyle = 'rgba(205, 215, 210, 0.07)';
          ctx.fillRect(0, 0, width, height);
        }

        const frameElapsedMs = performance.now() - now;
        const instantFps = Math.round(1 / Math.max(rawDt, 0.016));
        const acc = telemetryAccRef.current;
        if (acc.count === 0) {
          acc.minFps = instantFps;
          acc.maxFps = instantFps;
        } else {
          acc.minFps = Math.min(acc.minFps, instantFps);
          acc.maxFps = Math.max(acc.maxFps, instantFps);
        }
        acc.frameMsSum += frameElapsedMs;
        acc.count += 1;
        telemetryRef.current = {
          fps: instantFps,
          minFps: acc.minFps,
          maxFps: acc.maxFps,
          lastFrameMs: Number(frameElapsedMs.toFixed(2)),
          avgFrameMs: Number((acc.frameMsSum / acc.count).toFixed(2)),
          activeVehicles: maxVehicles,
          activeNpcs: maxNpcs,
        };

        scheduleNext();
      };

      rafId = requestAnimationFrame(renderFrame);
      return () => {
        disposed = true;
        window.clearTimeout(timerId);
        cancelAnimationFrame(rafId);
        ro.disconnect();
      };
    }, []);

    const pickZoneAtClientPoint = (clientX: number, clientY: number): MapZoneId | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const cam = camRef.current;
      const wx = (sx - rect.width / 2) / cam.zoom + cam.x;
      const wy = (sy - rect.height / 2) / cam.zoom + cam.y;
      const { tx, ty } = worldToIso(wx, wy);

      // Check building footprints (allowing slight vertical roof margin via wy offset)
      for (const z of WORLD_ZONES) {
        if (
          tx >= z.tx - 0.35 &&
          tx <= z.tx + z.footprintW + 0.35 &&
          ty >= z.ty - 0.55 &&
          ty <= z.ty + z.footprintH + 0.35
        ) {
          return z.id;
        }
      }
      // Also check near roof center in world space
      for (const z of WORLD_ZONES) {
        const c = isoToWorld(z.tx + z.footprintW * 0.5, z.ty + z.footprintH * 0.5);
        if (Math.abs(wx - c.wx) <= 52 && wy >= c.wy - 88 && wy <= c.wy + 20) {
          return z.id;
        }
      }
      return null;
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      dragRef.current = {
        active: true,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
        camStartX: camRef.current.x,
        camStartY: camRef.current.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (dragRef.current.active) {
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        if (Math.hypot(dx, dy) > 6) {
          dragRef.current.moved = true;
          const zoom = camRef.current.zoom;
          const nextX = Math.max(-560, Math.min(560, dragRef.current.camStartX - dx / zoom));
          const nextY = Math.max(-40, Math.min(640, dragRef.current.camStartY - dy / zoom));
          camRef.current.x = nextX;
          camRef.current.y = nextY;
          camRef.current.targetX = nextX;
          camRef.current.targetY = nextY;
        }
      } else {
        hoveredZoneRef.current = pickZoneAtClientPoint(e.clientX, e.clientY);
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const wasMoved = dragRef.current.moved;
      dragRef.current.active = false;
      if (!wasMoved) {
        const hit = pickZoneAtClientPoint(e.clientX, e.clientY);
        if (hit) {
          latestPropsRef.current.onSelectZone(hit);
        }
      }
    };

    const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      camRef.current.targetZoom = Math.max(
        0.68,
        Math.min(1.75, camRef.current.targetZoom + delta)
      );
    };

    const currentLocId =
      character.locationProfile?.currentLocation ?? character.domicile ?? 'Magelang';
    const currentVisualTemplate =
      REGION_TEMPLATES[currentLocId]?.visualTemplate ?? 'GARRISON';

    return (
      <div
        ref={containerRef}
        data-testid="tactical-world-map"
        data-region-location={currentLocId}
        data-region-template={currentVisualTemplate}
        className="relative h-full w-full overflow-hidden bg-[#0D100D] select-none"
      >
        <canvas
          ref={canvasRef}
          data-testid="world-map-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            dragRef.current.active = false;
            hoveredZoneRef.current = null;
          }}
          onWheel={handleWheel}
          className="block h-full w-full cursor-grab active:cursor-grabbing"
        />

        {/* Accessible screen-projected clickable hotspots aligned to each building's floating action bubble */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {WORLD_ZONES.map((zone) => {
            const b = bubbles.find((item) => item.zoneId === zone.id);
            const visible = b?.visible ?? true;
            return (
              <button
                key={zone.id}
                ref={(el) => {
                  bubbleBtnRefs.current[zone.id] = el;
                }}
                type="button"
                data-zone={zone.id}
                data-zone-urgent={b?.urgent ? 'true' : 'false'}
                aria-label={`${zone.title}${b?.badgeText ? ` — ${b.badgeText}` : ''}`}
                title={`${zone.title}: ${zone.subtitle}`}
                onClick={() => onSelectZone(zone.id)}
                className="pointer-events-auto absolute left-0 top-0 h-7 w-24 rounded bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D4AF37] cursor-pointer"
                style={{
                  display: visible ? 'block' : 'none',
                }}
              />
            );
          })}
        </div>
      </div>
    );
  }
);
